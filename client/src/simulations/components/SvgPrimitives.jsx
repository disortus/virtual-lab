export const STAGE_COLORS = {
  ink: '#17212B',
  secondary: '#505862',
  blue: '#315BE8',
  orange: '#EF8737',
  orangeDark: '#B55610',
  paper: '#FFFFFF',
  surface: '#FAF8F3',
  border: '#D4CEC0',
};

/**
 * Blueprint-style SVG telemetry card with a dark ink header and monospace rows.
 */
export function StageTelemetryCard({
  x,
  y,
  width,
  height,
  title,
  headerHeight = 22,
  strokeWidth = 1.3,
  rowStartY = 39,
  rowGap = 19,
  rows = [],
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect width={width} height={height} rx="2" fill={STAGE_COLORS.paper} stroke={STAGE_COLORS.ink} strokeWidth={strokeWidth} />
      <rect width={width} height={headerHeight} fill={STAGE_COLORS.ink} />
      <text
        x="10"
        y={headerHeight - 7}
        fontSize={headerHeight >= 24 ? '10.5' : '10'}
        fontFamily="IBM Plex Mono"
        fill={STAGE_COLORS.paper}
        fontWeight="600"
      >
        {title}
      </text>
      {rows.map((row, idx) => (
        <text
          key={row.key || idx}
          x="10"
          y={rowStartY + idx * rowGap}
          fontSize={row.fontSize || '11'}
          fontFamily="IBM Plex Mono"
          fill={row.color || STAGE_COLORS.ink}
          fontWeight={row.weight || '400'}
        >
          {row.text}
        </text>
      ))}
    </g>
  );
}
