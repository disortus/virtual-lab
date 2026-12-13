export function StageShell({ children }) {
  return <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>{children}</div>;
}

export function SvgStageCanvas({ viewBox = '0 0 660 365', ariaLabel, title, children }) {
  return (
    <svg
      viewBox={viewBox}
      role="img"
      aria-label={ariaLabel}
      className="grid-surface"
      style={{
        width: '100%',
        height: 'auto',
        border: '1px solid var(--border-strong)',
        borderRadius: '2px',
      }}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

export function StageToolbar({ controls = null, note = null }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
      {controls ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>{controls}</div> : null}
      {note ? (
        <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
          {note}
        </span>
      ) : null}
    </div>
  );
}
