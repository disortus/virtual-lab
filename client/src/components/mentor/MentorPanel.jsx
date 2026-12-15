import { useEffect, useId, useRef, useState } from 'react';
import { SparkIcon } from '../ui/Icons.jsx';
import { useI18n } from '../../i18n/index.js';

export function MentorPanel({
  experimentTitle,
  mode,
  aiMode,
  aiProvider,
  messages,
  loading,
  error,
  contextSummary,
  onSendMessage,
  onQuickAction,
  onClearError,
}) {
  const [input, setInput] = useState('');
  const [showContext, setShowContext] = useState(false);
  const inputId = useId();
  const listRef = useRef(null);
  const { t } = useI18n();

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    onSendMessage(trimmed);
    setInput('');
  };

  const isLive = aiMode === 'live' || aiMode === 'live-guard';

  const badgeLabel = isLive
    ? aiProvider === 'openrouter'
      ? t('mentor.badges.openrouter')
      : aiProvider === 'gemini'
        ? t('mentor.badges.gemini')
        : t('mentor.badges.liveGeneric')
    : aiMode === 'demo-fallback'
      ? t('mentor.badges.demoFallback')
      : aiMode === 'offline-demo'
        ? t('mentor.badges.offlineDemo')
        : t('mentor.badges.demoMode');

  const statusText = isLive
    ? aiProvider === 'openrouter'
      ? t('mentor.statusOpenRouter')
      : aiProvider === 'gemini'
        ? t('mentor.statusGemini')
        : t('mentor.statusLiveGeneric')
    : aiMode === 'demo-fallback'
      ? t('mentor.statusFallback')
      : t('mentor.statusDemo');

  return (
    <aside className="panel mentor-panel" aria-label={t('mentor.ariaLabel')}>
      <div className="panel__header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <SparkIcon />
          <h2 className="panel__title">{t('mentor.title')}</h2>
        </div>
        <span className={`badge ${isLive ? 'badge--live' : 'badge--demo'}`}>{badgeLabel}</span>
      </div>

      <div
        style={{
          padding: '0.55rem 0.9rem',
          borderBottom: '1px solid var(--border-hairline)',
          background: 'var(--bg-paper)',
          fontSize: '0.78rem',
          color: 'var(--ink-secondary)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.35rem',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
          <span>{statusText}</span>
          <button
            type="button"
            className="btn btn--sm"
            aria-expanded={showContext}
            onClick={() => setShowContext((v) => !v)}
          >
            {showContext ? t('mentor.hideContext') : t('mentor.showContext')}
          </button>
        </div>

        {showContext ? (
          <pre
            className="mono"
            style={{
              margin: 0,
              padding: '0.5rem',
              background: 'var(--bg-instrument)',
              border: '1px solid var(--border-hairline)',
              borderRadius: '2px',
              fontSize: '0.72rem',
              overflowX: 'auto',
            }}
          >
            {JSON.stringify(contextSummary, null, 2)}
          </pre>
        ) : null}
      </div>

      <div className="mentor-messages" ref={listRef} aria-live="polite">
        {messages.length === 0 ? (
          <div className="mentor-msg mentor-msg--mentor">
            <div className="mentor-msg__meta">
              <span>{t('mentor.roleMentor')}</span>
              <span>{mode === 'guided' ? t('mentor.modeGuided') : t('mentor.modeFree')}</span>
            </div>
            {t('mentor.welcome', { title: experimentTitle })}
          </div>
        ) : null}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`mentor-msg ${
              msg.role === 'user'
                ? 'mentor-msg--student'
                : msg.role === 'system'
                  ? 'mentor-msg--system'
                  : 'mentor-msg--mentor'
            }`}
          >
            <div className="mentor-msg__meta">
              <span>
                {msg.role === 'user'
                  ? t('mentor.roleStudent')
                  : msg.role === 'system'
                    ? t('mentor.roleSystem')
                    : t('mentor.roleMentor')}
              </span>
              {msg.aiMode ? <span>{msg.aiMode.toUpperCase()}</span> : null}
            </div>
            <div>{msg.text}</div>
          </div>
        ))}

        {loading ? (
          <div className="mentor-msg mentor-msg--mentor" style={{ color: 'var(--ink-secondary)' }}>
            {t('mentor.analyzing')}
          </div>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="alert alert--danger" style={{ margin: '0.5rem 0.9rem 0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center' }}>
            <span>{error}</span>
            {onClearError ? (
              <button type="button" className="btn btn--sm" onClick={onClearError}>
                {t('common.ok')}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div
        style={{
          padding: '0.6rem 0.9rem',
          borderTop: '1px solid var(--border-hairline)',
          background: 'var(--bg-instrument)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.35rem',
        }}
      >
        <button
          type="button"
          className="btn btn--sm btn--primary"
          disabled={loading}
          onClick={() => onQuickAction('explain_current_state')}
        >
          {t('mentor.quickExplain')}
        </button>
        <button
          type="button"
          className="btn btn--sm"
          disabled={loading}
          onClick={() => onQuickAction('what_next')}
        >
          {t('mentor.quickWhatNext')}
        </button>
        <button
          type="button"
          className="btn btn--sm"
          disabled={loading}
          onClick={() => onQuickAction('explain_graph')}
        >
          {t('mentor.quickGraph')}
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        style={{
          padding: '0.75rem 0.9rem',
          borderTop: '1px solid var(--border-hairline)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.45rem',
        }}
      >
        <label htmlFor={inputId} className="visually-hidden">
          {t('mentor.inputAria')}
        </label>
        <textarea
          id={inputId}
          rows={2}
          maxLength={1000}
          className="lab-textarea"
          placeholder={t('mentor.inputPlaceholder')}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(e);
            }
          }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-secondary)' }}>
            {input.length}/1000
          </span>
          <button type="submit" className="btn btn--primary btn--sm" disabled={loading || !input.trim()}>
            {t('mentor.sendBtn')}
          </button>
        </div>
      </form>
    </aside>
  );
}
