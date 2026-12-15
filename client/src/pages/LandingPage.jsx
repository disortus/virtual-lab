import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { EXPERIMENT_LIST } from '../simulations/index.js';
import { ArrowRightIcon } from '../components/ui/Icons.jsx';
import { useI18n } from '../i18n/index.js';

export function LandingPage() {
  const { t, getExperiment } = useI18n();

  useEffect(() => {
    document.title = t('meta.titles.landing');
  }, [t]);

  const bullets = t('landing.principleBullets');
  const steps = t('landing.steps');

  return (
    <div>
      {/* Hero Section */}
      <section style={{ borderBottom: '1px solid var(--border-strong)', paddingBlock: '3rem 3.5rem' }}>
        <div
          className="container"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '2.25rem',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              <span className="badge badge--blue">{t('landing.badgeBeta')}</span>
              <span className="eyebrow">{t('landing.sectionTrack')}</span>
            </div>

            <h1 style={{ fontSize: 'var(--text-hero)' }}>
              Don&apos;t just learn science.{' '}
              <span style={{ color: 'var(--accent-blue)' }}>Discover it.</span>
            </h1>

            <p style={{ fontSize: 'var(--text-lg)', color: 'var(--ink-secondary)', maxWidth: '56ch' }}>
              {t('landing.heroLead')}
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.35rem' }}>
              <Link to="/labs/physics/ohms-law?mode=guided" className="btn btn--primary">
                {t('landing.ctaStart')}
                <ArrowRightIcon />
              </Link>
              <Link to="/labs/physics" className="btn">
                {t('landing.ctaAllExperiments')}
              </Link>
              <Link to="/labs" className="btn">
                {t('landing.ctaLabsCatalog')}
              </Link>
            </div>
          </div>

          {/* Editorial Schematic Instrument Preview */}
          <div className="panel" aria-label={t('landing.specimenPanelAria')}>
            <div className="panel__header">
              <span className="eyebrow">{t('landing.specimenHeader')}</span>
              <span className="badge badge--live">{t('landing.specimenBadge')}</span>
            </div>
            <div className="panel__body grid-surface" style={{ padding: '1.25rem' }}>
              <svg
                viewBox="0 0 460 270"
                role="img"
                aria-label={t('landing.specimenAria')}
                style={{ width: '100%', height: 'auto' }}
              >
                <title>{t('landing.specimenTitle')}</title>
                {/* Ballistic parabola */}
                <line x1="36" y1="220" x2="425" y2="220" stroke="#17212B" strokeWidth="2" />
                <line x1="36" y1="36" x2="36" y2="220" stroke="#17212B" strokeWidth="2" />
                <path
                  d="M 36 220 Q 195 28 354 220"
                  fill="none"
                  stroke="#315BE8"
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                />
                <circle cx="195" cy="124" r="7" fill="#EF8737" stroke="#17212B" strokeWidth="2" />
                <line x1="195" y1="124" x2="195" y2="220" stroke="#EF8737" strokeWidth="1.3" strokeDasharray="3 3" />
                <text x="206" y="120" fontSize="11.5" fontFamily="IBM Plex Mono" fill="#17212B" fontWeight="600">
                  H = v₀²·sin²(α) / 2g
                </text>
                <text x="354" y="242" textAnchor="middle" fontSize="11" fontFamily="IBM Plex Mono" fill="#505862">
                  {t('landing.specimenRangeLabel')}
                </text>

                {/* Optics insert */}
                <rect x="275" y="18" width="165" height="82" rx="2" fill="#FFFFFF" stroke="#17212B" strokeWidth="1.5" />
                <line x1="275" y1="59" x2="440" y2="59" stroke="#17212B" strokeWidth="1.5" />
                <line x1="358" y1="26" x2="358" y2="92" stroke="#747B83" strokeDasharray="2 2" />
                <line x1="312" y1="28" x2="358" y2="59" stroke="#EF8737" strokeWidth="2.5" />
                <line x1="358" y1="59" x2="386" y2="92" stroke="#315BE8" strokeWidth="2.5" />
                <text x="285" y="34" fontSize="10" fontFamily="IBM Plex Mono" fill="#505862">
                  n₁·sinθ₁ = n₂·sinθ₂
                </text>
              </svg>
              <div
                className="mono"
                style={{
                  marginTop: '0.75rem',
                  paddingTop: '0.65rem',
                  borderTop: '1px solid var(--border-hairline)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  fontSize: '0.78rem',
                  color: 'var(--ink-secondary)',
                }}
              >
                <span>{t('landing.specimenCalc')}</span>
                <span>{t('landing.specimenDialogue')}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Principle & Socratic Dialogue */}
      <section style={{ borderBottom: '1px solid var(--border-strong)', background: 'var(--bg-paper)', paddingBlock: '3rem' }}>
        <div
          className="container"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '2rem',
            alignItems: 'start',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <span className="eyebrow">{t('landing.principleEyebrow')}</span>
            <h2 style={{ fontSize: 'var(--text-2xl)' }}>{t('landing.principleLead')}</h2>
            <p style={{ color: 'var(--ink-secondary)' }}>{t('landing.principleDesc')}</p>
            <ul style={{ paddingLeft: '1.2rem', margin: 0, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {(Array.isArray(bullets) ? bullets : []).map((bullet, idx) => (
                <li key={idx}>{bullet}</li>
              ))}
            </ul>
          </div>

          <div className="panel panel--muted">
            <div className="panel__header">
              <span className="eyebrow">{t('landing.dialogueHeader')}</span>
              <span className="badge badge--blue">EXP—01</span>
            </div>
            <div className="panel__body" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div className="mentor-msg mentor-msg--mentor">
                <div className="mentor-msg__meta">
                  <span>{t('mentor.roleMentor')}</span>
                </div>
                {t('landing.dialogueMsg1')}
              </div>
              <div className="mentor-msg mentor-msg--student">
                <div className="mentor-msg__meta">
                  <span>{t('landing.studentLabel')}</span>
                </div>
                {t('landing.dialogueMsg2')}
              </div>
              <div className="mentor-msg mentor-msg--mentor">
                <div className="mentor-msg__meta">
                  <span>{t('mentor.roleMentor')}</span>
                </div>
                {t('landing.dialogueMsg3')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6-Step Guided Research Cycle */}
      <section style={{ borderBottom: '1px solid var(--border-strong)', paddingBlock: '3rem' }}>
        <div className="container">
          <div style={{ marginBottom: '1.5rem' }}>
            <span className="eyebrow">{t('landing.cycleEyebrow')}</span>
            <h2 style={{ fontSize: 'var(--text-2xl)', marginTop: '0.25rem' }}>{t('landing.cycleTitle')}</h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
              gap: '1px',
              background: 'var(--border-hairline)',
              border: '1px solid var(--border-strong)',
              borderRadius: '4px',
              overflow: 'hidden',
            }}
          >
            {(Array.isArray(steps) ? steps : []).map((step) => (
              <div key={step.num} style={{ background: 'var(--bg-paper)', padding: '1rem' }}>
                <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--accent-blue)', fontWeight: 600 }}>
                  {step.num} · {step.tag}
                </div>
                <h3 style={{ fontSize: '1.05rem', marginTop: '0.25rem', marginBottom: '0.4rem' }}>{step.title}</h3>
                <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Experiments & Labs Preview */}
      <section style={{ paddingBlock: '3rem 1.5rem' }}>
        <div className="container">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: '1rem',
              marginBottom: '1.5rem',
            }}
          >
            <div>
              <span className="eyebrow">{t('landing.previewEyebrow')}</span>
              <h2 style={{ fontSize: 'var(--text-2xl)', marginTop: '0.25rem' }}>{t('landing.previewTitle')}</h2>
            </div>
            <Link to="/labs" className="btn">
              {t('landing.previewAllLabs')}
            </Link>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
            {EXPERIMENT_LIST.map((rawExp) => {
              const exp = getExperiment(rawExp);
              return (
                <article key={exp.id} className="panel" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    <div className="panel__header">
                      <span className="eyebrow">{exp.code}</span>
                      <span className="badge badge--blue">{exp.formula}</span>
                    </div>
                    <div className="panel__body">
                      <h3 style={{ fontSize: '1.1rem', marginBottom: '0.45rem' }}>{exp.title}</h3>
                      <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>{exp.description}</p>
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '0.75rem 1rem',
                      borderTop: '1px solid var(--border-hairline)',
                      display: 'flex',
                      gap: '0.5rem',
                    }}
                  >
                    <Link to={`/labs/physics/${exp.id}?mode=guided`} className="btn btn--primary btn--sm">
                      {t('common.guidedShort')}
                    </Link>
                    <Link to={`/labs/physics/${exp.id}?mode=free`} className="btn btn--sm">
                      {t('common.freeShort')}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
