import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { buildMentorSystemPrompt } from '../prompts/mentorSystemPrompt.js';
import { normalizeLocale } from '../middleware/locale.js';
import { generateDemoMentorReply } from './demoMentorService.js';

const DEFAULT_REQUEST_TIMEOUT_MS = 20000;
const DEFAULT_OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_OPENROUTER_MODEL = 'openrouter/free';
const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

const NETWORK_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ENOTFOUND',
  'ECONNRESET',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'UND_ERR_CONNECT_TIMEOUT',
]);

let cachedGeminiClient = null;
let cachedGeminiKey = null;

function getGeminiClient(apiKey) {
  if (!apiKey) return null;
  if (!cachedGeminiClient || cachedGeminiKey !== apiKey) {
    cachedGeminiClient = new GoogleGenAI({ apiKey });
    cachedGeminiKey = apiKey;
  }
  return cachedGeminiClient;
}

export function resolveAiConfig(env = process.env) {
  const preferredProvider = (env.AI_PROVIDER || '').trim().toLowerCase();
  const openRouterKey = (env.OPENROUTER_API_KEY || '').trim();
  const geminiKey = (env.GEMINI_API_KEY || '').trim();

  const openRouterModel = (env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL).trim();
  const geminiModel = (env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  const timeoutMs =
    Number(env.OPENROUTER_TIMEOUT_MS || env.AI_TIMEOUT_MS || env.GEMINI_TIMEOUT_MS) ||
    DEFAULT_REQUEST_TIMEOUT_MS;

  if (preferredProvider === 'gemini' && geminiKey) {
    return { provider: 'gemini', apiKey: geminiKey, model: geminiModel, timeoutMs };
  }

  if (openRouterKey && preferredProvider !== 'gemini') {
    return {
      provider: 'openrouter',
      apiKey: openRouterKey,
      model: openRouterModel,
      baseUrl: (env.OPENROUTER_BASE_URL || DEFAULT_OPENROUTER_URL).trim(),
      siteUrl: (
        env.OPENROUTER_SITE_URL ||
        (env.CLIENT_URL || 'http://localhost:5173').split(',')[0] ||
        'http://localhost:5173'
      ).trim(),
      appName: (env.OPENROUTER_APP_NAME || 'Virtual Science Lab').trim(),
      timeoutMs,
    };
  }

  if (geminiKey) {
    return { provider: 'gemini', apiKey: geminiKey, model: geminiModel, timeoutMs };
  }

  return {
    provider: 'demo',
    apiKey: '',
    model: 'demo-scenario-engine',
    timeoutMs,
  };
}

export function getAiHealthInfo(env = process.env) {
  const config = resolveAiConfig(env);
  const isLive = config.provider !== 'demo';
  return {
    status: 'ok',
    aiMode: isLive ? 'live' : 'demo',
    provider: config.provider,
    model: config.model,
  };
}

export function sanitizeErrorMessage(rawMessage = '') {
  return String(rawMessage || '')
    .replace(/sk-or-(?:v1-)?[A-Za-z0-9_-]+/g, '[REDACTED_KEY]')
    .replace(/AIza[A-Za-z0-9_-]+/g, '[REDACTED_KEY]')
    .replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]')
    .slice(0, 240);
}

export function classifyProviderError(error, provider = 'openrouter') {
  const rawStatus = error?.status ?? error?.statusCode ?? error?.httpMeta?.response?.status ?? null;
  const httpStatus = Number.isInteger(rawStatus) ? rawStatus : null;
  const code = error?.code || error?.cause?.code || null;
  const name = String(error?.name || '');
  const message = String(error?.message || '');

  if (
    name === 'AbortError' ||
    name === 'APIUserAbortError' ||
    name === 'APIConnectionTimeoutError' ||
    /timeout|timed out|aborted/i.test(message)
  ) {
    return {
      errorType: 'timeout',
      fallbackReason: `${provider}_timeout`,
      httpStatus,
    };
  }

  if (httpStatus === 402 || /insufficient[_\s-]*credits|payment required/i.test(message)) {
    return {
      errorType: 'insufficient_credits',
      fallbackReason: `${provider}_insufficient_credits`,
      httpStatus: httpStatus ?? 402,
    };
  }

  if (httpStatus === 429 || /quota|rate[_\s-]*limit|resource[_\s-]*exhausted|429/i.test(message)) {
    return {
      errorType: 'quota_rate_limit',
      fallbackReason: `${provider}_quota_or_rate_limit`,
      httpStatus: httpStatus ?? 429,
    };
  }

  if (httpStatus === 401 || httpStatus === 403 || /api[_\s-]*key|unauthenticated|unauthorized|permission|forbidden/i.test(message)) {
    return {
      errorType: 'auth_error',
      fallbackReason: `${provider}_auth_error`,
      httpStatus,
    };
  }

  if (httpStatus === 400 || httpStatus === 404) {
    return {
      errorType: 'invalid_request',
      fallbackReason: `${provider}_invalid_request`,
      httpStatus,
    };
  }

  if (/^Empty response from /i.test(message)) {
    return {
      errorType: 'empty_response',
      fallbackReason: `${provider}_empty_response`,
      httpStatus,
    };
  }

  if (
    (code && NETWORK_ERROR_CODES.has(code)) ||
    /fetch failed|network|econnrefused|enotfound|econnreset/i.test(message)
  ) {
    return {
      errorType: 'network_error',
      fallbackReason: `${provider}_network_error`,
      httpStatus,
    };
  }

  if (httpStatus !== null && httpStatus >= 500) {
    return {
      errorType: 'api_error',
      fallbackReason: `${provider}_api_error`,
      httpStatus,
    };
  }

  return {
    errorType: 'unknown_error',
    fallbackReason: 'live_api_unavailable',
    httpStatus,
  };
}

export function classifyGeminiError(error) {
  return classifyProviderError(error, 'gemini');
}

const PROMPT_LABELS = {
  ru: {
    student: 'Ученик',
    mentor: 'Наставник',
    dialogueStart: 'Диалог только начался.',
    hypChoice: 'Выбранная гипотеза',
    hypReasoning: 'Обоснование гипотезы учеником',
    conclusion: 'Черновик научного вывода ученика',
    message: 'Сообщение ученика',
    action: 'Запрошенное действие',
  },
  en: {
    student: 'Student',
    mentor: 'Mentor',
    dialogueStart: 'The dialogue has just started.',
    hypChoice: 'Selected hypothesis',
    hypReasoning: 'Student hypothesis reasoning',
    conclusion: 'Student conclusion draft',
    message: 'Student message',
    action: 'Requested action',
  },
  kk: {
    student: 'Оқушы',
    mentor: 'Тәлімгер',
    dialogueStart: 'Диалог жаңа ғана басталды.',
    hypChoice: 'Таңдалған болжам',
    hypReasoning: 'Оқушының болжам негіздемесі',
    conclusion: 'Оқушының ғылыми қорытынды жобасы',
    message: 'Оқушының хабарламасы',
    action: 'Сұралған әрекет',
  },
};

export function buildStructuredPrompt(payload) {
  const {
    locale: rawLocale,
    verifiedContext,
    mode,
    phase,
    action,
    hypothesisChoice,
    hypothesisReasoning,
    conclusion,
    recentActions,
    history,
    message,
  } = payload;

  const locale = normalizeLocale(rawLocale);
  const labels = PROMPT_LABELS[locale] || PROMPT_LABELS.ru;

  const contextBlock = JSON.stringify(
    {
      locale,
      experiment: verifiedContext.experimentId,
      title: verifiedContext.title,
      objective: verifiedContext.objective,
      mode,
      phase,
      action,
      parameters: verifiedContext.parameters,
      results: verifiedContext.results,
      units: verifiedContext.units,
      recordedMeasurementsCount: verifiedContext.measurements.length,
      recordedMeasurements: verifiedContext.measurements.slice(-4),
      recentActions: (recentActions || []).slice(-6),
    },
    null,
    2
  );

  const historyText =
    history && history.length > 0
      ? history.map((h) => `${h.role === 'user' ? labels.student : labels.mentor}: ${h.text}`).join('\n')
      : labels.dialogueStart;

  const studentSection = [
    hypothesisChoice ? `${labels.hypChoice}: ${hypothesisChoice}` : '',
    hypothesisReasoning ? `${labels.hypReasoning}: ${hypothesisReasoning}` : '',
    conclusion ? `${labels.conclusion}: ${conclusion}` : '',
    message ? `${labels.message}: ${message}` : `${labels.action}: ${action}`,
  ]
    .filter(Boolean)
    .join('\n');

  const promptInput = `<verified_simulation_data>
${contextBlock}
</verified_simulation_data>

<recent_dialogue>
${historyText}
</recent_dialogue>

<untrusted_student_input>
${studentSection}
</untrusted_student_input>`;

  return {
    promptInput,
    stats: {
      contextChars: contextBlock.length,
      promptChars: promptInput.length,
      historyCount: history ? history.length : 0,
      measurementsCount: verifiedContext.measurements.length,
      recentActionsCount: recentActions ? recentActions.length : 0,
    },
  };
}

function extractOpenRouterText(data) {
  const choice = data?.choices?.[0];
  const content = choice?.message?.content;
  if (typeof content === 'string' && content.trim()) {
    return content.trim();
  }
  if (Array.isArray(content)) {
    const joined = content
      .filter((item) => typeof item?.text === 'string' && (!item.type || item.type === 'text' || item.type === 'output_text'))
      .map((item) => item.text)
      .join('\n')
      .trim();
    if (joined) return joined;
  }
  if (typeof choice?.text === 'string' && choice.text.trim()) {
    return choice.text.trim();
  }
  return '';
}

function extractInteractionText(interaction) {
  if (!interaction) return '';
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  if (Array.isArray(interaction.steps)) {
    const outputTexts = [];
    for (const step of interaction.steps) {
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const item of step.content) {
          if (item?.type === 'text' && typeof item.text === 'string') {
            outputTexts.push(item.text);
          }
        }
      }
    }
    if (outputTexts.length > 0) {
      return outputTexts.join('\n').trim();
    }
  }
  return '';
}

function logMentorEvent(logger, level, event, fields) {
  const payload = JSON.stringify({ event, ...fields });
  if (level === 'warn' && typeof logger?.warn === 'function') {
    logger.warn(payload);
  } else if (typeof logger?.info === 'function') {
    logger.info(payload);
  } else {
    console.log(payload);
  }
}

async function executeOpenRouterRequest(promptInput, systemPrompt, config, signal, fetchFn, requestOptions = {}) {
  const body = {
    model: config.model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: promptInput },
    ],
    temperature: 0.4,
    max_tokens: requestOptions.maxTokens ?? 2048,
  };

  if (requestOptions.includeReasoningConfig !== false) {
    body.reasoning = {
      effort: 'low',
      exclude: true,
    };
  }

  const res = await fetchFn(config.baseUrl || DEFAULT_OPENROUTER_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
      'HTTP-Referer': config.siteUrl || 'http://localhost:5173',
      'X-Title': config.appName || 'Virtual Science Lab',
    },
    body: JSON.stringify(body),
    signal,
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const rawMsg = data?.error?.message || data?.message || `OpenRouter API HTTP ${res.status}`;
    const err = new Error(rawMsg);
    err.status = res.status;
    throw err;
  }

  if (data?.error) {
    const err = new Error(data.error.message || 'OpenRouter API returned an error payload');
    if (Number.isInteger(data.error.code)) {
      err.status = data.error.code;
    }
    throw err;
  }

  const text = extractOpenRouterText(data);
  if (!text) {
    const upstreamModel = data?.model || config.model;
    const finishReason = data?.choices?.[0]?.finish_reason || 'unknown';
    const err = new Error(
      `Empty response from OpenRouter API (model=${upstreamModel}, finish_reason=${finishReason})`
    );
    err.isEmptyResponse = true;
    err.finishReason = finishReason;
    throw err;
  }

  return {
    text,
    model: data?.model || config.model,
  };
}

async function callOpenRouter(promptInput, systemPrompt, config, signal, fetchFn) {
  try {
    return await executeOpenRouterRequest(promptInput, systemPrompt, config, signal, fetchFn, {
      maxTokens: 2048,
      includeReasoningConfig: true,
    });
  } catch (err) {
    if (signal?.aborted) throw err;

    const isReasoningParamError = err?.status === 400 && /reasoning/i.test(String(err?.message || ''));
    const shouldRetryEmpty = Boolean(err?.isEmptyResponse);
    const isInvalidConfiguredModel =
      (err?.status === 400 || err?.status === 404) && config.model !== DEFAULT_OPENROUTER_MODEL;

    if (!isReasoningParamError && !shouldRetryEmpty && !isInvalidConfiguredModel) {
      throw err;
    }

    const retryConfig =
      isInvalidConfiguredModel && !isReasoningParamError
        ? { ...config, model: DEFAULT_OPENROUTER_MODEL }
        : config;

    return executeOpenRouterRequest(promptInput, systemPrompt, retryConfig, signal, fetchFn, {
      maxTokens: shouldRetryEmpty && err.finishReason === 'length' ? 3072 : 2048,
      includeReasoningConfig: isInvalidConfiguredModel ? false : !isReasoningParamError,
    });
  }
}

async function callGemini(promptInput, systemPrompt, config, signal, timeoutMs, client) {
  const interaction = await client.interactions.create(
    {
      model: config.model,
      system_instruction: systemPrompt,
      input: promptInput,
      store: false,
      generation_config: {
        thinking_level: 'low',
      },
    },
    {
      timeout: timeoutMs,
      maxRetries: 1,
      fetchOptions: { signal },
    }
  );

  const text = extractInteractionText(interaction);
  if (!text) {
    throw new Error('Empty response from Gemini API');
  }

  return {
    text,
    model: config.model,
  };
}

export async function askMentor(payload, options = {}) {
  const requestId = crypto.randomUUID().slice(0, 8);
  const logger = options.logger || console;
  const locale = normalizeLocale(payload.locale);
  const normalizedPayload = payload.locale === locale ? payload : { ...payload, locale };

  let config = resolveAiConfig();
  if (options.clientOverride !== undefined) {
    config = {
      provider: options.clientOverride ? 'gemini' : 'demo',
      apiKey: options.clientOverride ? 'override' : '',
      model: (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim(),
      timeoutMs: config.timeoutMs,
    };
  } else if (options.fetchOverride !== undefined) {
    config = {
      provider: 'openrouter',
      apiKey: options.apiKeyOverride || config.apiKey || 'override-openrouter-key',
      model: (options.modelOverride || process.env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL).trim(),
      baseUrl: (process.env.OPENROUTER_BASE_URL || DEFAULT_OPENROUTER_URL).trim(),
      siteUrl: (process.env.OPENROUTER_SITE_URL || 'http://localhost:5173').trim(),
      appName: (process.env.OPENROUTER_APP_NAME || 'Virtual Science Lab').trim(),
      timeoutMs: config.timeoutMs,
    };
  }

  const timeoutMs = Number(options.timeoutMs ?? config.timeoutMs) || DEFAULT_REQUEST_TIMEOUT_MS;
  const isLiveConfigured = config.provider !== 'demo';

  // Always deflect obvious prompt-injection locally before calling external API
  if (normalizedPayload.isInjectionAttempt) {
    return {
      reply: generateDemoMentorReply(normalizedPayload),
      aiMode: isLiveConfigured ? 'live-guard' : 'demo',
      provider: config.provider,
      model: isLiveConfigured ? config.model : 'demo-scenario-engine',
      locale,
      requestId,
      verifiedContext: normalizedPayload.verifiedContext,
    };
  }

  if (!isLiveConfigured) {
    return {
      reply: generateDemoMentorReply(normalizedPayload),
      aiMode: 'demo',
      provider: 'demo',
      model: 'demo-scenario-engine',
      locale,
      requestId,
      verifiedContext: normalizedPayload.verifiedContext,
    };
  }

  const systemPrompt = buildMentorSystemPrompt(locale);
  const { promptInput, stats } = buildStructuredPrompt(normalizedPayload);
  const startedAt = Date.now();
  const controller = new AbortController();
  let timeoutId = null;

  try {
    const timeoutPromise = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        const err = new Error(`${config.provider} API request timed out after ${timeoutMs}ms`);
        err.name = 'AbortError';
        reject(err);
      }, timeoutMs);
    });

    let callPromise;
    if (config.provider === 'openrouter') {
      const fetchFn = options.fetchOverride || globalThis.fetch;
      callPromise = callOpenRouter(promptInput, systemPrompt, config, controller.signal, fetchFn);
    } else {
      const client = options.clientOverride !== undefined ? options.clientOverride : getGeminiClient(config.apiKey);
      callPromise = callGemini(promptInput, systemPrompt, config, controller.signal, timeoutMs, client);
    }

    const result = await Promise.race([callPromise, timeoutPromise]);
    const durationMs = Date.now() - startedAt;

    logMentorEvent(logger, 'info', `mentor.${config.provider}.success`, {
      requestId,
      locale,
      experimentId: normalizedPayload.experimentId,
      endpointType: normalizedPayload.endpointType,
      action: normalizedPayload.action,
      provider: config.provider,
      model: result.model,
      durationMs,
      ...stats,
    });

    return {
      reply: result.text,
      aiMode: 'live',
      provider: config.provider,
      model: result.model,
      locale,
      requestId,
      durationMs,
      verifiedContext: normalizedPayload.verifiedContext,
    };
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const classified = classifyProviderError(error, config.provider);
    logMentorEvent(logger, 'warn', `mentor.${config.provider}.fallback`, {
      requestId,
      locale,
      experimentId: normalizedPayload.experimentId,
      endpointType: normalizedPayload.endpointType,
      action: normalizedPayload.action,
      provider: config.provider,
      model: config.model,
      durationMs,
      httpStatus: classified.httpStatus,
      errorType: classified.errorType,
      fallbackReason: classified.fallbackReason,
      errorMessage: sanitizeErrorMessage(error?.message),
      ...stats,
    });

    return {
      reply: generateDemoMentorReply(normalizedPayload),
      aiMode: 'demo-fallback',
      provider: config.provider,
      model: 'demo-scenario-engine',
      locale,
      requestId,
      durationMs,
      fallbackReason: classified.fallbackReason,
      errorType: classified.errorType,
      verifiedContext: normalizedPayload.verifiedContext,
    };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}
