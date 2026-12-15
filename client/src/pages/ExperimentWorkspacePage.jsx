import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getExperimentById } from '../simulations/index.js';
import { round } from '../simulations/utils.js';
import { OHMS_BOUNDS, generateOhmsChartSeries } from '../simulations/ohms-law/model.js';
import { FREE_FALL_BOUNDS, generateFreeFallSeries } from '../simulations/free-fall/model.js';
import { PROJECTILE_BOUNDS, generateProjectileTrajectory } from '../simulations/projectile-motion/model.js';
import { REFRACTION_BOUNDS, generateRefractionCurve } from '../simulations/refraction/model.js';
import { MEDIA_PRESETS } from '../simulations/refraction/config.js';
import { SERIES_PARALLEL_BOUNDS, generateSeriesParallelSeries } from '../simulations/series-parallel/model.js';
import { NEWTON_BOUNDS, generateNewtonChartSeries } from '../simulations/newtons-second-law/model.js';
import { IDEAL_GAS_BOUNDS, generateIdealGasIsotherm } from '../simulations/ideal-gas/model.js';
import { WAVE_BOUNDS, generateInterferenceCurve } from '../simulations/wave-interference/model.js';
import { OhmsLawStage } from '../simulations/ohms-law/Stage.jsx';
import { FreeFallStage } from '../simulations/free-fall/Stage.jsx';
import { ProjectileStage } from '../simulations/projectile-motion/Stage.jsx';
import { RefractionStage } from '../simulations/refraction/Stage.jsx';
import { SeriesParallelStage } from '../simulations/series-parallel/Stage.jsx';
import { NewtonsSecondLawStage } from '../simulations/newtons-second-law/Stage.jsx';
import { IdealGasStage } from '../simulations/ideal-gas/Stage.jsx';
import { WaveInterferenceStage } from '../simulations/wave-interference/Stage.jsx';
import { RangeSlider } from '../components/ui/RangeSlider.jsx';
import { MeterReadout } from '../components/ui/MeterReadout.jsx';
import { ScientificChart } from '../components/charts/ScientificChart.jsx';
import { MeasurementsTable } from '../components/experiments/MeasurementsTable.jsx';
import { MentorPanel } from '../components/mentor/MentorPanel.jsx';
import { fetchMentorHealth, requestMentor } from '../services/mentorApi.js';
import { GuidedWorkflow } from '../features/research/GuidedWorkflow.jsx';
import { useResearchState } from '../hooks/useResearchState.js';
import { saveReport } from '../services/reportStorage.js';
import { getLocalizedMediaPresets, useI18n } from '../i18n/index.js';

export function ExperimentWorkspacePage() {
  const { experimentId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { locale, t, getExperiment } = useI18n();

  const rawExperiment = getExperimentById(experimentId);
  const experiment = useMemo(() => getExperiment(rawExperiment), [rawExperiment, getExperiment]);
  const mediaPresets = useMemo(() => getLocalizedMediaPresets(MEDIA_PRESETS, locale), [locale]);

  const initialMode = searchParams.get('mode') === 'free' ? 'free' : 'guided';
  const [mode, setMode] = useState(initialMode);

  const [params, setParams] = useState(() => (rawExperiment ? { ...rawExperiment.defaultParams } : {}));
  const [liveKinematics, setLiveKinematics] = useState(null);
  const [recentActions, setRecentActions] = useState([]);

  const [aiMode, setAiMode] = useState('demo');
  const [aiProvider, setAiProvider] = useState(null);
  const [messages, setMessages] = useState([]);
  const [mentorLoading, setMentorLoading] = useState(false);
  const [mentorError, setMentorError] = useState('');
  const [lastMentorMeta, setLastMentorMeta] = useState(null);
  const [measurementNotice, setMeasurementNotice] = useState(null);
  const [reportError, setReportError] = useState('');
  const noticeTimerRef = useRef(null);

  const {
    research,
    setPhase,
    setHypothesis,
    addMeasurement,
    removeMeasurement,
    clearMeasurements,
    setConclusion,
    resetResearch,
  } = useResearchState(experiment?.id || 'ohms-law');

  const showMeasurementNotice = useCallback((type, text) => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    setMeasurementNotice({ type, text });
    noticeTimerRef.current = setTimeout(() => {
      setMeasurementNotice(null);
      noticeTimerRef.current = null;
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  // Reset workspace state only when switching experiments (NOT when changing UI locale)
  useEffect(() => {
    if (!rawExperiment) return;
    setParams({ ...rawExperiment.defaultParams });
    setLiveKinematics(null);
    setRecentActions([]);
    setMessages([]);
    setMentorError('');
    setLastMentorMeta(null);
    setMeasurementNotice(null);
    setReportError('');
  }, [experimentId]);

  useEffect(() => {
    document.title = experiment
      ? t('meta.titles.workspace', { title: experiment.shortTitle })
      : t('meta.titles.workspaceNotFound');
  }, [experiment, t]);

  useEffect(() => {
    const queryMode = searchParams.get('mode');
    if (queryMode === 'guided' || queryMode === 'free') {
      setMode(queryMode);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchMentorHealth(locale).then((health) => {
      if (health?.aiMode) setAiMode(health.aiMode);
      if (health?.provider) setAiProvider(health.provider);
    });
  }, [locale]);

  const computed = useMemo(() => {
    if (!experiment) return null;
    return experiment.calculate(params);
  }, [experiment, params]);

  const logAction = useCallback((text) => {
    setRecentActions((prev) => [...prev.slice(-9), text]);
  }, []);

  const updateParam = (key, value, label) => {
    setParams((prev) => ({ ...prev, [key]: value }));
    if (label) logAction(t('workspace.actions.changedParam', { label, value }));
  };

  const applyPreset = (preset) => {
    setParams((prev) => ({ ...prev, ...preset.params }));
    logAction(t('workspace.actions.selectedPreset', { label: preset.label }));
  };

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    setSearchParams({ mode: nextMode });
  };

  const handleRecordMeasurement = () => {
    if (!experiment || !computed) return;
    const result = addMeasurement({
      parameters: { ...params },
      results: { ...computed },
    });
    if (result?.duplicate) {
      showMeasurementNotice('warning', t('workspace.notices.duplicate'));
      return;
    }
    setReportError('');
    showMeasurementNotice('info', t('workspace.notices.recorded'));
    logAction(t('workspace.actions.recordedMeasurement'));
  };

  const resolvedHypothesisChoice = useMemo(() => {
    if (!experiment) return research.hypothesisLabel || '';
    return (
      experiment.guided.hypothesisOptions.find((opt) => opt.id === research.hypothesisId)?.label ||
      research.hypothesisLabel ||
      ''
    );
  }, [experiment, research.hypothesisId, research.hypothesisLabel]);

  const buildMentorPayload = useCallback(
    (extra = {}) => ({
      experimentId: experiment.id,
      mode,
      phase: mode === 'guided' ? research.phase : 'explore',
      parameters: params,
      results: computed,
      hypothesisChoice: resolvedHypothesisChoice,
      hypothesisReasoning: research.hypothesisReasoning,
      conclusion: research.conclusion,
      recentActions,
      measurements: research.measurements,
      history: messages.filter((m) => m.role === 'user' || m.role === 'mentor').map((m) => ({
        role: m.role,
        text: m.text,
      })),
      ...extra,
    }),
    [experiment, mode, research, resolvedHypothesisChoice, params, computed, recentActions, messages]
  );

  const callMentor = async (endpointType, extra = {}, userBubbleText = '') => {
    if (!experiment || mentorLoading) return;
    setMentorError('');

    if (userBubbleText) {
      setMessages((prev) => [
        ...prev,
        { id: `${Date.now()}-u`, role: 'user', text: userBubbleText },
      ]);
    }

    setMentorLoading(true);
    try {
      const response = await requestMentor(endpointType, buildMentorPayload(extra), locale);
      if (response.aiMode) setAiMode(response.aiMode);
      if (response.provider) setAiProvider(response.provider);
      setLastMentorMeta({
        requestId: response.requestId || null,
        provider: response.provider || null,
        aiMode: response.aiMode || null,
        model: response.model || null,
        fallbackReason: response.fallbackReason || null,
        errorType: response.errorType || null,
        durationMs: response.durationMs ?? null,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-m`,
          role: 'mentor',
          text: response.reply,
          aiMode: response.aiMode,
        },
      ]);
    } catch (err) {
      setMentorError(err.message || t('mentor.errors.generic'));
    } finally {
      setMentorLoading(false);
    }
  };

  const handleExplainCurrent = () => {
    callMentor('explain', { action: 'explain_current_state' }, t('workspace.mentorPrompts.explain'));
  };

  const handleQuickAction = (action) => {
    if (action === 'explain_current_state') {
      handleExplainCurrent();
      return;
    }
    const label =
      action === 'what_next'
        ? t('workspace.mentorPrompts.whatNext')
        : t('workspace.mentorPrompts.explainGraph');
    callMentor('explain', { action }, label);
  };

  const handleSendMessage = (text) => {
    callMentor('chat', { action: 'chat', message: text }, text);
  };

  const handleAnalyzeWithMentor = () => {
    callMentor(
      'analyze',
      { action: 'analyze_experiment' },
      t('workspace.mentorPrompts.analyze')
    );
  };

  const handleReviewConclusion = () => {
    callMentor(
      'analyze',
      { action: 'review_conclusion', conclusion: research.conclusion },
      t('workspace.mentorPrompts.reviewConclusion')
    );
  };

  const handleGenerateReport = () => {
    if (!experiment) return;
    setReportError('');
    const mentorNotes = messages
      .filter((m) => m.role === 'mentor')
      .slice(-2)
      .map((m) => m.text)
      .join('\n\n');

    try {
      const report = saveReport(
        {
          experimentId: experiment.id,
          experimentCode: experiment.code,
          experimentTitle: experiment.title,
          objective: experiment.guided.objective,
          researchQuestion: experiment.guided.researchQuestion,
          hypothesisId: research.hypothesisId || '',
          hypothesisChoice: resolvedHypothesisChoice || t('common.notSelected'),
          hypothesisReasoning: research.hypothesisReasoning || t('common.notProvided'),
          parameters: { ...params },
          measurements: research.measurements,
          columns: experiment.measurementColumns,
          analysisNotes:
            mentorNotes ||
            t('workspace.reportFallbackNotes', {
              count: research.measurements.length,
              formula: experiment.formula,
            }),
          conclusion: research.conclusion,
        },
        locale
      );

      navigate(`/reports/${report.id}`);
    } catch (err) {
      setReportError(err.message || t('workspace.reportSaveError'));
    }
  };

  if (!experiment || !computed) {
    return (
      <div className="container" style={{ paddingBlock: '3rem' }}>
        <div className="panel">
          <div className="panel__body">
            <h1>{t('workspace.notFoundTitle')}</h1>
            <p style={{ marginBlock: '1rem', color: 'var(--ink-secondary)' }}>
              {t('workspace.notFoundDesc')}
            </p>
            <Link to="/labs/physics" className="btn btn--primary">
              {t('workspace.goToPhysicsLab')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Build localized chart datasets per experiment
  let chartProps = null;
  if (experiment.id === 'ohms-law') {
    const series = generateOhmsChartSeries(params);
    const isIR = params.chartMode === 'I_vs_R';
    chartProps = {
      title: isIR
        ? t('workspace.charts.ohmsIR.title', { u: round(params.voltage, 1) })
        : t('workspace.charts.ohmsIU.title', { r: round(params.resistance, 1) }),
      xLabel: isIR ? t('workspace.charts.ohmsIR.xLabel') : t('workspace.charts.ohmsIU.xLabel'),
      yLabel: isIR ? t('workspace.charts.ohmsIR.yLabel') : t('workspace.charts.ohmsIU.yLabel'),
      caption: isIR ? t('workspace.charts.ohmsIR.caption') : t('workspace.charts.ohmsIU.caption'),
      datasets: [
        { label: t('workspace.charts.ohmsIU.modelLabel'), data: series.points, color: '#315BE8', fill: true },
        {
          label: t('workspace.charts.ohmsIU.pointLabel'),
          data: [series.operatingPoint],
          color: '#EF8737',
          fillColor: '#EF8737',
          pointRadius: 6,
          showLine: false,
        },
      ],
    };
  } else if (experiment.id === 'free-fall') {
    const series = generateFreeFallSeries(params);
    chartProps = {
      title: t('workspace.charts.freeFall.title', { t: series.totalTime }),
      xLabel: t('workspace.charts.freeFall.xLabel'),
      yLabel: t('workspace.charts.freeFall.yLabel'),
      caption: t('workspace.charts.freeFall.caption'),
      datasets: [
        { label: t('workspace.charts.freeFall.heightLabel'), data: series.heightPoints, color: '#315BE8' },
        { label: t('workspace.charts.freeFall.velocityLabel'), data: series.velocityPoints, color: '#EF8737' },
      ],
    };
  } else if (experiment.id === 'projectile-motion') {
    const traj = generateProjectileTrajectory(params);
    chartProps = {
      title: t('workspace.charts.projectile.title', { range: traj.range, maxHeight: traj.maxHeight }),
      xLabel: t('workspace.charts.projectile.xLabel'),
      yLabel: t('workspace.charts.projectile.yLabel'),
      caption: t('workspace.charts.projectile.caption'),
      datasets: [
        {
          label: t('workspace.charts.projectile.seriesLabel'),
          data: traj.trajectoryPoints,
          color: '#315BE8',
          fill: true,
        },
      ],
    };
  } else if (experiment.id === 'refraction') {
    const refCurve = generateRefractionCurve(params);
    chartProps = {
      title: t('workspace.charts.refraction.title', { n1: params.n1, n2: params.n2 }),
      xLabel: t('workspace.charts.refraction.xLabel'),
      yLabel: t('workspace.charts.refraction.yLabel'),
      caption:
        refCurve.criticalAngle !== null
          ? t('workspace.charts.refraction.captionCrit', { critical: refCurve.criticalAngle })
          : t('workspace.charts.refraction.captionNoCrit'),
      datasets: [
        { label: t('workspace.charts.refraction.seriesLabel'), data: refCurve.points, color: '#315BE8' },
        ...(computed.refractedAngle !== null
          ? [
              {
                label: t('workspace.charts.refraction.pointLabel'),
                data: [{ x: computed.incidentAngle, y: computed.refractedAngle }],
                color: '#EF8737',
                fillColor: '#EF8737',
                pointRadius: 6,
                showLine: false,
              },
            ]
          : []),
      ],
    };
  } else if (experiment.id === 'series-parallel') {
    const spSeries = generateSeriesParallelSeries(params);
    chartProps = {
      title: t('workspace.charts.seriesParallel.title', { r1: spSeries.r1 }),
      xLabel: t('workspace.charts.seriesParallel.xLabel'),
      yLabel: t('workspace.charts.seriesParallel.yLabel'),
      caption: t('workspace.charts.seriesParallel.caption'),
      datasets: [
        { label: t('workspace.charts.seriesParallel.seriesLabel'), data: spSeries.seriesPoints, color: '#EF8737' },
        { label: t('workspace.charts.seriesParallel.parallelLabel'), data: spSeries.parallelPoints, color: '#315BE8' },
      ],
    };
  } else if (experiment.id === 'newtons-second-law') {
    const nSeries = generateNewtonChartSeries(params);
    chartProps = {
      title: t('workspace.charts.newton.title', { mass: params.mass, friction: params.frictionForce }),
      xLabel: t('workspace.charts.newton.xLabel'),
      yLabel: t('workspace.charts.newton.yLabel'),
      caption: t('workspace.charts.newton.caption'),
      datasets: [
        { label: t('workspace.charts.newton.seriesLabel'), data: nSeries.points, color: '#315BE8', fill: true },
        {
          label: t('workspace.charts.newton.pointLabel'),
          data: [nSeries.operatingPoint],
          color: '#EF8737',
          fillColor: '#EF8737',
          pointRadius: 6,
          showLine: false,
        },
      ],
    };
  } else if (experiment.id === 'ideal-gas') {
    const gasSeries = generateIdealGasIsotherm(params);
    chartProps = {
      title: t('workspace.charts.idealGas.title', { temp: params.temperature, moles: params.moles }),
      xLabel: t('workspace.charts.idealGas.xLabel'),
      yLabel: t('workspace.charts.idealGas.yLabel'),
      caption: t('workspace.charts.idealGas.caption'),
      datasets: [
        {
          label: t('workspace.charts.idealGas.currentLabel', { temp: params.temperature }),
          data: gasSeries.currentPoints,
          color: '#315BE8',
          fill: true,
        },
        { label: t('workspace.charts.idealGas.referenceLabel'), data: gasSeries.referencePoints, color: '#747B83', dashed: true },
        {
          label: t('workspace.charts.idealGas.pointLabel'),
          data: [gasSeries.operatingPoint],
          color: '#EF8737',
          fillColor: '#EF8737',
          pointRadius: 6,
          showLine: false,
        },
      ],
    };
  } else if (experiment.id === 'wave-interference') {
    const waveSeries = generateInterferenceCurve(params);
    chartProps = {
      title: t('workspace.charts.wave.title', { amp: params.amplitude }),
      xLabel: t('workspace.charts.wave.xLabel'),
      yLabel: t('workspace.charts.wave.yLabel'),
      caption: t('workspace.charts.wave.caption'),
      datasets: [
        { label: t('workspace.charts.wave.seriesLabel'), data: waveSeries.points, color: '#315BE8', fill: true },
        {
          label: t('workspace.charts.wave.pointLabel'),
          data: [waveSeries.operatingPoint],
          color: '#EF8737',
          fillColor: '#EF8737',
          pointRadius: 6,
          showLine: false,
        },
      ],
    };
  }

  return (
    <div className="container workspace-shell">
      {/* Workspace Header Strip */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: '1rem',
          paddingBottom: '1rem',
          marginBottom: '1.25rem',
          borderBottom: '1px solid var(--border-strong)',
        }}
      >
        <div>
          <div className="eyebrow" style={{ marginBottom: '0.35rem' }}>
            <Link to="/labs/physics" style={{ textDecoration: 'none' }}>
              PHYSICS LAB
            </Link>{' '}
            / {experiment.code} · {experiment.branch}
          </div>
          <h1 style={{ fontSize: 'var(--text-2xl)' }}>{experiment.title}</h1>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.65rem' }}>
          <div className="segmented" role="group" aria-label={t('workspace.modeAria')}>
            <button
              type="button"
              className={`segmented__btn ${mode === 'guided' ? 'is-active' : ''}`}
              onClick={() => handleModeChange('guided')}
            >
              {t('workspace.modeGuided')}
            </button>
            <button
              type="button"
              className={`segmented__btn ${mode === 'free' ? 'is-active' : ''}`}
              onClick={() => handleModeChange('free')}
            >
              {t('workspace.modeFree')}
            </button>
          </div>
          <Link to="/reports" className="btn btn--sm">
            {t('workspace.reportsArchive')}
          </Link>
        </div>
      </div>

      <div className="workspace-grid">
        <div className="workspace-primary">
          {/* Guided Research Stepper & Phase Card */}
          {mode === 'guided' ? (
            <GuidedWorkflow
              experiment={experiment}
              research={research}
              measurementNotice={measurementNotice}
              reportError={reportError}
              onPhaseChange={setPhase}
              onSelectHypothesis={setHypothesis}
              onRecordMeasurement={handleRecordMeasurement}
              onAnalyzeWithMentor={handleAnalyzeWithMentor}
              onConclusionChange={setConclusion}
              onReviewConclusion={handleReviewConclusion}
              onGenerateReport={handleGenerateReport}
              onResetResearch={resetResearch}
            />
          ) : null}

          {/* Full-width Interactive Simulation Stage */}
          <section className="panel" aria-label={t('workspace.stageSectionAria')}>
            <div className="panel__header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span className="badge badge--blue">{experiment.formula}</span>
                <h2 className="panel__title">{t('workspace.stageTitle')}</h2>
              </div>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={handleExplainCurrent}
                disabled={mentorLoading}
              >
                {t('workspace.explainBtn')}
              </button>
            </div>
            <div className="panel__body">
              {experiment.id === 'ohms-law' ? (
                <OhmsLawStage
                  state={computed}
                  onToggleCircuit={() =>
                    updateParam('circuitClosed', !params.circuitClosed, t('workspace.actions.switchKey'))
                  }
                />
              ) : null}

              {experiment.id === 'free-fall' ? (
                <FreeFallStage params={params} onLiveStateChange={setLiveKinematics} />
              ) : null}

              {experiment.id === 'projectile-motion' ? (
                <ProjectileStage
                  params={params}
                  measurements={research.measurements}
                  onLiveStateChange={setLiveKinematics}
                />
              ) : null}

              {experiment.id === 'refraction' ? <RefractionStage state={computed} /> : null}

              {experiment.id === 'series-parallel' ? (
                <SeriesParallelStage
                  state={computed}
                  onToggleCircuit={() =>
                    updateParam('circuitClosed', !params.circuitClosed, t('workspace.actions.switchKey'))
                  }
                  onSwitchTopology={(nextType) =>
                    updateParam('circuitType', nextType, t('workspace.actions.circuitTopology'))
                  }
                />
              ) : null}

              {experiment.id === 'newtons-second-law' ? (
                <NewtonsSecondLawStage params={params} onLiveStateChange={setLiveKinematics} />
              ) : null}

              {experiment.id === 'ideal-gas' ? <IdealGasStage state={computed} /> : null}

              {experiment.id === 'wave-interference' ? (
                <WaveInterferenceStage params={params} state={computed} />
              ) : null}
            </div>
          </section>

          {/* Integrated Digital Meters Strip + Single Record Action */}
          <section aria-label={t('workspace.metersAria')} className="meters-strip">
            <div className="meters-grid">
              {experiment.id === 'ohms-law' ? (
                <>
                  <MeterReadout
                    label={t('workspace.meters.ohmsLaw.currentLabel')}
                    symbol="I"
                    value={computed.current}
                    unit={t('workspace.meters.ohmsLaw.currentUnit')}
                    accent
                  />
                  <MeterReadout
                    label={t('workspace.meters.ohmsLaw.voltageLabel')}
                    symbol="U"
                    value={computed.voltage}
                    unit={t('workspace.meters.ohmsLaw.voltageUnit')}
                  />
                  <MeterReadout
                    label={t('workspace.meters.ohmsLaw.resistanceLabel')}
                    symbol="R"
                    value={computed.resistance}
                    unit={t('workspace.meters.ohmsLaw.resistanceUnit')}
                  />
                  <MeterReadout
                    label={t('workspace.meters.ohmsLaw.powerLabel')}
                    symbol="P"
                    value={computed.power}
                    unit={t('workspace.meters.ohmsLaw.powerUnit')}
                  />
                </>
              ) : null}

              {experiment.id === 'free-fall' ? (
                <>
                  <MeterReadout
                    label={t('workspace.meters.freeFall.totalTimeLabel')}
                    symbol={t('workspace.meters.freeFall.totalTimeSymbol')}
                    value={computed.totalTime}
                    unit={t('workspace.meters.freeFall.totalTimeUnit')}
                    accent
                  />
                  <MeterReadout
                    label={t('workspace.meters.freeFall.impactVelocityLabel')}
                    symbol={t('workspace.meters.freeFall.impactVelocitySymbol')}
                    value={computed.impactVelocity}
                    unit={t('workspace.meters.freeFall.impactVelocityUnit')}
                  />
                  <MeterReadout
                    label={t('workspace.meters.freeFall.currentHeightLabel')}
                    symbol="h(t)"
                    value={liveKinematics ? liveKinematics.currentHeight : computed.height}
                    unit={t('workspace.meters.freeFall.currentHeightUnit')}
                  />
                  <MeterReadout
                    label={t('workspace.meters.freeFall.currentVelocityLabel')}
                    symbol="v(t)"
                    value={liveKinematics ? liveKinematics.velocity : 0}
                    unit={t('workspace.meters.freeFall.currentVelocityUnit')}
                  />
                </>
              ) : null}

              {experiment.id === 'projectile-motion' ? (
                <>
                  <MeterReadout
                    label={t('workspace.meters.projectile.rangeLabel')}
                    symbol="L"
                    value={computed.range}
                    unit={t('workspace.meters.projectile.rangeUnit')}
                    accent
                  />
                  <MeterReadout
                    label={t('workspace.meters.projectile.maxHeightLabel')}
                    symbol="H"
                    value={computed.maxHeight}
                    unit={t('workspace.meters.projectile.maxHeightUnit')}
                  />
                  <MeterReadout
                    label={t('workspace.meters.projectile.flightTimeLabel')}
                    symbol="T"
                    value={computed.flightTime}
                    unit={t('workspace.meters.projectile.flightTimeUnit')}
                  />
                  <MeterReadout
                    label={t('workspace.meters.projectile.vxLabel')}
                    symbol="vx"
                    value={computed.vx}
                    unit={t('workspace.meters.projectile.vxUnit')}
                  />
                </>
              ) : null}

              {experiment.id === 'refraction' ? (
                <>
                  <MeterReadout
                    label={t('workspace.meters.refraction.incidentLabel')}
                    symbol="θ₁"
                    value={computed.incidentAngle}
                    unit="°"
                  />
                  <MeterReadout
                    label={t('workspace.meters.refraction.reflectedLabel')}
                    symbol={t('workspace.meters.refraction.reflectedSymbol')}
                    value={computed.reflectedAngle}
                    unit="°"
                  />
                  <MeterReadout
                    label={t('workspace.meters.refraction.refractedLabel')}
                    symbol="θ₂"
                    value={computed.isTotalInternalReflection ? t('workspace.tirShort') : computed.refractedAngle}
                    unit={computed.isTotalInternalReflection ? '' : '°'}
                    accent
                  />
                  <MeterReadout
                    label={t('workspace.meters.refraction.criticalLabel')}
                    symbol={t('workspace.meters.refraction.criticalSymbol')}
                    value={computed.criticalAngle}
                    unit={computed.criticalAngle !== null ? '°' : ''}
                  />
                </>
              ) : null}

              {experiment.id === 'series-parallel' ? (
                <>
                  <MeterReadout
                    label={t('workspace.meters.seriesParallel.rTotalLabel')}
                    symbol={t('workspace.meters.seriesParallel.rTotalSymbol')}
                    value={computed.rTotal}
                    unit={t('workspace.meters.seriesParallel.rTotalUnit')}
                    accent
                  />
                  <MeterReadout
                    label={t('workspace.meters.seriesParallel.iTotalLabel')}
                    symbol={t('workspace.meters.seriesParallel.iTotalSymbol')}
                    value={computed.iTotal}
                    unit={t('workspace.meters.seriesParallel.iTotalUnit')}
                  />
                  <MeterReadout
                    label={t('workspace.meters.seriesParallel.i1Label')}
                    symbol="I₁"
                    value={computed.i1}
                    unit={t('workspace.meters.seriesParallel.iTotalUnit')}
                  />
                  <MeterReadout
                    label={t('workspace.meters.seriesParallel.i2Label')}
                    symbol="I₂"
                    value={computed.i2}
                    unit={t('workspace.meters.seriesParallel.iTotalUnit')}
                  />
                </>
              ) : null}

              {experiment.id === 'newtons-second-law' ? (
                <>
                  <MeterReadout
                    label={t('workspace.meters.newton.accLabel')}
                    symbol="a"
                    value={computed.acceleration}
                    unit={t('workspace.meters.newton.accUnit')}
                    accent
                  />
                  <MeterReadout
                    label={t('workspace.meters.newton.netForceLabel')}
                    symbol={t('workspace.meters.newton.netForceSymbol')}
                    value={computed.netForce}
                    unit={t('workspace.meters.newton.netForceUnit')}
                  />
                  <MeterReadout
                    label={t('workspace.meters.newton.dispLabel')}
                    symbol="s(t)"
                    value={liveKinematics ? liveKinematics.displacement : 0}
                    unit={t('workspace.meters.newton.dispUnit')}
                  />
                  <MeterReadout
                    label={t('workspace.meters.newton.velLabel')}
                    symbol="v(t)"
                    value={liveKinematics ? liveKinematics.velocity : 0}
                    unit={t('workspace.meters.newton.velUnit')}
                  />
                </>
              ) : null}

              {experiment.id === 'ideal-gas' ? (
                <>
                  <MeterReadout
                    label={t('workspace.meters.idealGas.pressureKpaLabel')}
                    symbol="p"
                    value={computed.pressureKpa}
                    unit={t('workspace.meters.idealGas.pressureKpaUnit')}
                    accent
                  />
                  <MeterReadout
                    label={t('workspace.meters.idealGas.pressureAtmLabel')}
                    symbol={t('workspace.meters.idealGas.pressureAtmSymbol')}
                    value={computed.pressureAtm}
                    unit={t('workspace.meters.idealGas.pressureAtmUnit')}
                  />
                  <MeterReadout
                    label={t('workspace.meters.idealGas.tempLabel')}
                    symbol="T"
                    value={computed.temperature}
                    unit={t('workspace.meters.idealGas.tempUnit')}
                  />
                  <MeterReadout
                    label={t('workspace.meters.idealGas.volumeLabel')}
                    symbol="V"
                    value={computed.volume}
                    unit={t('workspace.meters.idealGas.volumeUnit')}
                  />
                </>
              ) : null}

              {experiment.id === 'wave-interference' ? (
                <>
                  <MeterReadout
                    label={t('workspace.meters.wave.resultantLabel')}
                    symbol={t('workspace.meters.wave.resultantSymbol')}
                    value={computed.resultantAmplitude}
                    unit={t('workspace.meters.wave.resultantUnit')}
                    accent
                  />
                  <MeterReadout label={t('workspace.meters.wave.phaseLabel')} symbol="Δφ" value={computed.phaseShift} unit="°" />
                  <MeterReadout
                    label={t('workspace.meters.wave.speedLabel')}
                    symbol="v"
                    value={computed.waveSpeed}
                    unit={t('workspace.meters.wave.speedUnit')}
                  />
                  <MeterReadout
                    label={t('workspace.meters.wave.intensityLabel')}
                    symbol="I/I_max"
                    value={computed.intensityRatio}
                    unit=""
                  />
                </>
              ) : null}
            </div>
            <div className="meters-action">
              <button
                type="button"
                className="btn btn--primary"
                style={{ width: '100%', whiteSpace: 'nowrap' }}
                onClick={handleRecordMeasurement}
              >
                {t('workspace.recordBtn', { count: research.measurements.length })}
              </button>
            </div>
          </section>

          {measurementNotice ? (
            <div
              role="status"
              className={`alert ${measurementNotice.type === 'warning' ? 'alert--warning' : 'alert--info'}`}
            >
              {measurementNotice.text}
            </div>
          ) : null}

          {/* Parameters Deck + Live Scientific Chart */}
          <div className="workspace-deck-grid">
            <section className="panel panel--muted" aria-label={t('workspace.paramsSectionAria')}>
              <div className="panel__header">
                <h2 className="panel__title">{t('workspace.paramsTitle')}</h2>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => {
                    setParams({ ...experiment.defaultParams });
                    logAction(t('workspace.actions.resetParams'));
                  }}
                >
                  {t('common.reset')}
                </button>
              </div>
              <div className="panel__body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {experiment.id === 'ohms-law' ? (
                  <>
                    <RangeSlider
                      label={t('workspace.controls.voltage.label')}
                      symbol="U"
                      unit={t('workspace.controls.voltage.unit')}
                      min={OHMS_BOUNDS.voltage.min}
                      max={OHMS_BOUNDS.voltage.max}
                      step={OHMS_BOUNDS.voltage.step}
                      value={params.voltage}
                      onChange={(v) => updateParam('voltage', v, t('workspace.controls.voltage.actionLabel'))}
                    />
                    <RangeSlider
                      label={t('workspace.controls.resistance.label')}
                      symbol="R"
                      unit={t('workspace.controls.resistance.unit')}
                      min={OHMS_BOUNDS.resistance.min}
                      max={OHMS_BOUNDS.resistance.max}
                      step={OHMS_BOUNDS.resistance.step}
                      value={params.resistance}
                      onChange={(v) => updateParam('resistance', v, t('workspace.controls.resistance.actionLabel'))}
                    />
                    <div>
                      <span className="eyebrow" style={{ display: 'block', marginBottom: '0.35rem' }}>
                        {t('workspace.chartModeLabel')}
                      </span>
                      <div className="segmented">
                        <button
                          type="button"
                          className={`segmented__btn ${params.chartMode !== 'I_vs_R' ? 'is-active' : ''}`}
                          onClick={() => updateParam('chartMode', 'I_vs_U', t('workspace.controls.chartIUAction'))}
                        >
                          {t('workspace.chartModeIU')}
                        </button>
                        <button
                          type="button"
                          className={`segmented__btn ${params.chartMode === 'I_vs_R' ? 'is-active' : ''}`}
                          onClick={() => updateParam('chartMode', 'I_vs_R', t('workspace.controls.chartIRAction'))}
                        >
                          {t('workspace.chartModeIR')}
                        </button>
                      </div>
                    </div>
                  </>
                ) : null}

                {experiment.id === 'free-fall' ? (
                  <>
                    <RangeSlider
                      label={t('workspace.controls.height.label')}
                      symbol="h"
                      unit={t('workspace.controls.height.unit')}
                      min={FREE_FALL_BOUNDS.height.min}
                      max={FREE_FALL_BOUNDS.height.max}
                      step={FREE_FALL_BOUNDS.height.step}
                      value={params.height}
                      onChange={(v) => updateParam('height', v, t('workspace.controls.height.actionLabel'))}
                    />
                    <RangeSlider
                      label={t('workspace.controls.gravity.label')}
                      symbol="g"
                      unit={t('workspace.controls.gravity.unit')}
                      min={FREE_FALL_BOUNDS.gravity.min}
                      max={FREE_FALL_BOUNDS.gravity.max}
                      step={FREE_FALL_BOUNDS.gravity.step}
                      value={params.gravity}
                      onChange={(v) => updateParam('gravity', v, t('workspace.controls.gravity.actionLabel'))}
                    />
                  </>
                ) : null}

                {experiment.id === 'projectile-motion' ? (
                  <>
                    <RangeSlider
                      label={t('workspace.controls.projVelocity.label')}
                      symbol="v₀"
                      unit={t('workspace.controls.projVelocity.unit')}
                      min={PROJECTILE_BOUNDS.velocity.min}
                      max={PROJECTILE_BOUNDS.velocity.max}
                      step={PROJECTILE_BOUNDS.velocity.step}
                      value={params.velocity}
                      onChange={(v) => updateParam('velocity', v, t('workspace.controls.projVelocity.actionLabel'))}
                    />
                    <RangeSlider
                      label={t('workspace.controls.projAngle.label')}
                      symbol="α"
                      unit="°"
                      min={PROJECTILE_BOUNDS.angle.min}
                      max={PROJECTILE_BOUNDS.angle.max}
                      step={PROJECTILE_BOUNDS.angle.step}
                      value={params.angle}
                      onChange={(v) => updateParam('angle', v, t('workspace.controls.projAngle.actionLabel'))}
                    />
                    <RangeSlider
                      label={t('workspace.controls.projGravity.label')}
                      symbol="g"
                      unit={t('workspace.controls.projGravity.unit')}
                      min={PROJECTILE_BOUNDS.gravity.min}
                      max={PROJECTILE_BOUNDS.gravity.max}
                      step={PROJECTILE_BOUNDS.gravity.step}
                      value={params.gravity}
                      onChange={(v) => updateParam('gravity', v, t('workspace.controls.projGravity.actionLabel'))}
                    />
                  </>
                ) : null}

                {experiment.id === 'refraction' ? (
                  <>
                    <RangeSlider
                      label={t('workspace.controls.incidentAngle.label')}
                      symbol="θ₁"
                      unit="°"
                      min={REFRACTION_BOUNDS.incidentAngle.min}
                      max={REFRACTION_BOUNDS.incidentAngle.max}
                      step={REFRACTION_BOUNDS.incidentAngle.step}
                      value={params.incidentAngle}
                      onChange={(v) => updateParam('incidentAngle', v, t('workspace.controls.incidentAngle.actionLabel'))}
                    />
                    <RangeSlider
                      label={t('workspace.controls.n1.label')}
                      symbol="n₁"
                      min={REFRACTION_BOUNDS.n1.min}
                      max={REFRACTION_BOUNDS.n1.max}
                      step={REFRACTION_BOUNDS.n1.step}
                      value={params.n1}
                      onChange={(v) => updateParam('n1', v, t('workspace.controls.n1.actionLabel'))}
                    />
                    <RangeSlider
                      label={t('workspace.controls.n2.label')}
                      symbol="n₂"
                      min={REFRACTION_BOUNDS.n2.min}
                      max={REFRACTION_BOUNDS.n2.max}
                      step={REFRACTION_BOUNDS.n2.step}
                      value={params.n2}
                      onChange={(v) => updateParam('n2', v, t('workspace.controls.n2.actionLabel'))}
                    />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                      {mediaPresets.map((m) => (
                        <button
                          key={m.name}
                          type="button"
                          className="btn btn--sm"
                          onClick={() => updateParam('n1', m.n, t('workspace.actions.medium1', { name: m.name }))}
                        >
                          n₁: {m.name} ({m.n})
                        </button>
                      ))}
                    </div>
                  </>
                ) : null}

                {experiment.id === 'series-parallel' ? (
                  <>
                    <RangeSlider
                      label={t('workspace.controls.spVoltage.label')}
                      symbol="U"
                      unit={t('workspace.controls.spVoltage.unit')}
                      min={SERIES_PARALLEL_BOUNDS.voltage.min}
                      max={SERIES_PARALLEL_BOUNDS.voltage.max}
                      step={SERIES_PARALLEL_BOUNDS.voltage.step}
                      value={params.voltage}
                      onChange={(v) => updateParam('voltage', v, t('workspace.controls.spVoltage.actionLabel'))}
                    />
                    <RangeSlider
                      label={t('workspace.controls.r1.label')}
                      symbol="R₁"
                      unit={t('workspace.controls.r1.unit')}
                      min={SERIES_PARALLEL_BOUNDS.r1.min}
                      max={SERIES_PARALLEL_BOUNDS.r1.max}
                      step={SERIES_PARALLEL_BOUNDS.r1.step}
                      value={params.r1}
                      onChange={(v) => updateParam('r1', v, t('workspace.controls.r1.actionLabel'))}
                    />
                    <RangeSlider
                      label={t('workspace.controls.r2.label')}
                      symbol="R₂"
                      unit={t('workspace.controls.r2.unit')}
                      min={SERIES_PARALLEL_BOUNDS.r2.min}
                      max={SERIES_PARALLEL_BOUNDS.r2.max}
                      step={SERIES_PARALLEL_BOUNDS.r2.step}
                      value={params.r2}
                      onChange={(v) => updateParam('r2', v, t('workspace.controls.r2.actionLabel'))}
                    />
                  </>
                ) : null}

                {experiment.id === 'newtons-second-law' ? (
                  <>
                    <RangeSlider
                      label={t('workspace.controls.mass.label')}
                      symbol="m"
                      unit={t('workspace.controls.mass.unit')}
                      min={NEWTON_BOUNDS.mass.min}
                      max={NEWTON_BOUNDS.mass.max}
                      step={NEWTON_BOUNDS.mass.step}
                      value={params.mass}
                      onChange={(v) => updateParam('mass', v, t('workspace.controls.mass.actionLabel'))}
                    />
                    <RangeSlider
                      label={t('workspace.controls.appliedForce.label')}
                      symbol={t('workspace.controls.appliedForce.symbol')}
                      unit={t('workspace.controls.appliedForce.unit')}
                      min={NEWTON_BOUNDS.appliedForce.min}
                      max={NEWTON_BOUNDS.appliedForce.max}
                      step={NEWTON_BOUNDS.appliedForce.step}
                      value={params.appliedForce}
                      onChange={(v) => updateParam('appliedForce', v, t('workspace.controls.appliedForce.actionLabel'))}
                    />
                    <RangeSlider
                      label={t('workspace.controls.frictionForce.label')}
                      symbol={t('workspace.controls.frictionForce.symbol')}
                      unit={t('workspace.controls.frictionForce.unit')}
                      min={NEWTON_BOUNDS.frictionForce.min}
                      max={NEWTON_BOUNDS.frictionForce.max}
                      step={NEWTON_BOUNDS.frictionForce.step}
                      value={params.frictionForce}
                      onChange={(v) => updateParam('frictionForce', v, t('workspace.controls.frictionForce.actionLabel'))}
                    />
                  </>
                ) : null}

                {experiment.id === 'ideal-gas' ? (
                  <>
                    <RangeSlider
                      label={t('workspace.controls.temperature.label')}
                      symbol="T"
                      unit={t('workspace.controls.temperature.unit')}
                      min={IDEAL_GAS_BOUNDS.temperature.min}
                      max={IDEAL_GAS_BOUNDS.temperature.max}
                      step={IDEAL_GAS_BOUNDS.temperature.step}
                      value={params.temperature}
                      onChange={(v) => updateParam('temperature', v, t('workspace.controls.temperature.actionLabel'))}
                    />
                    <RangeSlider
                      label={t('workspace.controls.volume.label')}
                      symbol="V"
                      unit={t('workspace.controls.volume.unit')}
                      min={IDEAL_GAS_BOUNDS.volume.min}
                      max={IDEAL_GAS_BOUNDS.volume.max}
                      step={IDEAL_GAS_BOUNDS.volume.step}
                      value={params.volume}
                      onChange={(v) => updateParam('volume', v, t('workspace.controls.volume.actionLabel'))}
                    />
                    <RangeSlider
                      label={t('workspace.controls.moles.label')}
                      symbol="n"
                      unit={t('workspace.controls.moles.unit')}
                      min={IDEAL_GAS_BOUNDS.moles.min}
                      max={IDEAL_GAS_BOUNDS.moles.max}
                      step={IDEAL_GAS_BOUNDS.moles.step}
                      value={params.moles}
                      onChange={(v) => updateParam('moles', v, t('workspace.controls.moles.actionLabel'))}
                    />
                  </>
                ) : null}

                {experiment.id === 'wave-interference' ? (
                  <>
                    <RangeSlider
                      label={t('workspace.controls.amplitude.label')}
                      symbol="A"
                      unit={t('workspace.controls.amplitude.unit')}
                      min={WAVE_BOUNDS.amplitude.min}
                      max={WAVE_BOUNDS.amplitude.max}
                      step={WAVE_BOUNDS.amplitude.step}
                      value={params.amplitude}
                      onChange={(v) => updateParam('amplitude', v, t('workspace.controls.amplitude.actionLabel'))}
                    />
                    <RangeSlider
                      label={t('workspace.controls.frequency.label')}
                      symbol="f"
                      unit={t('workspace.controls.frequency.unit')}
                      min={WAVE_BOUNDS.frequency.min}
                      max={WAVE_BOUNDS.frequency.max}
                      step={WAVE_BOUNDS.frequency.step}
                      value={params.frequency}
                      onChange={(v) => updateParam('frequency', v, t('workspace.controls.frequency.actionLabel'))}
                    />
                    <RangeSlider
                      label={t('workspace.controls.wavelength.label')}
                      symbol="λ"
                      unit={t('workspace.controls.wavelength.unit')}
                      min={WAVE_BOUNDS.wavelength.min}
                      max={WAVE_BOUNDS.wavelength.max}
                      step={WAVE_BOUNDS.wavelength.step}
                      value={params.wavelength}
                      onChange={(v) => updateParam('wavelength', v, t('workspace.controls.wavelength.actionLabel'))}
                    />
                    <RangeSlider
                      label={t('workspace.controls.phaseShift.label')}
                      symbol="Δφ"
                      unit="°"
                      min={WAVE_BOUNDS.phaseShift.min}
                      max={WAVE_BOUNDS.phaseShift.max}
                      step={WAVE_BOUNDS.phaseShift.step}
                      value={params.phaseShift}
                      onChange={(v) => updateParam('phaseShift', v, t('workspace.controls.phaseShift.actionLabel'))}
                    />
                  </>
                ) : null}

                <div>
                  <span className="eyebrow" style={{ display: 'block', marginBottom: '0.35rem' }}>
                    {t('workspace.quickPresets')}
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                    {experiment.presets.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        className="btn btn--sm"
                        onClick={() => applyPreset(preset)}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="panel" aria-label={t('workspace.chartSectionAria')}>
              <div className="panel__header">
                <h2 className="panel__title">{t('workspace.chartTitle')}</h2>
              </div>
              <div className="panel__body">
                {chartProps ? <ScientificChart {...chartProps} /> : null}
              </div>
            </section>
          </div>

          {/* Measurements Log Table */}
          <section className="panel" aria-label={t('workspace.logSectionAria')}>
            <div className="panel__header">
              <h2 className="panel__title">{t('workspace.logTitle')}</h2>
            </div>
            <div className="panel__body">
              <MeasurementsTable
                columns={experiment.measurementColumns}
                measurements={research.measurements}
                onRemove={removeMeasurement}
                onClear={clearMeasurements}
              />
            </div>
          </section>
        </div>

        {/* Docked AI Lab Mentor */}
        <div className="workspace-mentor-col">
          <MentorPanel
            experimentTitle={experiment.title}
            mode={mode}
            aiMode={aiMode}
            aiProvider={aiProvider}
            messages={messages}
            loading={mentorLoading}
            error={mentorError}
            contextSummary={{
              experiment: experiment.id,
              mode,
              phase: mode === 'guided' ? research.phase : 'explore',
              locale,
              parameters: params,
              results: computed,
              measurements: research.measurements.length,
              diagnostics: lastMentorMeta,
            }}
            onSendMessage={handleSendMessage}
            onQuickAction={handleQuickAction}
            onClearError={() => setMentorError('')}
          />
        </div>
      </div>
    </div>
  );
}
