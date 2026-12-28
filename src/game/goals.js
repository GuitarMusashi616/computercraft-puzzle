// What the player is asked to do. A level's `goal` says it in one sentence, and its `steps` break it down:
// { text, done(world) } or { text, count(world), of }, with `target(world)` for the thing to point at.
// Steps follow the world, so they can come undone. Those marked `once` stay done.

/** Steps that several levels share. */
export const openDoor = text => ({ text, done: w => w.find("iron_door").every(d => d.open), target: w => w.find("iron_door").find(d => d.half === "top" && !d.open) });
export const openChest = { text: "Open the chest", done: w => w.find("chest").some(c => c.goal && c.opened), target: w => w.find("chest").find(c => c.goal) };
export const pressPlate = text => ({ text, done: w => w.find("pressure_plate").every(p => p.pressed), target: w => w.find("pressure_plate")[0] });

const stepsOf = level => level.steps ?? [{ text: level.goal, done: w => !!level.goalMet?.(w), target: level.target }];

/** How each step stands: { text, done }. `kept` is a Set that remembers which have been done once. */
export function progress(level, w, kept) {
  return stepsOf(level).map((s, i) => {
    const n = s.count ? Math.min(s.count(w), s.of) : 0;
    const done = kept.has(i) || (s.count ? n >= s.of : s.done(w));
    if (done && s.once) kept.add(i);
    return { text: s.count ? `${s.text}: ${n}/${s.of}` : s.text, done };
  });
}

/** The thing to point at: what the next step is about, or else what the last one is. */
export function targetOf(level, w, kept) {
  const steps = stepsOf(level), next = progress(level, w, kept).findIndex(s => !s.done);
  return steps[next]?.target?.(w) ?? steps.at(-1).target?.(w);
}
