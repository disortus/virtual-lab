import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { MENTOR_SYSTEM_PROMPT } from '../prompts/mentorSystemPrompt.js';
import { generateDemoMentorReply } from './demoMentorService.js';

const DEFAULT_REQUEST_TIMEOUT_MS = 20000;
const NETWORK_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ENOTFOUND',
  'ECONNRESET',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'UND_ERR_CONNECT_TIMEOUT',
]);

let cachedClient = null;
let cachedApiKey = null;

function getClient() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

export function sanitizeErrorMessage(rawMessage = '') {
  return String(rawMessage || '')
    .replace(/AIza[A-Za-z0-9_-]+/g, '[REDACTED_KEY]')
    .replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]')
    .slice(0, 240);
}

export function classifyGeminiError(error) {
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
      fallbackReason: 'gemini_timeout',
      httpStatus,
    };
  }

  if (httpStatus === 429 || /quota|rate[_\s-]*limit|resource[_\s-]*exhausted|429/i.test(message)) {
    return {
      errorType: 'quota_rate_limit',
      fallbackReason: 'gemini_quota_or_rate_limit',
      httpStatus: httpStatus ?? 429,
    };
  }

  if (httpStatus === 401 || httpStatus === 403 || /api[_\s-]*key|unauthenticated|permission|forbidden/i.test(message)) {
    return {
      errorType: 'auth_error',
      fallbackReason: 'gemini_auth_error',
      httpStatus,
    };
  }

  if (httpStatus === 400 || httpStatus === 404) {
    return {
      errorType: 'invalid_request',
      fallbackReason: 'gemini_invalid_request',
      httpStatus,
    };
  }

  if (message === 'Empty response from Gemini API') {
    return {
      errorType: 'empty_response',
      fallbackReason: 'gemini_empty_response',
      httpStatus,
    };
  }

  if (
    (code && NETWORK_ERROR_CODES.has(code)) ||
    /fetch failed|network|econnrefused|enotfound|econnreset/i.test(message)
  ) {
    return {
      errorType: 'network_error',
      fallbackReason: 'gemini_network_error',
      httpStatus,
    };
  }

  if (httpStatus !== null && httpStatus >= 500) {
    return {
      errorType: 'api_error',
      fallbackReason: 'gemini_api_error',
      httpStatus,
    };
  }

  return {
    errorType: 'unknown_error',
    fallbackReason: 'live_api_unavailable',
    httpStatus,
  };
}

export function buildStructuredPrompt(payload) {
  const { verifiedContext, mode, phase, action, hypothesisChoice, hypothesisReasoning, conclusion, recentActions, history, message } =
    payload;

  const contextBlock = JSON.stringify(
    {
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
      ? history.map((h) => `${h.role === 'user' ? 'Ученик' : 'Наставник'}: ${h.text}`).join('\n')
      : 'Диалог только начался.';

  const studentSection = [
    hypothesisChoice ? `Выбранная гипотеза: ${hypothesisChoice}` : '',
    hypothesisReasoning ? `Обоснование гипотезы учеником: ${hypothesisReasoning}` : '',
    conclusion ? `Черновик научного вывода ученика: ${conclusion}` : '',
    message ? `Сообщение ученика: ${message}` : `Запрошенное действие: ${action}`,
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

export async function askMentor(payload, options = {}) {
  const requestId = crypto.randomUUID().slice(0, 8);
  const model = (process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim();
  const timeoutMs = Number(options.timeoutMs ?? process.env.GEMINI_TIMEOUT_MS) || DEFAULT_REQUEST_TIMEOUT_MS;
  const logger = options.logger || console;
  const client = options.clientOverride !== undefined ? options.clientOverride : getClient();

  // Always deflect obvious prompt-injection locally before calling external API
  if (payload.isInjectionAttempt) {
    return {
      reply: generateDemoMentorReply(payload),
      aiMode: client ? 'live-guard' : 'demo',
      model: client ? model : 'demo-scenario-engine',
      requestId,
      verifiedContext: payload.verifiedContext,
    };
  }

  if (!client) {
    return {
      reply: generateDemoMentorReply(payload),
      aiMode: 'demo',
      model: 'demo-scenario-engine',
      requestId,
      verifiedContext: payload.verifiedContext,
    };
  }

  const { promptInput, stats } = buildStructuredPrompt(payload);
  const startedAt = Date.now();
  const controller = new AbortController();
  let timeoutId = null;

  try {
    const timeoutPromise = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        const err = new Error(`Gemini API request timed out after ${timeoutMs}ms`);
        err.name = 'AbortError';
        reject(err);
      }, timeoutMs);
    });

    const interactionPromise = client.interactions.create(
      {
        model,
        system_instruction: MENTOR_SYSTEM_PROMPT,
        input: promptInput,
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
      },
      {
        timeout: timeoutMs,
        maxRetries: 1,
        fetchOptions: { signal: controller.signal },
      }
    );

    const interaction = await Promise.race([interactionPromise, timeoutPromise]);
    const text = extractInteractionText(interaction);

    if (!text) {
      throw new Error('Empty response from Gemini API');
    }

    const durationMs = Date.now() - startedAt;
    logMentorEvent(logger, 'info', 'mentor.gemini.success', {
      requestId,
      experimentId: payload.experimentId,
      endpointType: payload.endpointType,
      action: payload.action,
      model,
      durationMs,
      ...stats,
    });

    return {
      reply: text,
      aiMode: 'live',
      model,
      requestId,
      durationMs,
      verifiedContext: payload.verifiedContext,
    };
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const classified = classifyGeminiError(error);
    logMentorEvent(logger, 'warn', 'mentor.gemini.fallback', {
      requestId,
      experimentId: payload.experimentId,
      endpointType: payload.endpointType,
      action: payload.action,
      model,
      durationMs,
      httpStatus: classified.httpStatus,
      errorType: classified.errorType,
      fallbackReason: classified.fallbackReason,
      errorMessage: sanitizeErrorMessage(error?.message),
      ...stats,
    });

    return {
      reply: generateDemoMentorReply(payload),
      aiMode: 'demo-fallback',
      model: 'demo-scenario-engine',
      requestId,
      durationMs,
      fallbackReason: classified.fallbackReason,
      errorType: classified.errorType,
      verifiedContext: payload.verifiedContext,
    };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}
