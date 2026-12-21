// Brand motif: a strobe photograph of a bouncing ball (each bounce keeps 87% of its speed) against a dashed "your
// prediction" that bounces to the same height every time. Bouncing is not one of the lab's scenarios, so the motif
// gives no answer away.

const FLOOR = 112;
const TOP = 14; // height of the first drop
const VX = 150; // px per second
const G = 520; // px per second²
const E = 0.87; // share of the speed kept at each bounce
const X0 = 24;

const FALL = Math.sqrt((2 * (FLOOR - TOP)) / G);
const V0 = G * FALL; // speed at the first touch

/** Height of the ball t seconds after it is dropped, when each bounce keeps the share e of its speed. */
function yAt(t: number, e: number) {
  if (t < FALL) return TOP + 0.5 * G * t * t;
  let v = V0 * e;
  let left = t - FALL;
  while (left > (2 * v) / G) {
    left -= (2 * v) / G;
    v *= e;
    if (v < 1) return FLOOR; // the bounces add up to a finite time: after it the ball lies still
  }
  return FLOOR - (v * left - 0.5 * G * left * left);
}

const T_END = (1000 - 2 * X0) / VX;
const round = (n: number) => Math.round(n * 10) / 10;
const DOTS = Array.from({ length: Math.floor(T_END / 0.14) + 1 }, (_, i) => i * 0.14).map((t) => ({ x: round(X0 + VX * t), y: round(yAt(t, E)) }));
const GUESS = Array.from({ length: 381 }, (_, i) => (T_END * i) / 380)
  .filter((t) => t >= FALL)
  .map((t) => `${round(X0 + VX * t)} ${round(yAt(t, 1))}`)
  .join(" L ");

export function StrobeRule({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 1000 150" className={className} aria-hidden="true" focusable="false">
      <line x1="0" y1={FLOOR + 9} x2="1000" y2={FLOOR + 9} stroke="var(--color-stage-line)" strokeWidth="2" />
      <path d={`M ${GUESS}`} fill="none" stroke="var(--color-you)" strokeWidth="2" strokeDasharray="8 6" />
      {DOTS.map((d, i) => (
        <circle key={d.x} cx={d.x} cy={d.y} r="8" fill="var(--color-flash)" opacity={0.25 + (0.75 * (i + 1)) / DOTS.length} />
      ))}
      <text x="976" y="143" textAnchor="end" fill="var(--color-flash)" fontSize="13" fontFamily="var(--font-mono)">
        what happened
      </text>
      <text x="24" y="143" fill="var(--color-you)" fontSize="13" fontFamily="var(--font-mono)">
        your prediction
      </text>
    </svg>
  );
}
