# Physics engine and validation

Intuition Lab diagnoses physics intuitions, so its own physics has to be right. This page describes what the
simulation computes, what it simplifies, and how it is checked. Every claim points to code or a test you can run.

## 1. What the engine does

Code: [`lib/physics/core.ts`](lib/physics/core.ts) (integrator, events) and [`lib/physics/models.ts`](lib/physics/models.ts) (one force model per scenario).

1. **Forces in.** A scenario is a list of bodies (mass, position, velocity) and a function that returns every force
   acting on them at time *t*: weight *m g*, normal force, string tension, tube wall force, hold force, thrust,
   quadratic air drag, kinetic friction, bumper contact, road drive force.
2. **Second law.** For each body, a = ΣF / m.
3. **Integration.** Classical 4th-order Runge–Kutta with a fixed 1 ms step. Frames are stored every 1/240 s, with
   position interpolated by cubic Hermite (it uses both position and velocity) and velocity and force interpolated
   linearly between frames.
4. **Events.** Moments that change the rules (string snaps, ball leaves the table, ball lands, bumpers touch or
   separate, puck stops, engine on/off) are watched by an event function *g(t)*. When *g* changes sign inside a
   step, the step is bisected to about 10⁻¹² s and the rule changes at that instant (e.g. tension → 0). Events that
   happen at the same instant (two balls landing together) fire together.
5. **One source of truth.** The bodies, strobe exposures, force arrows, velocity arrows, gauges, readouts, live graph
   and the "law card" with this run's numbers are all read from the same integrated run. The correct prediction
   option *is* the simulated run; wrong options share the run up to the decision moment, then follow the path that
   intuition predicts (labelled "your prediction", never presented as real).

## 2. Scenarios, laws and parameters

Defaults are what a student sees first; Explore lets them change the listed parameters after the reveal and re-runs the
same force model.

| Scenario | Law shown on the stage | Defaults | Explore |
|---|---|---|---|
| The string snaps | `T = m v² / r  ·  after release ΣF = 0 → v stays constant` | v = 3 m/s, r = 1 m, m = 0.1 kg | Speed 1–5 m/s |
| Off the edge | `x = vₓ t   ·   y = h − ½ g t²` | v = 2.4 m/s, h = 1 m | Speed at the edge 0.5–4 m/s; table height 0.4–1.4 m |
| Drop race | `a = W / m = (m g) / m = g` | 1 kg vs 10 kg, H = 5 m, no air | Heavy ball 2–100 kg; air resistance on/off |
| Puck on ice | `F Δt = m Δv   ·   ΣF = 0 → v constant` | v = 2 m/s, μ = 0 | Friction μ 0–0.15; speed after the hit 1–3 m/s |
| Sideways burn | `Δv = a Δt = (F / m) Δt   ·   engine off → ΣF = 0` | 600 N for 1.2 s on 500 kg | Thrust 200–1200 N; burn time 0.4–2 s |
| Truck meets car | `F(truck → car) = − F(car → truck)  at every instant` | truck 2000 kg at 3 m/s, car 1000 kg, e = 0.5 | Car mass 500–4000 kg; truck speed 1–5 m/s; restitution 0.1–0.9 |
| Out of the tube | `N = m v² / r  ·  after release ΣF = 0 → v stays constant` | v = 2.5 m/s, m = 0.02 kg | Speed 1–5 m/s |
| Supply drop | `no horizontal force → vₓ constant   ·   vertical: a = g` | plane 12 m/s, drop height 30 m, no air | Plane speed 4–20 m/s; air resistance on/off |
| Roll race | `t = √(2h / g)   ·   distance = vₓ t` | 0.5 kg vs 5 kg at 2 m/s, h = 1.2 m | Heavy ball 1–50 kg; speed 1–2.8 m/s |
| Forces on the glide | `ΣF = 0  ⇔  constant velocity` | v = 2 m/s, μ = 0 | Friction μ 0–0.15 |
| Steady thrust | `a = F / m (constant)  →  v_y = a t,  y = ½ a t²` | 500 N on 500 kg | Thrust 100–1000 N |
| Push start | `a = F_road / (m_truck + m_car)   ·   push on car = m_car a` | road push 3000 N, car 1000 kg | Car mass 250–4000 kg; road push 1000–6000 N |

## 3. Constants and simplifications

- g = 9.81 m/s². Air resistance is off unless switched on in Explore; then F = ½ ρ C<sub>d</sub> A v² opposite to the
  velocity, ρ = 1.2 kg/m³ (C<sub>d</sub> = 0.47 for the balls, 1.05 for the supply crate).
- Bodies move as point masses (no rotation). A ball rolling at constant speed on a level table needs no horizontal
  force, and its rotation does not change its centre-of-mass path once it leaves the edge.
- Strings and tubes are massless and frictionless; a snapped string pulls with zero force from that instant. Tension
  and the tube's wall force are computed as m v² / r from the current speed and radius.
- The ice-hockey stick is a constant force for 50 ms (from t = 0.10 s to 0.15 s), so the impulse is F·Δt = m Δv.
  Friction, when switched on, is μ m g with its direction fixed at the start of the glide (this avoids a sign flip
  inside the integration step as the speed reaches zero).
- **Crash:** Hunt–Crossley bumper contact, F = d (k + λ ḋ) for compression d > 0 and never pulling, with
  k = 3×10⁵ N/m and λ = 8 (1 − e) k / (5 e v_impact) (Flores et al., 2011). The force starts and ends at zero, so
  there is no jump at first touch. The relation for λ is approximate: the measured restitution is within ±0.05 of the
  setting for e = 0.2–0.8 (e = 0.2 gives about 0.16).
- **Push:** critically damped bumpers (k = 2×10⁵ N/m), road drive force on the truck from t = 0.3 s.
- The space probe is far from any planet: no gravity, no air; its mass stays 500 kg (fuel use ignored).

## 4. Validation

Run `npm test` (Vitest). 50 tests in three files; all pass as of 11 Dec 2026.

[`lib/physics/models.test.ts`](lib/physics/models.test.ts) checks each force model against closed-form answers:

| Scenario | Checked against |
|---|---|
| Projectile off a table | leaves the edge at t = d / v; lands after √(2h/g); follows y = y₀ − g x² / (2v²); mechanical energy conserved in flight; zero net force while on the table |
| Package from a plane | without air it stays exactly under the plane and lands after √(2Δh/g); with air it falls behind and lands later |
| String and tube | radius and speed constant; tension = m v² / r at every frame; leaves along the tangent at the same speed |
| Drop race | 1 kg and 10 / 100 kg land at the same instant, √(2H/g) after release; with air the denser ball leads by < 0.1 s |
| Roll race | mass changes neither landing time nor distance |
| Puck on ice | the hit's impulse F·Δt gives exactly Δv; constant speed on frictionless ice; with friction it stops after v/(μg) over v²/(2μg) |
| Space probe | a 1.2 s burn of 600 N on 500 kg adds exactly 1.44 m/s; a steady burn traces y = y₀ + ½ a τ² |
| Crash | forces equal and opposite at every instant; momentum conserved; kinetic energy not created; restitution within ±0.05 for e = 0.2, 0.5, 0.8; force zero at first touch and at separation; bumper overlap < 0.15 m |
| Push | both pushes equal; once settled they equal m_car · a with a = F_drive / (m_truck + m_car) |

[`lib/physics/physics.test.ts`](lib/physics/physics.test.ts) checks the items the student sees:

- every correct option equals the integrated run at every sampled instant;
- every option shares the real setup until the decision moment;
- every body of every option stays inside the drawn world;
- readouts, graph series, predicted series, law numbers and briefs are defined and finite for every item, including
  after every Explore control is pushed to its limit.

## 5. Known limits

- Point masses and simple contact laws: good for the ideas being tested (Newton's laws, projectile motion, circular
  motion, impulse, third law), not for engineering accuracy.
- The restitution relation for the crash is approximate (see §3).
- Between stored frames (every 1/240 s) positions, velocities and forces are interpolated, not re-integrated. The
  tests read stored frames where exactness matters (e.g. tension = m v² / r is checked at every frame).

## Sources

- Hunt, K. H. & Crossley, F. R. E. (1975). Coefficient of restitution interpreted as damping in vibroimpact. *J. Appl. Mech.* 42(2), 440–445.
- Flores, P., Machado, M., Silva, M. T. & Martins, J. M. (2011). On the continuous contact force models for soft materials in multibody dynamics. *Multibody System Dynamics* 25, 357–375.
