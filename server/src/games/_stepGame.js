// _stepGame.js — a factory that turns linear lists of "steps" into a game
// adapter GameManager can drive. It powers SOLO choice/strategy games.
//
// THREE SHAPES it supports, from one code path:
//   • single-role solo (Hold the Line): everyone plays one commander.
//   • variant solo (President of the Republic): the student PICKS a variant
//     (Houston or Lamar). Same prompts, a DIFFERENT answer key per variant.
//   • BRANCHING variant solo (Surviving the Dust Bowl): the student picks a base
//     family (tenant / owner / town), and MID-GAME a choice can carry
//     `setVariant` to swap the running step list — the stay/go branch. The two
//     branches share an identical first half, so the cursor flows straight
//     through the swap. Grouping/roster still key on the BASE family; the chosen
//     PATH rides along on the side-state (ss.path) for the dashboard.
//
// ONE MORE FIELD (Build-a-Colony): a choice may carry `crisis` (a string, e.g.
// 'starving_time'). It is forwarded verbatim in the resolution so the CLIENT can
// play a dramatic, UNGRADED interstitial. It never touches scoring — accuracy is
// verdict-only — and never changes state; it is pure theatre owned by the client.
//
// A game is a list of PHASES. Each phase has an event card (cinematic image + a
// few sentences) and two graded STEPS. A step offers 3 choices (one right, one
// partial, one wrong — a BRANCH step may offer two rights, both correct). A
// 'map' step's right choice carries a board position; a 'decision' step is plain.
//
// ONE MORE STEP KIND (Tax Collector vs. Tea Party, spec §6): a `multiSelect` step.
// Its `choices` are TILES, each flagged `correct: true|false`, and the student may
// tap ANY subset. The submitted move is { kind:'multiSelect', choiceIndices:[…] }
// (an array of PRESENTED indices; the client auto-submits its current selection at
// timer end, so an empty array is legal and simply grades as wrong). The whole
// tap-set earns ONE verdict, graded server-side per spec §3.3:
//   C = correct tiles, D = decoy tiles tapped.
//   right   = all of C, zero D.
//   partial = ≥ half of C and zero D,  OR  all of C with exactly one D.
//   wrong   = anything else.
// The step carries a single `feedback` line (not per-choice). Right = 1, partial =
// 0.5, wrong = 0 — the same honest, verdict-only scoring as every other step kind.
//
// THE REVEAL CARD (You Be the President, spec §6): a step may carry a `reveal`
// object — the "What Really Happened" card. It belongs to the STEP, not the
// choice: the real president made one real decision, so every student sees the
// same history card whether they matched him or not. It is shipped ONLY in the
// resolution (never in currentPrompt, which would hand over the answer), and it
// is inert data — it never touches meters, verdicts, or the grade. Games without
// reveal cards simply omit the field and get `reveal: null`.
//
// THE DEBRIEF TRAIL (You Be the President, spec §5.5): every graded action also
// records the LABEL the student chose and the label of the step's right choice,
// so report() can hand the client a crisis-by-crisis table — "your call" beside
// "his call" — without the client ever having seen the answer key mid-game.
//
// THE ANSWER KEY LIVES HERE, ON THE SERVER. currentPrompt() ships labels only
// (never the `correct` flags); the client submits its picks and the server grades.
//
// Content is keyed by a VARIANT KEY (e.g. 'tenant_stay'). For non-branching games
// the variant key IS the base side. For branching games, several variant keys map
// to one base (tenant_stay + tenant_go -> tenant), the side-state starts on the
// base's default key, and `setVariant` moves it to a sibling key at the branch.

import { accuracyPercent } from '../scoring.js';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const pointsFor = (verdict) => (verdict === 'right' ? 1 : verdict === 'partial' ? 0.5 : 0);

// Grade a multiSelect tap-set (spec §3.3). `choices` are the step's tiles (each
// with a `correct` flag); `realPicks` is the set of real tile indices the student
// tapped. Returns 'right' | 'partial' | 'wrong'. Order matters: right wins first.
function gradeMultiSelect(choices, realPicks) {
  const correct = new Set(choices.flatMap((c, i) => (c.correct ? [i] : [])));
  const picks = new Set(realPicks);
  let tappedCorrect = 0;
  let tappedDecoy = 0;
  for (const i of picks) (correct.has(i) ? tappedCorrect++ : tappedDecoy++);
  const C = correct.size;
  const allCorrect = tappedCorrect === C;
  if (allCorrect && tappedDecoy === 0) return 'right';
  // ≥ half of C with no decoys, OR every correct tile with exactly one stray decoy.
  if (tappedDecoy === 0 && tappedCorrect >= C / 2) return 'partial';
  if (allCorrect && tappedDecoy === 1) return 'partial';
  return 'wrong';
}

export function createStepGame({
  id,
  title,
  sides,                  // BASE sides — the pick + class grouping (e.g. ['tenant','owner','town'])
  variants,               // ALL content keys (e.g. ['tenant_stay','tenant_go',...]); defaults to `sides`
  startKeyFor,            // (base) => starting variant key; defaults to identity (base === key)
  baseOf,                 // (variantKey) => base side; defaults to identity
  pathOf,                 // (variantKey) => path label ('stay'|'go'|null); defaults to null
  modes = ['solo'],
  soloRival = false,      // false = no AI opponent in solo (single-role / variant games)
  // SOLO-ONLY (North to Freedom, spec §6): declares that versus is not merely
  // absent from `modes` but deliberately disabled for this game — there are no
  // sides to set against each other. GameManager refuses to build a versus
  // match for it, and the roster carries the flag so the Command Center can
  // hide every pairing control. Games that simply never shipped versus can
  // leave it false; the mode check still forces solo.
  soloOnly = false,
  startMeters,            // () => ({ meterKey: number })
  phasesFor,              // (variantKey) => [{ title, date, image, event, eventEffects?, steps: [step, step] }]
  meta,                   // { meters, positions?, markers? } — display info shipped to clients
  scoreMeters,            // (meters) => number
  endingFor,              // (score, accuracy, meters, variantKey) => { key, title, text }
  debriefFor,             // (variantKey) => string  (per-path debrief)
  // TEACHER-ONLY payload (North to Freedom, spec §11.4): classroom framing and
  // debrief prompts. Kept OFF `meta` on purpose — meta ships to students at
  // match:begin, and a debrief prompt can sit very close to an answer. Only
  // GameManager.roster(), which is teacher-authenticated, exposes it.
  teacherNotes = null,
}) {
  // Defaults make branching optional: a plain game keys content by its base side.
  const VARIANTS = variants && variants.length ? variants : [...sides];
  const startKey = startKeyFor || ((base) => base);
  const keyBase = baseOf || ((key) => key);
  const keyPath = pathOf || (() => null);

  // Per-variant content. Prompts are shared where variants overlap; only the
  // answer key (verdicts/effects/feedback) differs — structure must match across
  // all variants so the cursor, shuffles, and totals line up.
  const PHASES_BY_KEY = Object.fromEntries(VARIANTS.map((k) => [k, phasesFor(k)]));
  const STEPS_BY_KEY = Object.fromEntries(
    VARIANTS.map((k) => [k, PHASES_BY_KEY[k].flatMap((p) => p.steps)])
  );
  const FIRST = VARIANTS[0];
  const TOTAL = STEPS_BY_KEY[FIRST].length;
  const CHAPTER_COUNT = PHASES_BY_KEY[FIRST].length;
  const POSITION_KEYS = Object.keys(meta.positions || {});

  // VARIABLE-LENGTH CHAPTERS (Ratify It!, spec §3): chapters used to be exactly
  // two steps each (cursor/2 everywhere). Now the phase list is the single
  // source of truth — a chapter owns however many steps it declares (Ratify It!
  // runs 3/2/2/1). STEP_TO_CHAPTER maps each cursor position to its chapter;
  // everything downstream (chapterOf, chapterDone, prompts, GameManager's
  // chapter math) derives from it, so 2-step games behave exactly as before.
  const STEP_TO_CHAPTER = PHASES_BY_KEY[FIRST].flatMap((p, ci) => p.steps.map(() => ci));
  const CHAPTER_STEPS = PHASES_BY_KEY[FIRST].map((p) => p.steps.length);
  const CHAPTER_START = CHAPTER_STEPS.map((_, ci) =>
    CHAPTER_STEPS.slice(0, ci).reduce((a, b) => a + b, 0));

  // Every variant must mirror the first's shape — same chapter count, same
  // steps per chapter, same choices per step — or cursors, shuffles, and the
  // chapter map above would silently drift apart between sides. Fail loudly at
  // startup instead.
  for (const k of VARIANTS) {
    const phases = PHASES_BY_KEY[k];
    if (phases.length !== CHAPTER_COUNT) throw new Error(`stepGame ${id}: variant ${k} has ${phases.length} chapters; expected ${CHAPTER_COUNT}`);
    phases.forEach((p, ci) => {
      if (p.steps.length !== CHAPTER_STEPS[ci]) throw new Error(`stepGame ${id}: variant ${k} chapter ${ci} has ${p.steps.length} steps; expected ${CHAPTER_STEPS[ci]}`);
    });
    STEPS_BY_KEY[k].forEach((s, si) => {
      const want = STEPS_BY_KEY[FIRST][si].choices.length;
      if (s.choices.length !== want) throw new Error(`stepGame ${id}: variant ${k} step ${si} has ${s.choices.length} choices; expected ${want}`);
    });
  }

  const stepsOfKey = (key) => STEPS_BY_KEY[key];
  const phasesOfKey = (key) => PHASES_BY_KEY[key];
  // cursor === TOTAL maps past the last chapter (>= CHAPTER_COUNT), preserving
  // the old floor(TOTAL/2) === CHAPTER_COUNT "side finished" behavior.
  const chapterOf = (cursor) => (cursor >= TOTAL ? CHAPTER_COUNT : STEP_TO_CHAPTER[cursor]);
  // True right after the cursor crosses a chapter boundary (cursor is the
  // ALREADY-ADVANCED position). Replaces the old `cursor % 2 === 0`.
  const chapterDoneAt = (cursor) =>
    cursor >= TOTAL || STEP_TO_CHAPTER[cursor] !== STEP_TO_CHAPTER[cursor - 1];

  const chapterMeta = (key, idx) => {
    const p = phasesOfKey(key)[idx];
    return { index: idx, count: CHAPTER_COUNT, title: p.title, date: p.date, image: p.image };
  };

  function makeSideState(base, isAI = false) {
    const key = startKey(base);
    const steps = stepsOfKey(key);
    return {
      key,                       // current variant key (moves at the branch)
      base,                      // stable base side — grouping/roster key
      // 'stay' | 'go' | null — shown on the dashboard. Starts null even though
      // `key` already defaults to a running list (e.g. tenant_stay), because the
      // PLAYER hasn't chosen anything yet; it only becomes non-null the moment a
      // choice actually carries setVariant (the branch).
      path: null,
      isAI,
      cursor: 0,                 // 0..TOTAL-1
      meters: { ...startMeters() },
      actions: [],               // [{ stepIndex, kind, verdict, points }]
      eventApplied: -1,          // last phase whose eventEffects were applied
      // Per-match shuffle of each step's choices, so "the first answer" is never a
      // tell. Every step across every variant has the same choice count (3), so a
      // shuffle built from the start key stays valid after a branch swap.
      shuffles: steps.map((step) => (step.fixed ? [...step.choices.keys()] : shuffle([...step.choices.keys()]))),
    };
  }

  function applyEffects(ss, effects = {}) {
    for (const [k, v] of Object.entries(effects)) {
      ss.meters[k] = clamp((ss.meters[k] ?? 0) + v, 0, 100);
    }
  }

  const emptyBoard = () =>
    ({ positions: Object.fromEntries(POSITION_KEYS.map((k) => [k, { markers: [] }])) });

  return {
    id,
    title,
    modes,
    sides,
    soloRival,
    soloOnly: !!soloOnly,
    teacherNotes,
    totalActions: TOTAL,
    chapterCount: CHAPTER_COUNT,
    // Cursor → chapter map for GameManager's chapter bookkeeping, now that
    // chapters vary in length (floor(cursor/2) is no longer safe to assume).
    chapterOf,
    meta,

    // Solo: create only the chosen base side. Versus (unused by these games):
    // create every base side. One human side, no AI rival unless soloRival.
    initMatch({ mode = 'solo', soloSide } = {}) {
      const chosen = mode === 'versus'
        ? [...sides]
        : [sides.includes(soloSide) ? soloSide : sides[0]];
      return {
        mode: mode === 'versus' ? 'versus' : 'solo',
        map: emptyBoard(),
        sides: Object.fromEntries(chosen.map((s) => [s, makeSideState(s)])),
        whoseTurn: chosen[0],
        chapterIndex: 0,
        status: 'active',
        winner: null,
      };
    },

    // The phase event card, applying its one-time meter toll. Null if already shown.
    chapterEvent(state, side) {
      const ss = state.sides[side];
      const idx = chapterOf(ss.cursor);
      if (idx >= CHAPTER_COUNT || ss.eventApplied >= idx) return null;
      const p = phasesOfKey(ss.key)[idx];
      ss.eventApplied = idx;
      if (p.eventEffects) applyEffects(ss, p.eventEffects);
      return {
        chapter: chapterMeta(ss.key, idx),
        text: p.event,
        eventEffects: p.eventEffects || null,
        meters: { ...ss.meters },
      };
    },

    // Non-mutating version, for re-pushing state after a reconnect.
    eventSnapshot(state, side) {
      const ss = state.sides[side];
      const idx = Math.min(chapterOf(ss.cursor), CHAPTER_COUNT - 1);
      const p = phasesOfKey(ss.key)[idx];
      return {
        chapter: chapterMeta(ss.key, idx),
        text: p.event,
        eventEffects: p.eventEffects || null,
        meters: { ...ss.meters },
      };
    },

    // What the player sees now. NO verdicts/effects/feedback leak out.
    currentPrompt(state, side) {
      const ss = state.sides[side];
      if (ss.cursor >= TOTAL) return null;
      const idx = chapterOf(ss.cursor);
      const step = stepsOfKey(ss.key)[ss.cursor];
      const order = ss.shuffles[ss.cursor];
      const base = {
        stepIndex: ss.cursor,
        kind: step.kind,
        chapter: chapterMeta(ss.key, idx),
        // Position inside the chapter, for "worry 2 of 3" banners now that
        // chapters vary in length.
        stepInChapter: ss.cursor - CHAPTER_START[idx],
        chapterSteps: CHAPTER_STEPS[idx],
        meters: { ...ss.meters },
        prompt: step.prompt,
        // Who voices the prompt (Ratify It!'s crowd cards: "A merchant", "Patrick
        // Henry"). Display-only; null for games without named speakers.
        speaker: step.speaker || null,
        stimulus: step.stimulus || null,
        rail: step.rail || null,
        locked: step.locked ? order.map((i) => step.locked.includes(i)) : null,
        tag: step.tag || null,
        hint: step.hint || null,
        // DISPLAY-ONLY step tone (North to Freedom, spec §5): lets the client
        // style one card differently — that game reserves crimson for the
        // Fugitive Slave Act card and nothing else. It carries no answer
        // information (it belongs to the STEP, not to any choice) and never
        // touches verdicts, meters, or the grade. null for ordinary steps.
        tone: step.tone || null,
        // Per-step client-side timer (spec §3.2). Timers are pure adrenaline —
        // a late/empty submit still grades normally, so this never touches scoring.
        seconds: step.seconds || null,
      };
      if (step.kind === 'map') {
        return {
          ...base,
          choices: order.map((i) => ({
            label: step.choices[i].label,
            position: step.choices[i].position || null,
            marker: step.choices[i].marker || null,
          })),
        };
      }
      // multiSelect ships the tiles (label + optional icon) in shuffled order and
      // NOTHING about which are correct. `pick: 'many'` tells the client to render a
      // tap-many grid.
      if (step.kind === 'multiSelect') {
        return {
          ...base,
          pick: 'many',
          choices: order.map((i) => ({
            label: step.choices[i].label,
            icon: step.choices[i].icon || null,
          })),
        };
      }
      return { ...base, choices: order.map((i) => step.choices[i].label) };
    },

    // Apply a submitted move. move = { kind, choiceIndex } (choiceIndex is the
    // presented, shuffled index — mapped back to the real choice here).
    resolve(state, side, move) {
      const ss = state.sides[side];
      if (ss.cursor >= TOTAL) return { error: 'side_done' };
      const step = stepsOfKey(ss.key)[ss.cursor];
      if (!move || move.kind !== step.kind) return { error: 'wrong_step_kind' };
      const order = ss.shuffles[ss.cursor];

      // multiSelect: the whole tap-set earns ONE verdict (spec §3.3). Map the
      // presented picks back to real tiles (dedup + drop anything out of range),
      // grade, and reveal every tile's correctness IN PRESENTED ORDER so the client
      // can flash ✔/✗ in place. No effects, no branch, no board — verdict only.
      if (step.kind === 'multiSelect') {
        const presented = Array.isArray(move.choiceIndices) ? move.choiceIndices : [];
        const realPicks = [...new Set(
          presented
            .filter((i) => Number.isInteger(i) && i >= 0 && i < order.length)
            .map((i) => order[i])
        )];
        const verdict = gradeMultiSelect(step.choices, realPicks);
        const picked = new Set(realPicks);
        const tiles = order.map((realI) => ({
          label: step.choices[realI].label,
          correct: !!step.choices[realI].correct,
          picked: picked.has(realI),
        }));
        // A tap-SET has no single chosen label, so the debrief trail records the
        // verdict only for this step kind (label/rightLabel stay null).
        ss.actions.push({ stepIndex: ss.cursor, chapter: chapterOf(ss.cursor), kind: step.kind, verdict, points: pointsFor(verdict), label: null, rightLabel: null });
        ss.cursor += 1;
        return {
          side,
          kind: step.kind,
          verdict,
          feedback: step.feedback,
          reveal: step.reveal || null,
          effects: {},
          placed: null,
          branchTo: null,
          crisis: null,
          tiles,               // per-tile { label, correct, picked }, presented order
          stepIndex: ss.cursor - 1,
          meters: { ...ss.meters },
          chapterDone: chapterDoneAt(ss.cursor),
          sideDone: ss.cursor >= TOTAL,
        };
      }

      // TIMED-OUT single-choice (choiceIndex null / -1): nothing was tapped, so
      // nothing earns credit — same honest-scoring rule as multiSelect's empty
      // tap-set. Verdict 'wrong', zero points, no effects, no branch; the
      // feedback still teaches by naming the real answer. (Timers are pure
      // client theatre — but an unanswered action is an unanswered action.)
      //
      // GATED ON `step.seconds`. Only a TIMED step can legitimately produce an
      // empty submit. In an untimed game (North to Freedom runs with no timers
      // at all, spec §10) a null/negative index can only be a client bug, and
      // letting it through here graded the step 'wrong' with the nonsense
      // feedback "Time ran out before you answered" AND silently dropped the
      // step's `crisis`, skipping an interlude the student was owed. Untimed
      // games now reject it instead.
      if (!step.seconds && (move.choiceIndex == null || move.choiceIndex < 0)) {
        return { error: 'bad_choice' };
      }
      if (move.choiceIndex == null || move.choiceIndex < 0) {
        const right = step.choices.find((c) => c.verdict === 'right');
        ss.actions.push({ stepIndex: ss.cursor, chapter: chapterOf(ss.cursor), kind: step.kind, verdict: 'wrong', points: 0, label: null, rightLabel: right?.label ?? null });
        ss.cursor += 1;
        return {
          side,
          kind: step.kind,
          verdict: 'wrong',
          feedback: `Time ran out before you answered. The real answer: “${right.label}”. ${step.explain || ''}`,
          // History still gets told, even when the clock beat the student.
          reveal: step.reveal || null,
          effects: {},
          placed: null,
          branchTo: null,
          crisis: null,
          stepIndex: ss.cursor - 1,
          meters: { ...ss.meters },
          chapterDone: chapterDoneAt(ss.cursor),
          sideDone: ss.cursor >= TOTAL,
        };
      }

      const realIndex = order[move.choiceIndex];
      const choice = step.choices[realIndex];
      if (!choice) return { error: 'bad_choice' };

      if (step.locked?.includes(realIndex)) return { error: 'bad_choice' };

      // A choice made without first checking the facts can bring a surprise.
      const surprised = !!(choice.surprise && ss.actions.find((a) => a.stepIndex === ss.cursor - step.check)?.verdict !== 'right');
      const effects = surprised ? choice.surpriseEffects : choice.effects || {};
      let placed = null;
      if (step.kind === 'map' && choice.position) {
        const marker = choice.marker || 'defenders';
        state.map.positions[choice.position]?.markers.push({ side, marker });
        placed = { position: choice.position, marker };
      }
      applyEffects(ss, effects);

      // THE BRANCH (2-line extension, spec §6): a choice can swap the running step
      // list. Both branch lists share an identical first half, so the cursor —
      // already advanced to the split point — flows straight into the new half.
      if (choice.setVariant && STEPS_BY_KEY[choice.setVariant]) {
        ss.key = choice.setVariant;
        ss.path = keyPath(ss.key);
      }

      const rightChoice = step.choices.find((c) => c.verdict === 'right');
      ss.actions.push({
        stepIndex: ss.cursor,
        chapter: chapterOf(ss.cursor),
        kind: step.kind,
        verdict: step.ungraded ? 'choice' : choice.verdict,
        points: step.ungraded ? 0 : pointsFor(choice.verdict),
        ungraded: !!step.ungraded,
        group: step.group || null,
        // For the end-of-game debrief table (spec §5.5): what you chose beside
        // what he chose. Never shipped mid-game — only report() reads these.
        label: choice.label,
        rightLabel: rightChoice?.label ?? null,
      });
      ss.cursor += 1;

      return {
        side,
        kind: step.kind,
        verdict: step.ungraded ? 'choice' : choice.verdict,
        feedback: surprised ? choice.surprise : choice.feedback,
        // The "What Really Happened" card — same history for every choice.
        reveal: step.reveal || null,
        effects,
        placed,
        branchTo: choice.setVariant ? ss.path : null,
        // Ungraded client-only drama (spec §3.2). null unless the choice flags it.
        crisis: choice.crisis || null,
        answer: step.showAnswer ? rightChoice?.label ?? null : null,
        stepIndex: ss.cursor - 1,
        meters: { ...ss.meters },
        chapterDone: chapterDoneAt(ss.cursor),
        sideDone: ss.cursor >= TOTAL,
      };
    },

    // The historically right move for `side` right now (used by content/balance
    // tests and the disconnect backfill; not an in-game opponent in solo). At a
    // branch step with two rights, this picks the first — a stable default path.
    aiMove(state, side) {
      const ss = state.sides[side];
      const step = stepsOfKey(ss.key)[ss.cursor];
      const order = ss.shuffles[ss.cursor];
      // multiSelect's "right" move taps exactly every correct tile (presented indices).
      if (step.kind === 'multiSelect') {
        const choiceIndices = order.flatMap((realI, presentedI) =>
          step.choices[realI].correct ? [presentedI] : []);
        return { kind: step.kind, choiceIndices };
      }
      const rightIdx = Math.max(0, step.choices.findIndex((c) => c.verdict === 'right'));
      const shuffledIdx = order.indexOf(rightIdx);
      return { kind: step.kind, choiceIndex: shuffledIdx };
    },

    isComplete(state) {
      return Object.values(state.sides).every((ss) => ss.cursor >= TOTAL);
    },

    // Final report — one entry per side present in the match. No winner/rival in
    // solo: the value is the score + accuracy + the path's debrief. The perSide
    // key is the BASE side (grouping); `path` and `variantKey` ride along.
    report(state) {
      const perSide = {};
      for (const side of Object.keys(state.sides)) {
        const ss = state.sides[side];
        const score = Math.round(scoreMeters(ss.meters));
        const graded = stepsOfKey(ss.key).filter((s) => !s.ungraded).length;
        const accuracy = accuracyPercent(ss.actions.filter((a) => !a.ungraded), graded);
        // The crisis-by-crisis debrief table (spec §5.5). Built here, at the
        // END, so the answer key never reaches the client while it could still
        // be used to play. One row per graded action, in chronological order.
        const phases = phasesOfKey(ss.key);
        const step0 = (i) => stepsOfKey(ss.key)[i];
        const trail = ss.actions.map((a) => {
          const p = phases[a.chapter];
          return {
            stepIndex: a.stepIndex,
            chapter: a.chapter,
            title: p?.title ?? '',
            date: p?.date ?? '',
            verdict: a.verdict,
            points: a.points,
            yourCall: a.label ?? null,
            realCall: a.rightLabel ?? null,
            question: step0(a.stepIndex)?.prompt ?? null,
            explain: step0(a.stepIndex)?.explain ?? null,
          };
        });
        perSide[side] = {
          trail,
          isAI: !!ss.isAI,
          base: ss.base,
          path: ss.path,
          variantKey: ss.key,
          score,
          meters: { ...ss.meters },
          accuracy,
          // The variant key rides along so games with side-specific ending TEXT
          // (Ratify It!: same three tier titles, different story per side) can
          // pick it — existing adapters simply ignore the extra argument.
          ending: endingFor(score, accuracy, ss.meters, ss.key),
          debrief: debriefFor(ss.key),
        };
      }
      return { winner: null, owners: null, perSide };
    },
  };
}
