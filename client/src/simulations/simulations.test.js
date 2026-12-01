import test from 'node:test';
import assert from 'node:assert/strict';

import { calculateOhmsLaw, generateOhmsChartSeries, OHMS_BOUNDS } from './ohms-law/model.js';
import { calculateFreeFall, generateFreeFallSeries, FREE_FALL_BOUNDS } from './free-fall/model.js';
import { calculateProjectile, generateProjectileTrajectory, PROJECTILE_BOUNDS } from './projectile-motion/model.js';
import { calculateRefraction, generateRefractionCurve, REFRACTION_BOUNDS } from './refraction/model.js';
import { calculateSeriesParallel, generateSeriesParallelSeries, SERIES_PARALLEL_BOUNDS } from './series-parallel/model.js';
import { calculateNewtonsSecondLaw, generateNewtonChartSeries, NEWTON_BOUNDS } from './newtons-second-law/model.js';
import { calculateIdealGas, generateIdealGasIsotherm, IDEAL_GAS_BOUNDS } from './ideal-gas/model.js';
import { calculateWaveInterference, generateInterferenceCurve, sampleWaves, WAVE_BOUNDS } from './wave-interference/model.js';
import { computeExperimentState, EXPERIMENT_LIST, EXPERIMENTS } from './index.js';

function assertNoBadNumbers(obj) {
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'number') {
      assert.ok(Number.isFinite(v), `Expected finite number for ${k}, got ${v}`);
    }
  }
}

test('Experiment registry contains all 8 physics experiments across 5 branches', () => {
  assert.equal(EXPERIMENT_LIST.length, 8);
  for (const id of [
    'ohms-law',
    'free-fall',
    'projectile-motion',
    'refraction',
    'series-parallel',
    'newtons-second-law',
    'ideal-gas',
    'wave-interference',
  ]) {
    assert.ok(EXPERIMENT_LIST.some((e) => e.id === id), `Missing ${id}`);
  }
});

test("Ohm's Law: calculates I = U/R, P = U*I, and handles open circuit", () => {
  const closed = calculateOhmsLaw({ voltage: 12, resistance: 20, circuitClosed: true });
  assert.equal(closed.current, 0.6);
  assert.equal(closed.power, 7.2);
  assert.equal(closed.status, 'closed');
  assertNoBadNumbers(closed);

  const open = calculateOhmsLaw({ voltage: 24, resistance: 5, circuitClosed: false });
  assert.equal(open.current, 0);
  assert.equal(open.power, 0);
  assert.equal(open.status, 'open');

  // Clamping & NaN protection
  const clamped = calculateOhmsLaw({ voltage: Number.NaN, resistance: -10, circuitClosed: true });
  assert.equal(clamped.voltage, 12);
  assert.equal(clamped.resistance, 1);
  assertNoBadNumbers(clamped);

  const seriesIU = generateOhmsChartSeries({ voltage: 12, resistance: 20, chartMode: 'I_vs_U' });
  assert.equal(seriesIU.points.length, 24);
  assert.equal(seriesIU.operatingPoint.y, 0.6);
});

test('Free Fall: calculates s = g*t^2/2, v = g*t, t = sqrt(2h/g)', () => {
  const landed = calculateFreeFall({ height: 80, gravity: 10 });
  assert.equal(landed.totalTime, 4);
  assert.equal(landed.impactVelocity, 40);
  assert.equal(landed.currentHeight, 0);
  assert.equal(landed.distanceFallen, 80);
  assert.equal(landed.isLanded, true);
  assertNoBadNumbers(landed);

  const mid = calculateFreeFall({ height: 80, gravity: 10, elapsedTime: 2 });
  assert.equal(mid.distanceFallen, 20);
  assert.equal(mid.currentHeight, 60);
  assert.equal(mid.velocity, 20);
  assert.equal(mid.isLanded, false);

  // Overshoot time clamps to totalTime
  const overshoot = calculateFreeFall({ height: 80, gravity: 10, elapsedTime: 999 });
  assert.equal(overshoot.time, 4);
  assert.equal(overshoot.currentHeight, 0);

  const series = generateFreeFallSeries({ height: 80, gravity: 10, steps: 20 });
  assert.equal(series.heightPoints.length, 21);
  assert.equal(series.heightPoints[0].y, 80);
  assert.equal(series.heightPoints[20].y, 0);
});

test('Projectile Motion: calculates range, maxHeight, flightTime, and component velocities', () => {
  const res = calculateProjectile({ velocity: 20, angle: 45, gravity: 10 });
  assert.ok(Math.abs(res.range - 40) < 0.01);
  assert.ok(Math.abs(res.maxHeight - 10) < 0.01);
  assert.ok(Math.abs(res.flightTime - 2.828) < 0.01);
  assert.equal(res.isLanded, true);
  assertNoBadNumbers(res);

  // Symmetric angles (30 and 60) yield equal range
  const p30 = calculateProjectile({ velocity: 25, angle: 30, gravity: 9.81 });
  const p60 = calculateProjectile({ velocity: 25, angle: 60, gravity: 9.81 });
  assert.ok(Math.abs(p30.range - p60.range) < 0.05);
  assert.ok(p60.maxHeight > p30.maxHeight);

  // Apex check
  const atApex = calculateProjectile({ velocity: 20, angle: 45, gravity: 10, elapsedTime: res.timeToApex });
  assert.ok(Math.abs(atApex.y - 10) < 0.02);
  assert.ok(Math.abs(atApex.vy) < 0.05);

  const traj = generateProjectileTrajectory({ velocity: 20, angle: 45, gravity: 10, steps: 20 });
  assert.equal(traj.trajectoryPoints.length, 21);
  assert.equal(traj.trajectoryPoints[0].x, 0);
});

test("Refraction: calculates Snell's law and detects Total Internal Reflection", () => {
  // Air -> Glass at 30 deg: sin(theta2) = 1.0 * 0.5 / 1.5 = 1/3 => ~19.47 deg
  const airGlass = calculateRefraction({ incidentAngle: 30, n1: 1.0, n2: 1.5 });
  assert.equal(airGlass.isTotalInternalReflection, false);
  assert.equal(airGlass.criticalAngle, null);
  assert.ok(Math.abs(airGlass.refractedAngle - 19.47) < 0.05);
  assert.equal(airGlass.reflectedAngle, 30);
  assertNoBadNumbers(airGlass);

  // Glass -> Air at 50 deg: critical angle = asin(1/1.5) ≈ 41.81 deg => TIR!
  const tir = calculateRefraction({ incidentAngle: 50, n1: 1.5, n2: 1.0 });
  assert.equal(tir.isTotalInternalReflection, true);
  assert.equal(tir.refractedAngle, null);
  assert.equal(tir.sinTheta2, null);
  assert.equal(tir.reflectance, 1);
  assert.equal(tir.transmittance, 0);
  assert.ok(Math.abs(tir.criticalAngle - 41.81) < 0.05);

  // Critical angle boundary: Glass -> Air just below (41 deg) vs just above (42 deg)
  const belowCritical = calculateRefraction({ incidentAngle: 41, n1: 1.5, n2: 1.0 });
  assert.equal(belowCritical.criticalAngle, 41.81);
  assert.equal(belowCritical.isTotalInternalReflection, false);
  assert.ok(typeof belowCritical.refractedAngle === 'number' && belowCritical.refractedAngle > 75);

  const aboveCritical = calculateRefraction({ incidentAngle: 42, n1: 1.5, n2: 1.0 });
  assert.equal(aboveCritical.criticalAngle, 41.81);
  assert.equal(aboveCritical.isTotalInternalReflection, true);
  assert.equal(aboveCritical.refractedAngle, null);

  const curve = generateRefractionCurve({ n1: 1.5, n2: 1.0 });
  assert.ok(curve.points.every((pt) => pt.x < 42));
});

test('Unified computeExperimentState works for all experiments and rejects unknown ids', () => {
  const res = computeExperimentState('ohms-law', { voltage: 10, resistance: 10 });
  assert.equal(res.current, 1);
  assert.throws(() => computeExperimentState('quantum-warp', {}));
});

test('Series & Parallel Circuits: calculates R_total, branch currents, and open circuit', () => {
  const series = calculateSeriesParallel({ circuitType: 'series', voltage: 12, r1: 20, r2: 40, circuitClosed: true });
  assert.equal(series.rTotal, 60);
  assert.equal(series.iTotal, 0.2);
  assert.equal(series.v1, 4);
  assert.equal(series.v2, 8);
  assertNoBadNumbers(series);

  const parallel = calculateSeriesParallel({ circuitType: 'parallel', voltage: 12, r1: 20, r2: 20, circuitClosed: true });
  assert.equal(parallel.rTotal, 10);
  assert.equal(parallel.iTotal, 1.2);
  assert.equal(parallel.i1, 0.6);
  assert.equal(parallel.i2, 0.6);
  assertNoBadNumbers(parallel);

  const open = calculateSeriesParallel({ circuitType: 'parallel', voltage: 12, r1: 20, r2: 20, circuitClosed: false });
  assert.equal(open.iTotal, 0);

  const spSeries = generateSeriesParallelSeries({ r1: 20, r2: 30 });
  assert.equal(spSeries.seriesPoints.length, 50);
  assert.equal(spSeries.parallelPoints.length, 50);
});

test("Newton's Second Law: calculates F_net, friction threshold, acceleration, and clamps negative mass", () => {
  const moving = calculateNewtonsSecondLaw({ mass: 10, appliedForce: 60, frictionForce: 20, elapsedTime: 2 });
  assert.equal(moving.netForce, 40);
  assert.equal(moving.acceleration, 4);
  assert.equal(moving.velocity, 8);
  assert.equal(moving.displacement, 8);
  assert.equal(moving.isMoving, true);
  assertNoBadNumbers(moving);

  const stuck = calculateNewtonsSecondLaw({ mass: 10, appliedForce: 15, frictionForce: 25 });
  assert.equal(stuck.netForce, 0);
  assert.equal(stuck.acceleration, 0);
  assert.equal(stuck.isMoving, false);

  const badMass = calculateNewtonsSecondLaw({ mass: -5, appliedForce: 50, frictionForce: 0 });
  assert.equal(badMass.mass, 1);
  assert.equal(badMass.acceleration, 50);

  const nChart = generateNewtonChartSeries({ mass: 10, frictionForce: 20, appliedForce: 60 });
  assert.equal(nChart.operatingPoint.y, 4);
});

test('Ideal Gas Law: calculates PV = nRT and Boyle-Mariotte compression', () => {
  const std = calculateIdealGas({ temperature: 300, volume: 22.4, moles: 1 });
  assert.ok(Math.abs(std.pressureKpa - 111.35) < 0.05);
  assertNoBadNumbers(std);

  const compressed = calculateIdealGas({ temperature: 300, volume: 11.2, moles: 1 });
  assert.ok(Math.abs(compressed.pressureKpa - std.pressureKpa * 2) < 0.05);

  const iso = generateIdealGasIsotherm({ temperature: 600, volume: 22.4, moles: 1 });
  assert.ok(iso.currentPoints.length > 10);
});

test('Wave Interference: calculates constructive (0 deg), destructive (180 deg), and y_total = y1 + y2', () => {
  const constructive = calculateWaveInterference({ amplitude: 1.5, frequency: 2, wavelength: 3, phaseShift: 0 });
  assert.equal(constructive.resultantAmplitude, 3);
  assert.equal(constructive.waveSpeed, 6);
  assert.equal(constructive.interferenceType, 'constructive');
  assertNoBadNumbers(constructive);

  const destructive = calculateWaveInterference({ amplitude: 1.5, frequency: 2, wavelength: 3, phaseShift: 180 });
  assert.ok(destructive.resultantAmplitude < 0.001);
  assert.equal(destructive.interferenceType, 'destructive');

  const samples = sampleWaves({ amplitude: 1.5, frequency: 1, wavelength: 3, phaseShift: 180, time: 0, samples: 24 });
  assert.ok(samples.every((pt) => Math.abs(pt.yTotal) < 0.001));

  const curve = generateInterferenceCurve({ amplitude: 1.5, phaseShift: 90 });
  assert.ok(Math.abs(curve.operatingPoint.y - 2.121) < 0.02);
});

test('Ideal Gas preset 11.2 L and all experiment presets align cleanly with slider BOUNDS', () => {
  const boundsByExp = {
    'ohms-law': OHMS_BOUNDS,
    'free-fall': FREE_FALL_BOUNDS,
    'projectile-motion': PROJECTILE_BOUNDS,
    refraction: REFRACTION_BOUNDS,
    'series-parallel': SERIES_PARALLEL_BOUNDS,
    'newtons-second-law': NEWTON_BOUNDS,
    'ideal-gas': IDEAL_GAS_BOUNDS,
    'wave-interference': WAVE_BOUNDS,
  };

  assert.equal(IDEAL_GAS_BOUNDS.volume.step, 0.1);
  const halved = calculateIdealGas({ temperature: 300, volume: 11.2, moles: 1 });
  assert.equal(halved.volume, 11.2);
  assert.equal(halved.pressureKpa, 222.7);

  for (const exp of EXPERIMENT_LIST) {
    const expBounds = boundsByExp[exp.id];
    assert.ok(expBounds, `Missing bounds mapping for ${exp.id}`);
    const sets = [{ name: 'defaultParams', params: exp.defaultParams }, ...exp.presets.map((p) => ({ name: p.label, params: p.params }))];

    for (const set of sets) {
      for (const [key, val] of Object.entries(set.params)) {
        if (typeof val !== 'number' || !expBounds[key]) continue;
        const { min, max, step } = expBounds[key];
        assert.ok(val >= min && val <= max, `${exp.id} (${set.name}) ${key}=${val} out of [${min}, ${max}]`);
        const stepsFromMin = (val - min) / step;
        assert.ok(
          Math.abs(stepsFromMin - Math.round(stepsFromMin)) < 1e-6,
          `${exp.id} (${set.name}) ${key}=${val} is not aligned with min=${min}, step=${step}`
        );
      }
    }
  }
});

test('All experiment formulas and physical quantities preserve exact scientific letter case', () => {
  assert.equal(EXPERIMENTS['ohms-law'].formula, 'I = U / R');
  assert.ok(EXPERIMENTS['ohms-law'].quantities.includes('P (Вт)'));

  assert.equal(EXPERIMENTS['free-fall'].formula, 's = g·t² / 2');
  assert.ok(EXPERIMENTS['free-fall'].quantities.includes('h (м)'));
  assert.ok(EXPERIMENTS['free-fall'].quantities.includes('g (м/с²)'));

  assert.equal(EXPERIMENTS['projectile-motion'].formula, 'L = v₀²·sin(2α) / g');
  assert.equal(EXPERIMENTS.refraction.formula, 'n₁·sin(θ₁) = n₂·sin(θ₂)');
  assert.equal(EXPERIMENTS['newtons-second-law'].formula, 'a = (F_тяги − F_тр) / m');
  assert.ok(EXPERIMENTS['newtons-second-law'].quantities.includes('m (кг)'));

  assert.equal(EXPERIMENTS['ideal-gas'].formula, 'pV = nRT');
  assert.ok(EXPERIMENTS['ideal-gas'].quantities.includes('p (кПа)'));
  assert.equal(EXPERIMENTS['wave-interference'].formula, 'y_рез = y₁ + y₂');
});
