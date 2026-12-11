import type { Code, Marginals, Misconception } from "@/lib/types";

// Codes and names follow Hestenes, Wells & Swackhamer (1992), "Force Concept Inventory",
// The Physics Teacher 30, 141-158, Table II ("A Taxonomy of Misconceptions Probed by the Inventory").
// "CI" groups CI2 (force compromise) and CI3 (last force to act determines motion).
// Priors are ASSUMED, literature-informed starting points — not measured prevalence.

export const MISCONCEPTIONS: Record<Code, Misconception> = {
  I3: {
    code: "I3",
    name: "Motion runs out",
    studentPhrase: "Moving things use up their force and slow down on their own.",
    newtonian:
      "Nothing is used up. Without friction or another force, a moving object keeps the same speed and direction (Newton's first law).",
    fciRef: "I3 · impetus dissipation",
    prior: 0.5,
  },
  I5: {
    code: "I5",
    name: "Curves keep curving",
    studentPhrase: "Something that was going in a circle keeps curving after it is let go.",
    newtonian:
      "Circular motion needs a force pulling toward the centre. Remove it and the object moves in a straight line along the direction it was going.",
    fciRef: "I5 · circular impetus",
    prior: 0.3,
  },
  CF: {
    code: "CF",
    name: "Pushed outward",
    studentPhrase: "Spinning things get flung outward by a centrifugal force.",
    newtonian:
      "There is no outward force on the object. When the string breaks it simply continues along the tangent — it only looks 'outward' compared with the circle.",
    fciRef: "CF · centrifugal force",
    prior: 0.45,
  },
  G3: {
    code: "G3",
    name: "Heavier falls faster",
    studentPhrase: "A heavier object falls faster than a lighter one.",
    newtonian:
      "Without air resistance every object falls with the same acceleration, about 9.8 m/s², whatever its mass.",
    fciRef: "G3 · heavier objects fall faster",
    prior: 0.35,
  },
  G5: {
    code: "G5",
    name: "Gravity waits its turn",
    studentPhrase: "Gravity only pulls once the forward motion has worn off.",
    newtonian:
      "Gravity acts from the very first instant. Horizontal and vertical motion happen at the same time, so the path is a curve.",
    fciRef: "G5 · gravity acts after impetus wears down",
    prior: 0.3,
  },
  AF2: {
    code: "AF2",
    name: "Motion needs a push",
    studentPhrase: "If something is moving, a force must be pushing it that way.",
    newtonian:
      "A force changes motion; it is not needed to keep motion going. An object can move with no force in its direction of travel.",
    fciRef: "AF2 · motion implies active force",
    prior: 0.5,
  },
  CI: {
    code: "CI",
    name: "Last push wins",
    studentPhrase: "An object goes the way the latest push points (or splits the difference).",
    newtonian:
      "Forces change velocity gradually. The new motion combines what the object was already doing with the change the force adds — usually a curve.",
    fciRef: "CI2/CI3 · force compromise / last force determines motion",
    prior: 0.4,
  },
  AR1: {
    code: "AR1",
    name: "Bigger pushes harder",
    studentPhrase: "In a collision or push, the heavier object exerts the bigger force.",
    newtonian:
      "Forces come in equal and opposite pairs (Newton's third law). The truck and the car push on each other equally hard; the car just reacts more because it has less mass.",
    fciRef: "AR1 · greater mass implies greater force",
    prior: 0.55,
  },
};

export const MISCONCEPTION_LIST = Object.values(MISCONCEPTIONS);

export function priorMarginals(): Marginals {
  const m = {} as Marginals;
  for (const mc of MISCONCEPTION_LIST) m[mc.code] = mc.prior;
  return m;
}
