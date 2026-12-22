// Builds a game from plain data. A step is [prompt, choices, extra]; a choice is
// [label, verdict, effects, feedback]. The answer key stays on the server.
import { createStepGame } from './_stepGame.js';

export const step = (prompt, choices, extra = {}) => ({
  kind: 'decision', prompt, ...extra,
  choices: choices.map(([label, verdict, effects, feedback, more]) => ({ label, verdict, effects: effects || {}, feedback, ...more })),
});

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const mix = (list, rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

// def.phases is a fixed list. def.draw(rng, options) builds a fresh list per
// match instead (question banks, teacher-picked packs).
// Lets a student open folders in any order: move the chosen part to the front of
// the parts not yet started, then rebuild that match's step list.
function pickChapter(state, side, id, build) {
  const ss = state.sides[side];
  let at = 0;
  let start = 0;
  while (at < state.phases.length && start + state.phases[at].steps.length <= ss.cursor) start += state.phases[at++].steps.length;
  const from = state.phases.findIndex((p, i) => i >= at && p.id === id);
  if (start !== ss.cursor || from < 0) return false;
  const phases = [...state.phases];
  [phases[at], phases[from]] = [phases[from], phases[at]];
  state.phases = phases;
  state.game = build(phases);
  ss.eventApplied = at - 1;
  return true;
}

export function makeGame(def) {
  const tierBy = def.tierBy || 'meters';
  const build = (phases) => createStepGame({
    id: def.id,
    title: def.title,
    sides: def.sides || ['class'],
    soloOnly: true,
    startMeters: () => ({ ...(def.meters || {}) }),
    phasesFor: () => phases,
    meta: {
      briefing: def.briefing,
      chapters: phases.map((p) => ({ title: p.title, date: p.date, steps: p.steps.length })),
    },
    teacherNotes: def.teacherNotes || null,
    scoreMeters: def.score || ((m) => Object.values(m).reduce((a, b) => a + b, 0)),
    endingFor: (score, accuracy) => {
      const value = tierBy === 'accuracy' ? accuracy : score;
      const i = def.tiers.findIndex(([min]) => value >= min);
      const [, title, text] = def.tiers[i < 0 ? def.tiers.length - 1 : i];
      return { key: `tier${i < 0 ? def.tiers.length - 1 : i}`, title, text };
    },
    debriefFor: () => ({ points: def.points }),
  });

  const parts = def.desk ? def.draw(seeded(1), {}).map((p) => p.id) : null;
  const flags = { parts, duel: !!def.duel, sharedDraw: !!def.sharedDraw, breakdown: def.breakdown || null, caucus: def.caucus || null, adjacent: !!def.adjacent };
  if (!def.draw) return { ...build(def.phases), ...flags };

  const sample = build(def.draw(seeded(1), {}));
  const call = (name) => (state, ...rest) => state.game[name](state, ...rest);
  return {
    ...sample,
    ...flags,
    initMatch(args = {}) {
      const rng = args.seed == null ? Math.random : seeded(args.seed);
      const phases = def.draw(rng, args.options || {});
      const game = build(phases);
      const state = game.initMatch(args);
      state.game = game;
      state.phases = phases;
      return state;
    },
    chapterEvent(state, side) {
      const event = state.game.chapterEvent(state, side);
      if (event && def.desk) {
        const done = state.sides[side].cursor;
        let end = 0;
        event.folders = state.phases.map((p) => ({ id: p.id, title: p.title, done: (end += p.steps.length) <= done }));
      }
      return event;
    },
    pickChapter: (state, side, id) => pickChapter(state, side, id, build),
    eventSnapshot: call('eventSnapshot'),
    currentPrompt: call('currentPrompt'),
    resolve(state, side, ...rest) {
      const ss = state.sides[side];
      const cursor = ss.cursor;
      const before = ss.actions.length;
      const result = state.game.resolve(state, side, ...rest);
      if (def.desk && ss.actions.length > before) {
        let end = 0;
        ss.actions[ss.actions.length - 1].part = state.phases.find((p) => (end += p.steps.length) > cursor)?.id;
      }
      return result;
    },
    aiMove: call('aiMove'),
    isComplete: call('isComplete'),
    report: call('report'),
  };
}
