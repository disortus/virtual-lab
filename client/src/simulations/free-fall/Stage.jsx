import { useEffect, useMemo } from 'react';
import { calculateFreeFall } from './model.js';
import { useSimulationTimer } from '../hooks/useSimulationTimer.js';
import { StageShell, StageToolbar, SvgStageCanvas } from '../components/StageShell.jsx';
import { STAGE_COLORS, StageTelemetryCard } from '../components/SvgPrimitives.jsx';
import { PauseIcon, PlayIcon, ResetIcon } from '../../components/ui/Icons.jsx';
import { useI18n } from '../../i18n/index.js';

const PLANETS = [
  { key: 'moon', g: 1.62 },
  { key: 'mars', g: 3.72 },
  { key: 'earth', g: 9.81 },
  { key: 'jupiter', g: 24.79 },
];

export function FreeFallStage({ params, onLiveStateChange }) {
  const { t } = useI18n();
  const fullState = calculateFreeFall({ height: params.height, gravity: params.gravity });
  const { elapsedTime, running, playPause: handlePlayPause, reset: handleReset } = useSimulationTimer({
    duration: fullState.totalTime,
    resetDeps: [params.height, params.gravity],
  });

  const liveState = calculateFreeFall({
    height: params.height,
    gravity: params.gravity,
    elapsedTime,
  });

  useEffect(() => {
    if (onLiveStateChange) onLiveStateChange(liveState);
  }, [liveState.time, liveState.currentHeight, liveState.velocity, params.height, params.gravity]);

  // Mathematically exact strobe snapshots at equal time fractions k * totalTime / 6
  const strobePositions = useMemo(() => {
    const marks = [];
    for (let k = 1; k <= 5; k += 1) {
      const tk = (fullState.totalTime * k) / 6;
      if (elapsedTime >= tk) {
        const stateAtTk = calculateFreeFall({
          height: params.height,
          gravity: params.gravity,
          elapsedTime: tk,
        });
        marks.push({ k, t: stateAtTk.time, h: stateAtTk.currentHeight, v: stateAtTk.velocity });
      }
    }
    return marks;
  }, [elapsedTime, fullState.totalTime, params.height, params.gravity]);

  const topY = 46;
  const groundY = 304;
  const spanY = groundY - topY;
  const toSvgY = (h) => groundY - (h / Math.max(1, params.height)) * spanY;
  const ballY = toSvgY(liveState.currentHeight);
  const vectorLen = Math.min(58, (liveState.velocity / Math.max(1, fullState.impactVelocity)) * 54);

  const majorTicks = [0, 0.25, 0.5, 0.75, 1];
  const minorTicks = [0.125, 0.375, 0.625, 0.875];

  const mUnit = t('stages.freeFall.meterUnit');
  const sUnit = t('stages.freeFall.secUnit');
  const vUnit = t('stages.freeFall.velUnit');
  const aUnit = t('stages.freeFall.accelUnit');

  return (
    <StageShell>
      <SvgStageCanvas
        ariaLabel={t('stages.freeFall.ariaLabel', { height: params.height, gravity: params.gravity })}
        title={t('stages.freeFall.title')}
      >

        {/* Tower Gantry Frame */}
        <rect x="200" y={topY - 12} width="160" height={spanY + 12} fill="rgba(255,255,255,0.45)" stroke="#D4CEC0" strokeWidth="1" />
        <line x1="200" y1={topY - 12} x2="360" y2={topY - 12} stroke="#17212B" strokeWidth="2.5" />
        {/* Release clamp */}
        <rect x="272" y={topY - 12} width="16" height="8" fill="#17212B" />

        {/* Vertical Calibrated Scale Ruler */}
        <line x1="128" y1={topY} x2="128" y2={groundY} stroke="#17212B" strokeWidth="2.2" />
        {minorTicks.map((ratio) => {
          const y = toSvgY(params.height * ratio);
          return <line key={ratio} x1="122" y1={y} x2="134" y2={y} stroke="#747B83" strokeWidth="1" />;
        })}
        {majorTicks.map((ratio) => {
          const hVal = Math.round(params.height * ratio * 10) / 10;
          const y = toSvgY(hVal);
          return (
            <g key={ratio}>
              <line x1="136" y1={y} x2="380" y2={y} stroke="rgba(23,33,43,0.12)" strokeDasharray="3 3" />
              <line x1="118" y1={y} x2="138" y2={y} stroke="#17212B" strokeWidth="1.8" />
              <text x="110" y={y + 4} textAnchor="end" fontSize="11" fontFamily="IBM Plex Mono" fill="#17212B">
                {hVal} {mUnit}
              </text>
            </g>
          );
        })}

        {/* Ground Datum */}
        <rect x="90" y={groundY} width="320" height="24" fill="#EAE5D9" stroke="#17212B" strokeWidth="1.5" />
        <line x1="90" y1={groundY} x2="410" y2={groundY} stroke="#17212B" strokeWidth="2.6" />
        <text x="280" y={groundY + 16} textAnchor="middle" fontSize="10" fontFamily="IBM Plex Mono" fill="#505862">
          {t('stages.freeFall.groundLevel')}
        </text>

        {/* Horizontal Coordinate Tracker */}
        <line x1="138" y1={ballY} x2="262" y2={ballY} stroke="#315BE8" strokeWidth="1.2" strokeDasharray="3 2" />

        {/* Mathematically exact strobe positions */}
        {strobePositions.map((pt) => (
          <g key={pt.k}>
            <circle
              cx="280"
              cy={toSvgY(pt.h)}
              r="8.5"
              fill="rgba(49, 91, 232, 0.14)"
              stroke="#315BE8"
              strokeWidth="1.2"
              strokeDasharray="2 2"
            />
            <text x="210" y={toSvgY(pt.h) + 3} fontSize="9.5" fontFamily="IBM Plex Mono" fill="#315BE8">
              {pt.t} {sUnit}
            </text>
          </g>
        ))}

        {/* Active Falling Sphere */}
        <circle cx="280" cy={ballY} r="13" fill="#EF8737" stroke="#17212B" strokeWidth="2.2" />
        <circle cx="276" cy={ballY - 4} r="3" fill="#FFFFFF" opacity="0.75" />

        {/* Velocity Vector */}
        {vectorLen > 3 && !liveState.isLanded ? (
          <g>
            <line x1="304" y1={ballY} x2="304" y2={ballY + vectorLen} stroke="#315BE8" strokeWidth="2.6" />
            <polygon
              points={`299,${ballY + vectorLen} 309,${ballY + vectorLen} 304,${ballY + vectorLen + 8}`}
              fill="#315BE8"
            />
            <text x="314" y={ballY + vectorLen / 2 + 4} fontSize="11" fontFamily="IBM Plex Mono" fill="#315BE8" fontWeight="600">
              v = {liveState.velocity} {vUnit}
            </text>
          </g>
        ) : null}

        {/* Live Telemetry & Initial vs Final Comparison Card (Right) */}
        <StageTelemetryCard
          x={425}
          y={22}
          width={218}
          height={126}
          headerHeight={24}
          strokeWidth={1.4}
          rowStartY={43}
          rowGap={19}
          title={t('stages.freeFall.telemetryTitle')}
          rows={[
            { text: `t = ${liveState.time} / ${fullState.totalTime} ${sUnit}`, fontSize: '11.5', weight: '600' },
            { text: `h: ${params.height} ${mUnit} → ${liveState.currentHeight} ${mUnit}`, fontSize: '11.5' },
            { text: `v: 0 → ${liveState.velocity} ${vUnit}`, fontSize: '11.5', color: STAGE_COLORS.blue, weight: '600' },
            { text: t('stages.freeFall.impactRow', { v: fullState.impactVelocity }), fontSize: '10.5', color: STAGE_COLORS.secondary },
            { text: `g = ${params.gravity} ${aUnit}`, fontSize: '10.5', color: STAGE_COLORS.secondary },
          ]}
        />

        {/* Planet Gravity Comparison Table on Stage */}
        <g transform="translate(425, 166)">
          <rect width="218" height="162" rx="2" fill="#FAF8F3" stroke="#17212B" strokeWidth="1.2" />
          <text x="10" y="20" fontSize="10" fontFamily="IBM Plex Mono" fill="#505862" fontWeight="600">
            {t('stages.freeFall.planetsTitle', { height: params.height })}
          </text>
          <line x1="10" y1="28" x2="208" y2="28" stroke="#D4CEC0" />
          {PLANETS.map((pl, idx) => {
            const pt = Math.round(Math.sqrt((2 * params.height) / pl.g) * 100) / 100;
            const isCurrent = Math.abs(params.gravity - pl.g) < 0.05;
            const y = 50 + idx * 28;
            return (
              <g key={pl.key}>
                {isCurrent ? <rect x="6" y={y - 14} width="206" height="22" fill="rgba(49,91,232,0.1)" /> : null}
                <text x="12" y={y} fontSize="11" fontFamily="IBM Plex Mono" fill={isCurrent ? '#315BE8' : '#17212B'} fontWeight={isCurrent ? '700' : '500'}>
                  {t(`stages.freeFall.planets.${pl.key}`)} ({pl.g})
                </text>
                <text x="204" y={y} textAnchor="end" fontSize="11" fontFamily="IBM Plex Mono" fill={isCurrent ? '#315BE8' : '#17212B'} fontWeight="600">
                  {pt} {sUnit}
                </text>
              </g>
            );
          })}
        </g>
      </SvgStageCanvas>

      <StageToolbar
        controls={
          <>
            <button type="button" className="btn btn--primary btn--sm" onClick={handlePlayPause}>
              {running ? <PauseIcon /> : <PlayIcon />}
              {running
                ? t('stages.freeFall.btnPause')
                : liveState.isLanded
                  ? t('stages.freeFall.btnRepeat')
                  : elapsedTime > 0
                    ? t('stages.freeFall.btnResume')
                    : t('stages.freeFall.btnStart')}
            </button>
            <button type="button" className="btn btn--sm" onClick={handleReset}>
              <ResetIcon />
              {t('stages.freeFall.btnReset')}
            </button>
          </>
        }
        note={t('stages.freeFall.note')}
      />
    </StageShell>
  );
}
