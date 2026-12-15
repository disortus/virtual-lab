import { getCurrentLocale, translate } from '../i18n/core.js';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

const NON_FALLBACK_ERROR_CODES = new Set([
  'INVALID_PAYLOAD',
  'SYSTEM_INSTRUCTION_FORBIDDEN',
  'INVALID_EXPERIMENT',
  'MESSAGE_TOO_LONG',
  'EMPTY_MESSAGE',
  'RATE_LIMIT_EXCEEDED',
  'PAYLOAD_TOO_LARGE',
]);

function buildUrl(path) {
  return `${API_BASE}${path}`;
}

export async function fetchMentorHealth(locale = getCurrentLocale()) {
  try {
    const res = await fetch(buildUrl('/api/health'), {
      headers: {
        'Accept-Language': locale,
      },
    });
    if (!res.ok) throw new Error('Health check failed');
    return await res.json();
  } catch {
    return { status: 'offline', aiMode: 'offline-demo', model: 'client-offline-fallback', locale };
  }
}

export function buildOfflineFallbackReply(endpointType, payload, locale = getCurrentLocale()) {
  const { experimentId, parameters = {}, results = {} } = payload;

  if (experimentId === 'ohms-law') {
    return translate(locale, 'mentor.offline.ohmsLaw', {
      voltage: parameters.voltage,
      resistance: parameters.resistance,
      current: results.current,
      power: results.power,
    });
  }
  if (experimentId === 'free-fall') {
    return translate(locale, 'mentor.offline.freeFall', {
      height: parameters.height,
      gravity: parameters.gravity,
      totalTime: results.totalTime,
      impactVelocity: results.impactVelocity,
    });
  }
  if (experimentId === 'projectile-motion') {
    return translate(locale, 'mentor.offline.projectile', {
      velocity: parameters.velocity,
      angle: parameters.angle,
      range: results.range,
      maxHeight: results.maxHeight,
    });
  }
  if (experimentId === 'series-parallel') {
    const circuitName =
      parameters.circuitType === 'parallel'
        ? translate(locale, 'mentor.offline.parallelAdj')
        : translate(locale, 'mentor.offline.seriesAdj');
    return translate(locale, 'mentor.offline.seriesParallel', {
      circuitName,
      rTotal: results.rTotal,
      iTotal: results.iTotal,
    });
  }
  if (experimentId === 'newtons-second-law') {
    return translate(locale, 'mentor.offline.newton', {
      mass: parameters.mass,
      netForce: results.netForce,
      acceleration: results.acceleration,
    });
  }
  if (experimentId === 'ideal-gas') {
    return translate(locale, 'mentor.offline.idealGas', {
      temperature: parameters.temperature,
      volume: parameters.volume,
      moles: parameters.moles,
      pressureKpa: results.pressureKpa,
    });
  }
  if (experimentId === 'wave-interference') {
    return translate(locale, 'mentor.offline.wave', {
      amplitude: parameters.amplitude,
      phaseShift: parameters.phaseShift,
      resultantAmplitude: results.resultantAmplitude,
    });
  }

  const outcome = results.isTotalInternalReflection
    ? translate(locale, 'mentor.offline.refractionTir', { criticalAngle: results.criticalAngle })
    : translate(locale, 'mentor.offline.refractionRefracted', { refractedAngle: results.refractedAngle });

  return translate(locale, 'mentor.offline.refraction', {
    n1: parameters.n1,
    n2: parameters.n2,
    incidentAngle: parameters.incidentAngle,
    outcome,
  });
}

export async function requestMentor(endpointType, payload, locale = getCurrentLocale()) {
  const pathMap = {
    explain: '/api/mentor/explain',
    chat: '/api/mentor/chat',
    analyze: '/api/mentor/analyze',
  };
  const url = buildUrl(pathMap[endpointType] || '/api/mentor/chat');

  // Strip results before sending so backend remains authoritative verifier
  const body = {
    experimentId: payload.experimentId,
    mode: payload.mode,
    phase: payload.phase,
    action: payload.action,
    parameters: payload.parameters,
    message: payload.message || '',
    hypothesisChoice: payload.hypothesisChoice || '',
    hypothesisReasoning: payload.hypothesisReasoning || '',
    conclusion: payload.conclusion || '',
    recentActions: payload.recentActions || [],
    measurements: (payload.measurements || []).map((m) => ({ parameters: m.parameters })),
    history: (payload.history || []).slice(-10),
  };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept-Language': locale,
      },
      body: JSON.stringify(body),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const apiErr = new Error(data.error || translate(locale, 'mentor.errors.serverError', { status: res.status }));
      apiErr.status = res.status;
      apiErr.errorCode = data.errorCode || null;
      throw apiErr;
    }
    return data;
  } catch (err) {
    if (
      err.status === 400 ||
      err.status === 413 ||
      err.status === 429 ||
      NON_FALLBACK_ERROR_CODES.has(err.errorCode)
    ) {
      throw err;
    }
    return {
      reply: buildOfflineFallbackReply(endpointType, payload, locale),
      aiMode: 'offline-demo',
      model: 'client-offline-fallback',
      locale,
    };
  }
}
