import { useEffect } from 'react';
import { calculateNewtonsSecondLaw } from './model.js';
import { useSimulationTimer } from '../hooks/useSimulationTimer.js';
import { StageShell, StageToolbar, SvgStageCanvas } from '../components/StageShell.jsx';
import { STAGE_COLORS, StageTelemetryCard } from '../components/SvgPrimitives.jsx';
import { PauseIcon, PlayIcon, ResetIcon } from '../../components/ui/Icons.jsx';
import { useI18n } from '../../i18n/index.js';

export function NewtonsSecondLawStage({ params, onLiveStateChange }) {
  const { t } = useI18n();
  const full = calculateNewtonsSecondLaw(params);
  const { elapsedTime, running, playPause: handlePlayPause, reset: handleReset } = useSimulationTimer({
    duration: full.timeToEnd,
    enabled: full.isMoving,
    resetDeps: [params.mass, params.appliedForce, params.frictionForce],
  });

  const live = calculateNewtonsSecondLaw({ ...params, elapsedTime });

  useEffect(() => {
    if (onLiveStateChange) onLiveStateChange(live);
  }, [live.time, live.displacement, live.velocity, params.mass, params.appliedForce, params.frictionForce]);

  const trackLeft = 104;
  const trackRight = 598;
  const railY = 248;
  const cartWidth = Math.round(52 + (params.mass / 50) * 34);
  const cartHeight = Math.round(34 + (params.mass / 50) * 18);
  const usableTrackPx = trackRight - trackLeft - cartWidth;
  const cartX = trackLeft + (live.displacement / full.trackLength) * usableTrackPx;
  const cartCenterY = railY - 10 - cartHeight / 2;

  const appliedLen = Math.min(115, (params.appliedForce / 200) * 115);
  const frictionLen = Math.min(95, (full.effectiveFriction / 100) * 95);
  const netLen = Math.min(115, (full.netForce / 200) * 115);

  const meterTicks = [0, 10, 20, 30, 40, 50];
  const mUnit = t('stages.newton.meterUnit');
  const kgUnit = t('stages.newton.kgUnit');
  const nUnit = t('stages.newton.newtonUnit');
  const vUnit = t('stages.newton.velUnit');
  const aUnit = t('stages.newton.accelUnit');

  return (
    <StageShell>
      <SvgStageCanvas
        viewBox="0 0 660 340"
        ariaLabel={t('stages.newton.ariaLabel', {
          mass: params.mass,
          appliedForce: params.appliedForce,
          frictionForce: params.frictionForce,
          acceleration: full.acceleration,
        })}
        title={t('stages.newton.title')}
      >

        {/* Calibrated Track & Friction Surface */}
        <rect x="44" y={railY} width="572" height="24" fill="#EAE5D9" stroke="#17212B" strokeWidth="1.5" />
        <line x1="44" y1={railY} x2="616" y2={railY} stroke="#17212B" strokeWidth="2.5" />
        {meterTicks.map((m) => {
          const x = trackLeft + (m / full.trackLength) * usableTrackPx;
          return (
            <g key={m}>
              <line x1={x} y1={railY} x2={x} y2={railY + 8} stroke="#17212B" strokeWidth="1.5" />
              <text x={x} y={railY + 20} textAnchor="middle" fontSize="10" fontFamily="IBM Plex Mono" fill="#505862">
                {m} {mUnit}
              </text>
            </g>
          );
        })}

        {/* Dynamics Cart Scaled by Mass */}
        <g>
          <rect
            x={cartX}
            y={railY - 10 - cartHeight}
            width={cartWidth}
            height={cartHeight}
            rx="2"
            fill="#FFFFFF"
            stroke="#17212B"
            strokeWidth="2.4"
          />
          <circle cx={cartX + 14} cy={railY - 5} r="5.5" fill="#17212B" />
          <circle cx={cartX + cartWidth - 14} cy={railY - 5} r="5.5" fill="#17212B" />
          <text
            x={cartX + cartWidth / 2}
            y={cartCenterY + 4}
            textAnchor="middle"
            fontSize="12"
            fontFamily="IBM Plex Mono"
            fill="#17212B"
            fontWeight="700"
          >
            {params.mass} {kgUnit}
          </text>
        </g>

        {/* Applied Force Vector (Right, Electric Blue) */}
        {appliedLen > 4 ? (
          <g>
            <line
              x1={cartX + cartWidth}
              y1={cartCenterY}
              x2={cartX + cartWidth + appliedLen}
              y2={cartCenterY}
              stroke="#315BE8"
              strokeWidth="3.2"
            />
            <polygon
              points={`${cartX + cartWidth + appliedLen},${cartCenterY - 5} ${cartX + cartWidth + appliedLen},${cartCenterY + 5} ${cartX + cartWidth + appliedLen + 9},${cartCenterY}`}
              fill="#315BE8"
            />
            <text
              x={cartX + cartWidth + 8}
              y={cartCenterY - 10}
              textAnchor="start"
              fontSize="10.5"
              fontFamily="IBM Plex Mono"
              fill="#315BE8"
              fontWeight="700"
            >
              {t('stages.newton.fAppPrefix')} = {params.appliedForce} {nUnit}
            </text>
          </g>
        ) : null}

        {/* Friction Force Vector (Left, Scientific Orange) */}
        {frictionLen > 4 ? (
          <g>
            <line
              x1={cartX}
              y1={railY - 14}
              x2={cartX - frictionLen}
              y2={railY - 14}
              stroke="#EF8737"
              strokeWidth="3"
            />
            <polygon
              points={`${cartX - frictionLen},${railY - 19} ${cartX - frictionLen},${railY - 9} ${cartX - frictionLen - 9},${railY - 14}`}
              fill="#EF8737"
            />
            <text
              x={cartX - 8}
              y={railY - 24}
              textAnchor="end"
              fontSize="10.5"
              fontFamily="IBM Plex Mono"
              fill="#B55610"
              fontWeight="700"
            >
              {t('stages.newton.fFricPrefix')} = {full.effectiveFriction} {nUnit}
            </text>
          </g>
        ) : null}

        {/* Net Resultant Force Vector Above Cart */}
        {netLen > 4 ? (
          <g>
            <line
              x1={cartX + cartWidth / 2}
              y1={railY - cartHeight - 28}
              x2={cartX + cartWidth / 2 + netLen}
              y2={railY - cartHeight - 28}
              stroke="#17212B"
              strokeWidth="2.6"
              strokeDasharray="4 2"
            />
            <polygon
              points={`${cartX + cartWidth / 2 + netLen},${railY - cartHeight - 33} ${cartX + cartWidth / 2 + netLen},${railY - cartHeight - 23} ${cartX + cartWidth / 2 + netLen + 8},${railY - cartHeight - 28}`}
              fill="#17212B"
            />
            <text
              x={cartX + cartWidth / 2 + netLen / 2}
              y={railY - cartHeight - 36}
              textAnchor="middle"
              fontSize="10.5"
              fontFamily="IBM Plex Mono"
              fill="#17212B"
              fontWeight="700"
            >
              {t('stages.newton.fNetPrefix')} = {full.netForce} {nUnit} · a = {full.acceleration} {aUnit}
            </text>
          </g>
        ) : null}

        {/* Telemetry Box */}
        <StageTelemetryCard
          x={436}
          y={18}
          width={208}
          height={90}
          rowStartY={40}
          rowGap={18.5}
          title={t('stages.newton.telemetryTitle')}
          rows={[
            { text: `a = ${full.acceleration} ${aUnit}`, weight: '600' },
            { text: `s = ${live.displacement} ${mUnit} · v = ${live.velocity} ${vUnit}`, color: STAGE_COLORS.blue },
            {
              text: full.isMoving ? t('stages.newton.timeToEnd', { t: full.timeToEnd }) : t('stages.newton.restLabel'),
              fontSize: '10.5',
              color: full.isMoving ? STAGE_COLORS.secondary : STAGE_COLORS.orangeDark,
            },
          ]}
        />
      </SvgStageCanvas>

      <StageToolbar
        controls={
          <>
            <button type="button" className="btn btn--primary btn--sm" disabled={!full.isMoving} onClick={handlePlayPause}>
              {running ? <PauseIcon /> : <PlayIcon />}
              {running
                ? t('stages.newton.btnPause')
                : live.isFinished
                  ? t('stages.newton.btnRepeat')
                  : elapsedTime > 0
                    ? t('stages.newton.btnResume')
                    : t('stages.newton.btnStart')}
            </button>
            <button type="button" className="btn btn--sm" onClick={handleReset}>
              <ResetIcon />
              {t('stages.newton.btnReset')}
            </button>
          </>
        }
        note={full.isMoving ? t('stages.newton.noteMoving') : t('stages.newton.noteRest')}
      />
    </StageShell>
  );
}
