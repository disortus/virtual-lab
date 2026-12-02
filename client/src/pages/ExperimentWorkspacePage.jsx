import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getExperimentById } from '../simulations/index.js';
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

export function ExperimentWorkspacePage() {
  const { experimentId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const experiment = getExperimentById(experimentId);
  const initialMode = searchParams.get('mode') === 'free' ? 'free' : 'guided';
  const [mode, setMode] = useState(initialMode);

  const [params, setParams] = useState(() => (experiment ? { ...experiment.defaultParams } : {}));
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

  // Reset workspace state when switching experiments
  useEffect(() => {
    if (!experiment) return;
    setParams({ ...experiment.defaultParams });
    setLiveKinematics(null);
    setRecentActions([]);
    setMessages([]);
    setMentorError('');
    setLastMentorMeta(null);
    setMeasurementNotice(null);
    setReportError('');
    document.title = `${experiment.shortTitle} | Virtual Science Lab`;
  }, [experimentId]);

  useEffect(() => {
    const queryMode = searchParams.get('mode');
    if (queryMode === 'guided' || queryMode === 'free') {
      setMode(queryMode);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchMentorHealth().then((health) => {
      if (health?.aiMode) setAiMode(health.aiMode);
      if (health?.provider) setAiProvider(health.provider);
    });
  }, []);

  const computed = useMemo(() => {
    if (!experiment) return null;
    return experiment.calculate(params);
  }, [experiment, params]);

  const logAction = useCallback((text) => {
    setRecentActions((prev) => [...prev.slice(-9), text]);
  }, []);

  const updateParam = (key, value, label) => {
    setParams((prev) => ({ ...prev, [key]: value }));
    if (label) logAction(`Изменено ${label} → ${value}`);
  };

  const applyPreset = (preset) => {
    setParams((prev) => ({ ...prev, ...preset.params }));
    logAction(`Выбран пресет: ${preset.label}`);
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
      showMeasurementNotice(
        'warning',
        'Замер с такими же параметрами уже есть в журнале. Измените хотя бы один значимый параметр установки.'
      );
      return;
    }
    setReportError('');
    showMeasurementNotice('info', 'Замер зафиксирован в журнале измерений.');
    logAction('Зафиксирован экспериментальный замер в журнале');
  };

  const buildMentorPayload = useCallback(
    (extra = {}) => ({
      experimentId: experiment.id,
      mode,
      phase: mode === 'guided' ? research.phase : 'explore',
      parameters: params,
      results: computed,
      hypothesisChoice: research.hypothesisLabel,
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
    [experiment, mode, research, params, computed, recentActions, messages]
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
      const response = await requestMentor(endpointType, buildMentorPayload(extra));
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
      setMentorError(err.message || 'Не удалось получить ответ от AI Lab Mentor.');
    } finally {
      setMentorLoading(false);
    }
  };

  const handleExplainCurrent = () => {
    callMentor('explain', { action: 'explain_current_state' }, 'Объясни, что сейчас происходит на стенде.');
  };

  const handleQuickAction = (action) => {
    if (action === 'explain_current_state') {
      handleExplainCurrent();
      return;
    }
    const label =
      action === 'what_next'
        ? 'Что мне стоит проверить дальше?'
        : 'Почему график выглядит именно так?';
    callMentor('explain', { action }, label);
  };

  const handleSendMessage = (text) => {
    callMentor('chat', { action: 'chat', message: text }, text);
  };

  const handleAnalyzeWithMentor = () => {
    callMentor(
      'analyze',
      { action: 'analyze_experiment' },
      'Помоги проанализировать гипотезу и собранные измерения.'
    );
  };

  const handleReviewConclusion = () => {
    callMentor(
      'analyze',
      { action: 'review_conclusion', conclusion: research.conclusion },
      'Проверь, пожалуйста, логичность моего научного вывода.'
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
      const report = saveReport({
        experimentId: experiment.id,
        experimentCode: experiment.code,
        experimentTitle: experiment.title,
        objective: experiment.guided.objective,
        researchQuestion: experiment.guided.researchQuestion,
        hypothesisChoice: research.hypothesisLabel || 'Не выбрана',
        hypothesisReasoning: research.hypothesisReasoning || 'Не указано',
        parameters: { ...params },
        measurements: research.measurements,
        columns: experiment.measurementColumns,
        analysisNotes:
          mentorNotes ||
          `Собрано замеров: ${research.measurements.length}. Исследована зависимость для формулы ${experiment.formula}.`,
        conclusion: research.conclusion,
      });

      navigate(`/reports/${report.id}`);
    } catch (err) {
      setReportError(err.message || 'Не удалось сохранить научный отчёт.');
    }
  };

  if (!experiment || !computed) {
    return (
      <div className="container" style={{ paddingBlock: '3rem' }}>
        <div className="panel">
          <div className="panel__body">
            <h1>Эксперимент не найден</h1>
            <p style={{ marginBlock: '1rem', color: 'var(--ink-secondary)' }}>
              Проверьте ссылку или выберите один из четырёх доступных экспериментов в Physics Lab.
            </p>
            <Link to="/labs/physics" className="btn btn--primary">
              Перейти в Physics Lab
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Build chart datasets per experiment
  let chartProps = null;
  if (experiment.id === 'ohms-law') {
    const series = generateOhmsChartSeries(params);
    chartProps = {
      title: series.title,
      xLabel: series.xLabel,
      yLabel: series.yLabel,
      caption: 'Синяя линия — расчётная кривая модели; оранжевая точка — текущая рабочая точка.',
      datasets: [
        { label: 'Модель I', data: series.points, color: '#315BE8', fill: true },
        {
          label: 'Текущая точка',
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
      title: `Кинематика падения (t_полн = ${series.totalTime} с)`,
      xLabel: 'Время t (с)',
      yLabel: 'Высота h (м) / Скорость v (м/с)',
      caption: 'Линейный рост скорости v(t) и параболическое убывание высоты h(t).',
      datasets: [
        { label: 'Высота h(t), м', data: series.heightPoints, color: '#315BE8' },
        { label: 'Скорость v(t), м/с', data: series.velocityPoints, color: '#EF8737' },
      ],
    };
  } else if (experiment.id === 'projectile-motion') {
    const traj = generateProjectileTrajectory(params);
    chartProps = {
      title: `Траектория y(x) · L = ${traj.range} м, H = ${traj.maxHeight} м`,
      xLabel: 'Дальность x (м)',
      yLabel: 'Высота y (м)',
      caption: 'Параболическая траектория полёта снаряда без учёта сопротивления воздуха.',
      datasets: [{ label: 'Траектория y(x)', data: traj.trajectoryPoints, color: '#315BE8', fill: true }],
    };
  } else if (experiment.id === 'refraction') {
    const refCurve = generateRefractionCurve(params);
    chartProps = {
      title: `Угол преломления θ₂(θ₁) при n₁ = ${params.n1}, n₂ = ${params.n2}`,
      xLabel: 'Угол падения θ₁ (°)',
      yLabel: 'Угол преломления θ₂ (°)',
      caption:
        refCurve.criticalAngle !== null
          ? `Критический угол ПВО: θ_кр = ${refCurve.criticalAngle}°. Выше этого угла преломления нет.`
          : 'При n₁ ≤ n₂ преломлённый луч существует для всех углов падения от 0° до 89°.',
      datasets: [
        { label: 'Закон Снеллиуса θ₂(θ₁)', data: refCurve.points, color: '#315BE8' },
        ...(computed.refractedAngle !== null
          ? [
              {
                label: 'Текущий луч',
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
      title: `Сравнение R_общ(R₂) при R₁ = ${spSeries.r1} Ом`,
      xLabel: 'Сопротивление R₂ (Ом)',
      yLabel: 'Общее сопротивление R_общ (Ом)',
      caption: 'Последовательное соединение всегда увеличивает R_общ, параллельное — уменьшает ниже меньшего резистора.',
      datasets: [
        { label: 'Последовательно (R₁ + R₂)', data: spSeries.seriesPoints, color: '#EF8737' },
        { label: 'Параллельно (R₁ || R₂)', data: spSeries.parallelPoints, color: '#315BE8' },
      ],
    };
  } else if (experiment.id === 'newtons-second-law') {
    const nSeries = generateNewtonChartSeries(params);
    chartProps = {
      title: `Зависимость a(F_тяги) при m = ${params.mass} кг и F_тр = ${params.frictionForce} Н`,
      xLabel: 'Приложенная сила F_тяги (Н)',
      yLabel: 'Ускорение a (м/с²)',
      caption: 'До преодоления силы трения ускорение равно 0; далее рост линейный с наклоном 1/m.',
      datasets: [
        { label: 'Ускорение a(F)', data: nSeries.points, color: '#315BE8', fill: true },
        {
          label: 'Текущий режим',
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
      title: `Изотерма p(V) при T = ${params.temperature} К и n = ${params.moles} моль`,
      xLabel: 'Объём V (л)',
      yLabel: 'Давление p (кПа)',
      caption: 'Гипербола Бойля–Мариотта: синяя кривая — текущая температура, пунктир — эталон 300 К.',
      datasets: [
        { label: `Текущая изотерма (${params.temperature} К)`, data: gasSeries.currentPoints, color: '#315BE8', fill: true },
        { label: 'Эталон 300 К', data: gasSeries.referencePoints, color: '#747B83', dashed: true },
        {
          label: 'Текущее состояние',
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
      title: `Результирующая амплитуда A_рез(Δφ) при A = ${params.amplitude} см`,
      xLabel: 'Разность фаз Δφ (°)',
      yLabel: 'Амплитуда A_рез (см)',
      caption: 'Минимум при 180° (деструктивная интерференция), максимум при 0° и 360° (конструктивная).',
      datasets: [
        { label: 'Кривая интерференции', data: waveSeries.points, color: '#315BE8', fill: true },
        {
          label: 'Текущая фаза',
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
          <div className="segmented" role="group" aria-label="Режим работы">
            <button
              type="button"
              className={`segmented__btn ${mode === 'guided' ? 'is-active' : ''}`}
              onClick={() => handleModeChange('guided')}
            >
              Исследование (Guided)
            </button>
            <button
              type="button"
              className={`segmented__btn ${mode === 'free' ? 'is-active' : ''}`}
              onClick={() => handleModeChange('free')}
            >
              Свободный режим (Free)
            </button>
          </div>
          <Link to="/reports" className="btn btn--sm">
            Архив отчётов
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
          <section className="panel" aria-label="Симуляция эксперимента">
            <div className="panel__header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span className="badge badge--blue">{experiment.formula}</span>
                <h2 className="panel__title">Интерактивный стенд</h2>
              </div>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={handleExplainCurrent}
                disabled={mentorLoading}
              >
                Объяснить происходящее
              </button>
            </div>
            <div className="panel__body">
              {experiment.id === 'ohms-law' ? (
                <OhmsLawStage
                  state={computed}
                  onToggleCircuit={() =>
                    updateParam('circuitClosed', !params.circuitClosed, 'положение ключа')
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
                    updateParam('circuitClosed', !params.circuitClosed, 'положение ключа')
                  }
                  onSwitchTopology={(nextType) => updateParam('circuitType', nextType, 'схема соединения')}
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
          <section aria-label="Показания измерительных приборов" className="meters-strip">
            <div className="meters-grid">
              {experiment.id === 'ohms-law' ? (
                <>
                  <MeterReadout label="Сила тока" symbol="I" value={computed.current} unit="А" accent />
                  <MeterReadout label="Напряжение" symbol="U" value={computed.voltage} unit="В" />
                  <MeterReadout label="Сопротивление" symbol="R" value={computed.resistance} unit="Ом" />
                  <MeterReadout label="Мощность" symbol="P" value={computed.power} unit="Вт" />
                </>
              ) : null}

              {experiment.id === 'free-fall' ? (
                <>
                  <MeterReadout
                    label="Полное время"
                    symbol="t_полн"
                    value={computed.totalTime}
                    unit="с"
                    accent
                  />
                  <MeterReadout
                    label="Скорость удара"
                    symbol="v_уд"
                    value={computed.impactVelocity}
                    unit="м/с"
                  />
                  <MeterReadout
                    label="Текущая высота"
                    symbol="h(t)"
                    value={liveKinematics ? liveKinematics.currentHeight : computed.height}
                    unit="м"
                  />
                  <MeterReadout
                    label="Текущая скорость"
                    symbol="v(t)"
                    value={liveKinematics ? liveKinematics.velocity : 0}
                    unit="м/с"
                  />
                </>
              ) : null}

              {experiment.id === 'projectile-motion' ? (
                <>
                  <MeterReadout label="Дальность полёта" symbol="L" value={computed.range} unit="м" accent />
                  <MeterReadout label="Макс. высота" symbol="H" value={computed.maxHeight} unit="м" />
                  <MeterReadout label="Время полёта" symbol="T" value={computed.flightTime} unit="с" />
                  <MeterReadout
                    label="Гориз. скорость"
                    symbol="vx"
                    value={computed.vx}
                    unit="м/с"
                  />
                </>
              ) : null}

              {experiment.id === 'refraction' ? (
                <>
                  <MeterReadout label="Угол падения" symbol="θ₁" value={computed.incidentAngle} unit="°" />
                  <MeterReadout label="Угол отражения" symbol="θ_отр" value={computed.reflectedAngle} unit="°" />
                  <MeterReadout
                    label="Угол преломления"
                    symbol="θ₂"
                    value={computed.isTotalInternalReflection ? 'ПВО' : computed.refractedAngle}
                    unit={computed.isTotalInternalReflection ? '' : '°'}
                    accent
                  />
                  <MeterReadout
                    label="Критич. угол"
                    symbol="θ_кр"
                    value={computed.criticalAngle}
                    unit={computed.criticalAngle !== null ? '°' : ''}
                  />
                </>
              ) : null}

              {experiment.id === 'series-parallel' ? (
                <>
                  <MeterReadout label="Общее R" symbol="R_общ" value={computed.rTotal} unit="Ом" accent />
                  <MeterReadout label="Общий ток" symbol="I_общ" value={computed.iTotal} unit="А" />
                  <MeterReadout label="Ветвь 1 (I₁)" symbol="I₁" value={computed.i1} unit="А" />
                  <MeterReadout label="Ветвь 2 (I₂)" symbol="I₂" value={computed.i2} unit="А" />
                </>
              ) : null}

              {experiment.id === 'newtons-second-law' ? (
                <>
                  <MeterReadout label="Ускорение" symbol="a" value={computed.acceleration} unit="м/с²" accent />
                  <MeterReadout label="Равнодействующая" symbol="F_рез" value={computed.netForce} unit="Н" />
                  <MeterReadout
                    label="Пройденный путь"
                    symbol="s(t)"
                    value={liveKinematics ? liveKinematics.displacement : 0}
                    unit="м"
                  />
                  <MeterReadout
                    label="Скорость"
                    symbol="v(t)"
                    value={liveKinematics ? liveKinematics.velocity : 0}
                    unit="м/с"
                  />
                </>
              ) : null}

              {experiment.id === 'ideal-gas' ? (
                <>
                  <MeterReadout label="Давление" symbol="p" value={computed.pressureKpa} unit="кПа" accent />
                  <MeterReadout label="Давление (атм)" symbol="p_атм" value={computed.pressureAtm} unit="атм" />
                  <MeterReadout label="Температура" symbol="T" value={computed.temperature} unit="К" />
                  <MeterReadout label="Объём сосуда" symbol="V" value={computed.volume} unit="л" />
                </>
              ) : null}

              {experiment.id === 'wave-interference' ? (
                <>
                  <MeterReadout
                    label="Результ. амплитуда"
                    symbol="A_рез"
                    value={computed.resultantAmplitude}
                    unit="см"
                    accent
                  />
                  <MeterReadout label="Разность фаз" symbol="Δφ" value={computed.phaseShift} unit="°" />
                  <MeterReadout label="Скорость волны" symbol="v" value={computed.waveSpeed} unit="м/с" />
                  <MeterReadout
                    label="Интенсивность"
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
                Зафиксировать замер ({research.measurements.length})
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
            <section className="panel panel--muted" aria-label="Панель управления параметрами">
              <div className="panel__header">
                <h2 className="panel__title">Параметры установки</h2>
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => {
                    setParams({ ...experiment.defaultParams });
                    logAction('Сброшены параметры установки');
                  }}
                >
                  Сброс
                </button>
              </div>
              <div className="panel__body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {experiment.id === 'ohms-law' ? (
                  <>
                    <RangeSlider
                      label="Напряжение"
                      symbol="U"
                      unit="В"
                      min={OHMS_BOUNDS.voltage.min}
                      max={OHMS_BOUNDS.voltage.max}
                      step={OHMS_BOUNDS.voltage.step}
                      value={params.voltage}
                      onChange={(v) => updateParam('voltage', v, 'напряжение U')}
                    />
                    <RangeSlider
                      label="Сопротивление"
                      symbol="R"
                      unit="Ом"
                      min={OHMS_BOUNDS.resistance.min}
                      max={OHMS_BOUNDS.resistance.max}
                      step={OHMS_BOUNDS.resistance.step}
                      value={params.resistance}
                      onChange={(v) => updateParam('resistance', v, 'сопротивление R')}
                    />
                    <div>
                      <span className="eyebrow" style={{ display: 'block', marginBottom: '0.35rem' }}>
                        Режим графика
                      </span>
                      <div className="segmented">
                        <button
                          type="button"
                          className={`segmented__btn ${params.chartMode !== 'I_vs_R' ? 'is-active' : ''}`}
                          onClick={() => updateParam('chartMode', 'I_vs_U', 'график I(U)')}
                        >
                          I(U) при R = const
                        </button>
                        <button
                          type="button"
                          className={`segmented__btn ${params.chartMode === 'I_vs_R' ? 'is-active' : ''}`}
                          onClick={() => updateParam('chartMode', 'I_vs_R', 'график I(R)')}
                        >
                          I(R) при U = const
                        </button>
                      </div>
                    </div>
                  </>
                ) : null}

                {experiment.id === 'free-fall' ? (
                  <>
                    <RangeSlider
                      label="Начальная высота"
                      symbol="h"
                      unit="м"
                      min={FREE_FALL_BOUNDS.height.min}
                      max={FREE_FALL_BOUNDS.height.max}
                      step={FREE_FALL_BOUNDS.height.step}
                      value={params.height}
                      onChange={(v) => updateParam('height', v, 'высота h')}
                    />
                    <RangeSlider
                      label="Ускорение свободного падения"
                      symbol="g"
                      unit="м/с²"
                      min={FREE_FALL_BOUNDS.gravity.min}
                      max={FREE_FALL_BOUNDS.gravity.max}
                      step={FREE_FALL_BOUNDS.gravity.step}
                      value={params.gravity}
                      onChange={(v) => updateParam('gravity', v, 'ускорение g')}
                    />
                  </>
                ) : null}

                {experiment.id === 'projectile-motion' ? (
                  <>
                    <RangeSlider
                      label="Начальная скорость"
                      symbol="v₀"
                      unit="м/с"
                      min={PROJECTILE_BOUNDS.velocity.min}
                      max={PROJECTILE_BOUNDS.velocity.max}
                      step={PROJECTILE_BOUNDS.velocity.step}
                      value={params.velocity}
                      onChange={(v) => updateParam('velocity', v, 'начальная скорость v₀')}
                    />
                    <RangeSlider
                      label="Угол запуска"
                      symbol="α"
                      unit="°"
                      min={PROJECTILE_BOUNDS.angle.min}
                      max={PROJECTILE_BOUNDS.angle.max}
                      step={PROJECTILE_BOUNDS.angle.step}
                      value={params.angle}
                      onChange={(v) => updateParam('angle', v, 'угол α')}
                    />
                    <RangeSlider
                      label="Гравитация"
                      symbol="g"
                      unit="м/с²"
                      min={PROJECTILE_BOUNDS.gravity.min}
                      max={PROJECTILE_BOUNDS.gravity.max}
                      step={PROJECTILE_BOUNDS.gravity.step}
                      value={params.gravity}
                      onChange={(v) => updateParam('gravity', v, 'гравитация g')}
                    />
                  </>
                ) : null}

                {experiment.id === 'refraction' ? (
                  <>
                    <RangeSlider
                      label="Угол падения"
                      symbol="θ₁"
                      unit="°"
                      min={REFRACTION_BOUNDS.incidentAngle.min}
                      max={REFRACTION_BOUNDS.incidentAngle.max}
                      step={REFRACTION_BOUNDS.incidentAngle.step}
                      value={params.incidentAngle}
                      onChange={(v) => updateParam('incidentAngle', v, 'угол падения θ₁')}
                    />
                    <RangeSlider
                      label="Показатель среды 1"
                      symbol="n₁"
                      min={REFRACTION_BOUNDS.n1.min}
                      max={REFRACTION_BOUNDS.n1.max}
                      step={REFRACTION_BOUNDS.n1.step}
                      value={params.n1}
                      onChange={(v) => updateParam('n1', v, 'показатель n₁')}
                    />
                    <RangeSlider
                      label="Показатель среды 2"
                      symbol="n₂"
                      min={REFRACTION_BOUNDS.n2.min}
                      max={REFRACTION_BOUNDS.n2.max}
                      step={REFRACTION_BOUNDS.n2.step}
                      value={params.n2}
                      onChange={(v) => updateParam('n2', v, 'показатель n₂')}
                    />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                      {MEDIA_PRESETS.map((m) => (
                        <button
                          key={m.name}
                          type="button"
                          className="btn btn--sm"
                          onClick={() => updateParam('n1', m.n, `среда 1 (${m.name})`)}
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
                      label="Напряжение источника"
                      symbol="U"
                      unit="В"
                      min={SERIES_PARALLEL_BOUNDS.voltage.min}
                      max={SERIES_PARALLEL_BOUNDS.voltage.max}
                      step={SERIES_PARALLEL_BOUNDS.voltage.step}
                      value={params.voltage}
                      onChange={(v) => updateParam('voltage', v, 'напряжение U')}
                    />
                    <RangeSlider
                      label="Резистор R₁"
                      symbol="R₁"
                      unit="Ом"
                      min={SERIES_PARALLEL_BOUNDS.r1.min}
                      max={SERIES_PARALLEL_BOUNDS.r1.max}
                      step={SERIES_PARALLEL_BOUNDS.r1.step}
                      value={params.r1}
                      onChange={(v) => updateParam('r1', v, 'сопротивление R₁')}
                    />
                    <RangeSlider
                      label="Резистор R₂"
                      symbol="R₂"
                      unit="Ом"
                      min={SERIES_PARALLEL_BOUNDS.r2.min}
                      max={SERIES_PARALLEL_BOUNDS.r2.max}
                      step={SERIES_PARALLEL_BOUNDS.r2.step}
                      value={params.r2}
                      onChange={(v) => updateParam('r2', v, 'сопротивление R₂')}
                    />
                  </>
                ) : null}

                {experiment.id === 'newtons-second-law' ? (
                  <>
                    <RangeSlider
                      label="Масса тела"
                      symbol="m"
                      unit="кг"
                      min={NEWTON_BOUNDS.mass.min}
                      max={NEWTON_BOUNDS.mass.max}
                      step={NEWTON_BOUNDS.mass.step}
                      value={params.mass}
                      onChange={(v) => updateParam('mass', v, 'масса m')}
                    />
                    <RangeSlider
                      label="Приложенная сила"
                      symbol="F_тяги"
                      unit="Н"
                      min={NEWTON_BOUNDS.appliedForce.min}
                      max={NEWTON_BOUNDS.appliedForce.max}
                      step={NEWTON_BOUNDS.appliedForce.step}
                      value={params.appliedForce}
                      onChange={(v) => updateParam('appliedForce', v, 'приложенная сила')}
                    />
                    <RangeSlider
                      label="Сила трения"
                      symbol="F_тр"
                      unit="Н"
                      min={NEWTON_BOUNDS.frictionForce.min}
                      max={NEWTON_BOUNDS.frictionForce.max}
                      step={NEWTON_BOUNDS.frictionForce.step}
                      value={params.frictionForce}
                      onChange={(v) => updateParam('frictionForce', v, 'сила трения')}
                    />
                  </>
                ) : null}

                {experiment.id === 'ideal-gas' ? (
                  <>
                    <RangeSlider
                      label="Температура"
                      symbol="T"
                      unit="К"
                      min={IDEAL_GAS_BOUNDS.temperature.min}
                      max={IDEAL_GAS_BOUNDS.temperature.max}
                      step={IDEAL_GAS_BOUNDS.temperature.step}
                      value={params.temperature}
                      onChange={(v) => updateParam('temperature', v, 'температура T')}
                    />
                    <RangeSlider
                      label="Объём сосуда"
                      symbol="V"
                      unit="л"
                      min={IDEAL_GAS_BOUNDS.volume.min}
                      max={IDEAL_GAS_BOUNDS.volume.max}
                      step={IDEAL_GAS_BOUNDS.volume.step}
                      value={params.volume}
                      onChange={(v) => updateParam('volume', v, 'объём V')}
                    />
                    <RangeSlider
                      label="Количество вещества"
                      symbol="n"
                      unit="моль"
                      min={IDEAL_GAS_BOUNDS.moles.min}
                      max={IDEAL_GAS_BOUNDS.moles.max}
                      step={IDEAL_GAS_BOUNDS.moles.step}
                      value={params.moles}
                      onChange={(v) => updateParam('moles', v, 'количество вещества n')}
                    />
                  </>
                ) : null}

                {experiment.id === 'wave-interference' ? (
                  <>
                    <RangeSlider
                      label="Амплитуда волн"
                      symbol="A"
                      unit="см"
                      min={WAVE_BOUNDS.amplitude.min}
                      max={WAVE_BOUNDS.amplitude.max}
                      step={WAVE_BOUNDS.amplitude.step}
                      value={params.amplitude}
                      onChange={(v) => updateParam('amplitude', v, 'амплитуда A')}
                    />
                    <RangeSlider
                      label="Частота"
                      symbol="f"
                      unit="Гц"
                      min={WAVE_BOUNDS.frequency.min}
                      max={WAVE_BOUNDS.frequency.max}
                      step={WAVE_BOUNDS.frequency.step}
                      value={params.frequency}
                      onChange={(v) => updateParam('frequency', v, 'частота f')}
                    />
                    <RangeSlider
                      label="Длина волны"
                      symbol="λ"
                      unit="м"
                      min={WAVE_BOUNDS.wavelength.min}
                      max={WAVE_BOUNDS.wavelength.max}
                      step={WAVE_BOUNDS.wavelength.step}
                      value={params.wavelength}
                      onChange={(v) => updateParam('wavelength', v, 'длина волны λ')}
                    />
                    <RangeSlider
                      label="Сдвиг фаз"
                      symbol="Δφ"
                      unit="°"
                      min={WAVE_BOUNDS.phaseShift.min}
                      max={WAVE_BOUNDS.phaseShift.max}
                      step={WAVE_BOUNDS.phaseShift.step}
                      value={params.phaseShift}
                      onChange={(v) => updateParam('phaseShift', v, 'сдвиг фаз Δφ')}
                    />
                  </>
                ) : null}

                <div>
                  <span className="eyebrow" style={{ display: 'block', marginBottom: '0.35rem' }}>
                    Быстрые пресеты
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

            <section className="panel" aria-label="График эксперимента">
              <div className="panel__header">
                <h2 className="panel__title">Визуализация зависимости</h2>
              </div>
              <div className="panel__body">
                {chartProps ? <ScientificChart {...chartProps} /> : null}
              </div>
            </section>
          </div>

          {/* Measurements Log Table */}
          <section className="panel" aria-label="Журнал наблюдений">
            <div className="panel__header">
              <h2 className="panel__title">Журнал измерений</h2>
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
