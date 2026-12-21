// Presentation order of the options.
//
// In the item bank the correct option is always written first (id "A"), which would give the answer away on
// screen. presentItem() returns the same item with its options shuffled and lettered by position. The ids do
// not change, so the engine, the graphs, the stored session and the evaluation are unaffected: only `letter`
// is ever shown to the student.

import type { Item } from "@/lib/types";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** FNV-1a: turns the seed text into a 32-bit number. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** Small seeded generator (mulberry32), uniform on [0, 1). */
export function seededRandom(seed: string | number): () => number {
  let a = typeof seed === "number" ? seed | 0 : hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The item as one student sees it: same seed, same order (so a refresh does not move the options). */
export function presentItem(item: Item, seed: string): Item {
  const random = seededRandom(`${seed}:${item.id}`);
  const options = [...item.options];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  // Copy property descriptors rather than values: `real` and `duration` are lazy getters.
  return Object.defineProperties({} as Item, {
    ...Object.getOwnPropertyDescriptors(item),
    options: { value: options.map((o, i) => ({ ...o, letter: LETTERS[i] })), enumerable: true },
  });
}
