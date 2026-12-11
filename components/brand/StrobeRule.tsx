// Brand motif: one strobe exposure of a ball rolling off a table edge (real motion, evenly spaced in x, falling
// as a parabola) against a dashed "your prediction" that keeps going straight before dropping. The lab in one line.

const EDGE = 360;
const Y0 = 26;
const C = 0.00068; // px⁻¹: y grows with the square of the distance past the edge (uniform vx, uniform g)

const DOTS = Array.from({ length: 19 }, (_, i) => 40 + i * 36)
  .map((x) => ({ x, y: x <= EDGE ? Y0 : Y0 + C * (x - EDGE) ** 2 }))
  .filter((d) => d.y <= 112);

export function StrobeRule({ className = "" }: { className?: string }) {
  const last = DOTS[DOTS.length - 1];
  return (
    <svg viewBox="0 0 1000 130" className={className} aria-hidden="true" focusable="false">
      <line x1="0" y1={Y0 + 10} x2={EDGE} y2={Y0 + 10} stroke="var(--color-stage-line)" strokeWidth="2" />
      <line x1={EDGE} y1={Y0 + 10} x2={EDGE} y2="128" stroke="var(--color-stage-line)" strokeWidth="2" strokeDasharray="2 5" />
      <path
        d={`M ${EDGE} ${Y0} L 800 ${Y0} Q 860 ${Y0} 872 122`}
        fill="none"
        stroke="var(--color-you)"
        strokeWidth="2"
        strokeDasharray="8 6"
      />
      {DOTS.map((d, i) => (
        <circle key={d.x} cx={d.x} cy={d.y} r="8" fill="var(--color-flash)" opacity={0.25 + (0.75 * (i + 1)) / DOTS.length} />
      ))}
      <text x={last.x - 14} y={last.y + 24} textAnchor="end" fill="var(--color-flash)" fontSize="13" fontFamily="var(--font-mono)">
        what happened
      </text>
      <text x="704" y="52" fill="var(--color-you)" fontSize="13" fontFamily="var(--font-mono)">
        your prediction
      </text>
    </svg>
  );
}
