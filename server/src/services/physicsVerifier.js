/**
 * Server-side authoritative physics recalculation.
 * Never trusts client-submitted calculation results; always recomputes from sanitized parameters.
 */

import { DEFAULT_LOCALE, normalizeLocale } from '../middleware/locale.js';

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function sanitizeNumber(value, fallback, min, max) {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return clamp(num, min, max);
}

function round(value, digits = 3) {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** digits;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

function radToDeg(rad) {
  return (rad * 180) / Math.PI;
}

const LOCALIZED_META = {
  'ohms-law': {
    ru: {
      title: 'Закон Ома для участка цепи',
      objective: 'Исследовать зависимость силы тока I от напряжения U и сопротивления R.',
      units: { voltage: 'В', resistance: 'Ом', current: 'А', power: 'Вт' },
    },
    en: {
      title: "Ohm's Law for a Circuit Section",
      objective: 'Investigate how electric current I depends on voltage U and resistance R.',
      units: { voltage: 'V', resistance: 'Ω', current: 'A', power: 'W' },
    },
    kk: {
      title: 'Тізбек бөлігіне арналған Ом заңы',
      objective: 'Ток күші I-дің кернеу U мен кедергі R-ге тәуелділігін зерттеу.',
      units: { voltage: 'В', resistance: 'Ом', current: 'А', power: 'Вт' },
    },
  },
  'free-fall': {
    ru: {
      title: 'Свободное падение тела',
      objective: 'Изучить равноускоренное движение тела в поле тяжести без сопротивления воздуха.',
      units: { height: 'м', gravity: 'м/с²', totalTime: 'с', impactVelocity: 'м/с', currentHeight: 'м', velocity: 'м/с' },
    },
    en: {
      title: 'Free Fall Motion',
      objective: 'Study uniformly accelerated motion in a gravitational field without air resistance.',
      units: { height: 'm', gravity: 'm/s²', totalTime: 's', impactVelocity: 'm/s', currentHeight: 'm', velocity: 'm/s' },
    },
    kk: {
      title: 'Дененің еркін түсуі',
      objective: 'Ауа кедергісінсіз ауырлық өрісіндегі дененің теңүдемелі қозғалысын зерттеу.',
      units: { height: 'м', gravity: 'м/с²', totalTime: 'с', impactVelocity: 'м/с', currentHeight: 'м', velocity: 'м/с' },
    },
  },
  'projectile-motion': {
    ru: {
      title: 'Движение тела под углом к горизонту',
      objective: 'Исследовать траекторию, дальность полёта и максимальную высоту броска под углом.',
      units: { velocity: 'м/с', angle: '°', gravity: 'м/с²', range: 'м', maxHeight: 'м', flightTime: 'с', vx: 'м/с', vy0: 'м/с' },
    },
    en: {
      title: 'Projectile Motion',
      objective: 'Investigate the trajectory, horizontal range, and maximum height of an angled launch.',
      units: { velocity: 'm/s', angle: '°', gravity: 'm/s²', range: 'm', maxHeight: 'm', flightTime: 's', vx: 'm/s', vy0: 'm/s' },
    },
    kk: {
      title: 'Көкжиекке бұрыш жасай лақтырылған дене қозғалысы',
      objective: 'Бұрышпен лақтырылған дененің траекториясын, ұшу қашықтығын және ең жоғарғы биіктігін зерттеу.',
      units: { velocity: 'м/с', angle: '°', gravity: 'м/с²', range: 'м', maxHeight: 'м', flightTime: 'с', vx: 'м/с', vy0: 'м/с' },
    },
  },
  refraction: {
    ru: {
      title: 'Преломление света и полное внутреннее отражение',
      objective: 'Изучить закон Снеллиуса и условия полного внутреннего отражения на границе двух сред.',
      units: { incidentAngle: '°', reflectedAngle: '°', refractedAngle: '°', criticalAngle: '°', n1: '', n2: '' },
    },
    en: {
      title: 'Refraction of Light & Total Internal Reflection',
      objective: "Study Snell's Law and the conditions for total internal reflection at a two-media boundary.",
      units: { incidentAngle: '°', reflectedAngle: '°', refractedAngle: '°', criticalAngle: '°', n1: '', n2: '' },
    },
    kk: {
      title: 'Жарықтың сынуы және толық ішкі шағылу',
      objective: 'Екі орта шекарасындағы Снеллиус заңын және толық ішкі шағылу шарттарын зерттеу.',
      units: { incidentAngle: '°', reflectedAngle: '°', refractedAngle: '°', criticalAngle: '°', n1: '', n2: '' },
    },
  },
  'series-parallel': {
    ru: {
      title: 'Последовательное и параллельное соединение',
      objective: 'Сравнить общее сопротивление, силу тока и падение напряжения в последовательной и параллельной цепях.',
      units: { voltage: 'В', r1: 'Ом', r2: 'Ом', rTotal: 'Ом', iTotal: 'А', i1: 'А', i2: 'А', pTotal: 'Вт' },
    },
    en: {
      title: 'Series & Parallel Circuits',
      objective: 'Compare equivalent resistance, total current, and branch distribution in series and parallel circuits.',
      units: { voltage: 'V', r1: 'Ω', r2: 'Ω', rTotal: 'Ω', iTotal: 'A', i1: 'A', i2: 'A', pTotal: 'W' },
    },
    kk: {
      title: 'Тізбектей және параллель қосу',
      objective: 'Тізбектей және параллель сұлбалардағы жалпы кедергіні, ток күшін және кернеудің түсуін салыстыру.',
      units: { voltage: 'В', r1: 'Ом', r2: 'Ом', rTotal: 'Ом', iTotal: 'А', i1: 'А', i2: 'А', pTotal: 'Вт' },
    },
  },
  'newtons-second-law': {
    ru: {
      title: 'Второй закон Ньютона (F = m·a)',
      objective: 'Изучить связь приложенной силы, трения, массы тела и его ускорения.',
      units: { mass: 'кг', appliedForce: 'Н', frictionForce: 'Н', netForce: 'Н', acceleration: 'м/с²' },
    },
    en: {
      title: "Newton's Second Law (F = m·a)",
      objective: 'Study how applied force, friction, mass m, and acceleration a are related.',
      units: { mass: 'kg', appliedForce: 'N', frictionForce: 'N', netForce: 'N', acceleration: 'm/s²' },
    },
    kk: {
      title: 'Ньютонның екінші заңы (F = m·a)',
      objective: 'Тарту күші, үйкеліс күші, дене массасы m және үдеу a арасындағы байланысты зерттеу.',
      units: { mass: 'кг', appliedForce: 'Н', frictionForce: 'Н', netForce: 'Н', acceleration: 'м/с²' },
    },
  },
  'ideal-gas': {
    ru: {
      title: 'Уравнение состояния идеального газа',
      objective: 'Исследовать зависимость давления от объёма, абсолютной температуры и количества вещества (pV = nRT).',
      units: { temperature: 'К', volume: 'л', moles: 'моль', pressureKpa: 'кПа', pressureAtm: 'атм' },
    },
    en: {
      title: 'Ideal Gas Law',
      objective: 'Investigate how pressure p depends on volume V, absolute temperature T, and amount of gas n (pV = nRT).',
      units: { temperature: 'K', volume: 'L', moles: 'mol', pressureKpa: 'kPa', pressureAtm: 'atm' },
    },
    kk: {
      title: 'Идеал газ күйінің теңдеуі',
      objective: 'Қысым p-ның көлем V, абсолют температура T және зат мөлшері n-ге тәуелділігін зерттеу (pV = nRT).',
      units: { temperature: 'К', volume: 'л', moles: 'моль', pressureKpa: 'кПа', pressureAtm: 'атм' },
    },
  },
  'wave-interference': {
    ru: {
      title: 'Интерференция и суперпозиция волн',
      objective: 'Исследовать сложение двух когерентных волн и условия конструктивной/деструктивной интерференции.',
      units: { amplitude: 'см', frequency: 'Гц', wavelength: 'м', phaseShift: '°', resultantAmplitude: 'см', waveSpeed: 'м/с' },
    },
    en: {
      title: 'Wave Interference & Superposition',
      objective: 'Investigate superposition of two coherent waves and conditions for constructive or destructive interference.',
      units: { amplitude: 'cm', frequency: 'Hz', wavelength: 'm', phaseShift: '°', resultantAmplitude: 'cm', waveSpeed: 'm/s' },
    },
    kk: {
      title: 'Толқындардың интерференциясы мен суперпозициясы',
      objective: 'Екі когерентті толқынның қосылуын және күшею/әлсіреу интерференциясы шарттарын зерттеу.',
      units: { amplitude: 'см', frequency: 'Гц', wavelength: 'м', phaseShift: '°', resultantAmplitude: 'см', waveSpeed: 'м/с' },
    },
  },
};

export const EXPERIMENT_SPECS = {
  'ohms-law': {
    id: 'ohms-law',
    ...LOCALIZED_META['ohms-law'].ru,
    compute(rawParams = {}) {
      const voltage = round(sanitizeNumber(rawParams.voltage, 12, 1, 24), 2);
      const resistance = round(sanitizeNumber(rawParams.resistance, 20, 1, 100), 2);
      const circuitClosed = rawParams.circuitClosed !== undefined ? Boolean(rawParams.circuitClosed) : true;
      const current = circuitClosed ? round(voltage / resistance, 4) : 0;
      const power = circuitClosed ? round(voltage * current, 3) : 0;
      return {
        parameters: { voltage, resistance, circuitClosed },
        results: { current, power, status: circuitClosed ? 'closed' : 'open' },
      };
    },
  },
  'free-fall': {
    id: 'free-fall',
    ...LOCALIZED_META['free-fall'].ru,
    compute(rawParams = {}) {
      const height = round(sanitizeNumber(rawParams.height, 80, 5, 200), 2);
      const gravity = round(sanitizeNumber(rawParams.gravity, 9.81, 1.62, 24.79), 2);
      const totalTime = round(Math.sqrt((2 * height) / gravity), 3);
      const impactVelocity = round(gravity * totalTime, 3);
      const time =
        rawParams.elapsedTime === undefined
          ? totalTime
          : round(clamp(sanitizeNumber(rawParams.elapsedTime, 0, 0, totalTime), 0, totalTime), 3);
      const distanceFallen = round(clamp(0.5 * gravity * time * time, 0, height), 3);
      const currentHeight = round(clamp(height - distanceFallen, 0, height), 3);
      const velocity = round(gravity * time, 3);
      return {
        parameters: { height, gravity },
        results: { totalTime, impactVelocity, time, distanceFallen, currentHeight, velocity },
      };
    },
  },
  'projectile-motion': {
    id: 'projectile-motion',
    ...LOCALIZED_META['projectile-motion'].ru,
    compute(rawParams = {}) {
      const velocity = round(sanitizeNumber(rawParams.velocity, 25, 5, 60), 2);
      const angle = round(sanitizeNumber(rawParams.angle, 45, 5, 85), 1);
      const gravity = round(sanitizeNumber(rawParams.gravity, 9.81, 1.62, 24.79), 2);
      const rad = degToRad(angle);
      const vx = velocity * Math.cos(rad);
      const vy0 = velocity * Math.sin(rad);
      const flightTime = (2 * vy0) / gravity;
      const maxHeight = (vy0 * vy0) / (2 * gravity);
      const range = (velocity * velocity * Math.sin(2 * rad)) / gravity;
      return {
        parameters: { velocity, angle, gravity },
        results: {
          vx: round(vx, 3),
          vy0: round(vy0, 3),
          flightTime: round(flightTime, 3),
          maxHeight: round(maxHeight, 3),
          range: round(range, 3),
        },
      };
    },
  },
  refraction: {
    id: 'refraction',
    ...LOCALIZED_META.refraction.ru,
    compute(rawParams = {}) {
      const incidentAngle = round(sanitizeNumber(rawParams.incidentAngle, 35, 0, 89), 1);
      const n1 = round(sanitizeNumber(rawParams.n1, 1.0, 1.0, 2.42), 2);
      const n2 = round(sanitizeNumber(rawParams.n2, 1.5, 1.0, 2.42), 2);
      const sinTheta1 = Math.sin(degToRad(incidentAngle));
      const ratio = (n1 / n2) * sinTheta1;
      const criticalAngle = n1 > n2 ? round(radToDeg(Math.asin(n2 / n1)), 2) : null;
      const isTotalInternalReflection = ratio >= 1 - 1e-9;
      const refractedAngle = isTotalInternalReflection ? null : round(radToDeg(Math.asin(clamp(ratio, -1, 1))), 2);
      return {
        parameters: { incidentAngle, n1, n2 },
        results: {
          reflectedAngle: incidentAngle,
          refractedAngle,
          criticalAngle,
          isTotalInternalReflection,
        },
      };
    },
  },
  'series-parallel': {
    id: 'series-parallel',
    ...LOCALIZED_META['series-parallel'].ru,
    compute(rawParams = {}) {
      const circuitType = rawParams.circuitType === 'parallel' ? 'parallel' : 'series';
      const voltage = round(sanitizeNumber(rawParams.voltage, 12, 1, 24), 2);
      const r1 = round(sanitizeNumber(rawParams.r1, 20, 2, 100), 2);
      const r2 = round(sanitizeNumber(rawParams.r2, 30, 2, 100), 2);
      const circuitClosed = rawParams.circuitClosed !== undefined ? Boolean(rawParams.circuitClosed) : true;
      const rTotal = circuitType === 'parallel' ? round((r1 * r2) / (r1 + r2), 3) : round(r1 + r2, 3);
      const iTotal = circuitClosed ? round(voltage / rTotal, 4) : 0;
      const i1 = !circuitClosed ? 0 : circuitType === 'parallel' ? round(voltage / r1, 4) : iTotal;
      const i2 = !circuitClosed ? 0 : circuitType === 'parallel' ? round(voltage / r2, 4) : iTotal;
      const pTotal = circuitClosed ? round(voltage * iTotal, 3) : 0;
      return {
        parameters: { circuitType, voltage, r1, r2, circuitClosed },
        results: { rTotal, iTotal, i1, i2, pTotal },
      };
    },
  },
  'newtons-second-law': {
    id: 'newtons-second-law',
    ...LOCALIZED_META['newtons-second-law'].ru,
    compute(rawParams = {}) {
      const mass = round(sanitizeNumber(rawParams.mass, 10, 1, 50), 2);
      const appliedForce = round(sanitizeNumber(rawParams.appliedForce, 60, 0, 200), 2);
      const frictionForce = round(sanitizeNumber(rawParams.frictionForce, 20, 0, 100), 2);
      const netForce = round(Math.max(0, appliedForce - frictionForce), 2);
      const acceleration = round(netForce / mass, 3);
      return {
        parameters: { mass, appliedForce, frictionForce },
        results: { netForce, acceleration, isMoving: netForce > 0 },
      };
    },
  },
  'ideal-gas': {
    id: 'ideal-gas',
    ...LOCALIZED_META['ideal-gas'].ru,
    compute(rawParams = {}) {
      const temperature = round(sanitizeNumber(rawParams.temperature, 300, 200, 800), 1);
      const volume = round(sanitizeNumber(rawParams.volume, 22.4, 5, 50), 2);
      const moles = round(sanitizeNumber(rawParams.moles, 1.0, 0.5, 5.0), 2);
      const pressureKpa = round((moles * 8.314 * temperature) / volume, 2);
      const pressureAtm = round(pressureKpa / 101.325, 3);
      return {
        parameters: { temperature, volume, moles },
        results: { pressureKpa, pressureAtm },
      };
    },
  },
  'wave-interference': {
    id: 'wave-interference',
    ...LOCALIZED_META['wave-interference'].ru,
    compute(rawParams = {}) {
      const amplitude = round(sanitizeNumber(rawParams.amplitude, 1.5, 0.5, 3.0), 2);
      const frequency = round(sanitizeNumber(rawParams.frequency, 1.5, 0.5, 4.0), 2);
      const wavelength = round(sanitizeNumber(rawParams.wavelength, 3.0, 1.0, 6.0), 2);
      const phaseShift = round(sanitizeNumber(rawParams.phaseShift, 0, 0, 360), 1);
      const waveSpeed = round(wavelength * frequency, 2);
      const resultantAmplitude = round(2 * amplitude * Math.abs(Math.cos(degToRad(phaseShift) / 2)), 3);
      return {
        parameters: { amplitude, frequency, wavelength, phaseShift },
        results: { waveSpeed, resultantAmplitude },
      };
    },
  },
};

export function verifySimulationContext(experimentId, rawParams, rawMeasurements = [], locale = DEFAULT_LOCALE) {
  const spec = EXPERIMENT_SPECS[experimentId];
  if (!spec) {
    return null;
  }

  const safeLocale = normalizeLocale(locale);
  const localized = LOCALIZED_META[experimentId]?.[safeLocale] || LOCALIZED_META[experimentId]?.ru || spec;

  const computed = spec.compute(rawParams);
  const verifiedMeasurements = Array.isArray(rawMeasurements)
    ? rawMeasurements.slice(0, 8).map((item) => {
        const mParams = item && typeof item === 'object' ? item.parameters || item : {};
        return spec.compute(mParams);
      })
    : [];

  return {
    experimentId: spec.id,
    title: localized.title,
    objective: localized.objective,
    parameters: computed.parameters,
    results: computed.results,
    units: localized.units,
    measurements: verifiedMeasurements,
  };
}
