// Plays the whole game on the server: perfect run, worst run, and a class flow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GameManager } from '../src/GameManager.js';
import { getGame, DEFAULT_GAME_ID } from '../src/games/index.js';

const game = getGame(DEFAULT_GAME_ID);

function play(want) {
  const state = game.initMatch({ mode: 'solo', seed: 7 });
  const side = game.sides[0];
  while (!game.isComplete(state)) {
    game.chapterEvent(state, side);
    const prompt = game.currentPrompt(state, side);
    assert.ok(!/"(verdict|feedback|effects)"/.test(JSON.stringify(prompt)), 'prompt leaks the key');
    assert.equal(new Set(prompt.choices).size, prompt.choices.length, `duplicate choices: ${prompt.prompt}`);
    let pick = 0;
    for (let i = 0; i < prompt.choices.length; i++) {
      const probe = { ...state, sides: structuredClone(state.sides), map: structuredClone(state.map) };
      const r = game.resolve(probe, side, { kind: 'decision', choiceIndex: i });
      if (r.verdict === want) { pick = i; break; }
    }
    const res = game.resolve(state, side, { kind: 'decision', choiceIndex: pick });
    assert.ok(res.feedback, `missing feedback: ${prompt.prompt}`);
  }
  return game.report(state).perSide[side];
}

test('all right = 100% and best ending; all wrong = 0% and last ending', () => {
  const best = play('right');
  assert.equal(best.accuracy, 100);
  assert.equal(best.ending.key, 'tier0');
  const worst = play('wrong');
  // Gap games: a three-gap rail can have no gap that is fully wrong.
  if (game.adjacent) assert.ok(worst.accuracy < 30);
  else assert.equal(worst.accuracy, 0);
  assert.notEqual(worst.ending.key, 'tier0');
});

test('class flow: create, join, approve, play, report, end', () => {
  const m = new GameManager();
  const { joinCode } = m.createSession({ pin: '1234' });
  const { studentId } = m.joinStudent({ joinCode, nickname: 'Test', nation: game.sides[0] });
  m.approveStudent({ joinCode, pin: '1234', studentId });
  for (let i = 0; i < game.totalActions; i++) assert.ok(!m.submitMove({ joinCode, studentId, move: { kind: 'decision', choiceIndex: 0 } }).error);
  const { report } = m.sessionReport({ joinCode, pin: '1234' });
  assert.equal(report.students[0].status, 'completed');
  assert.ok(!m.endSession({ joinCode, pin: '1234' }).error);
});

test('duel: two students get the same questions and see each other', { skip: !game.duel }, () => {
  const m = new GameManager();
  const { joinCode } = m.createSession({ pin: '1234', requireApproval: false });
  const a = m.joinStudent({ joinCode, nickname: 'Ann', mode: 'versus', nation: game.sides[0] });
  assert.ok(!a.emits.some((e) => e.event === 'match:begin'), 'first player should wait');
  const b = m.joinStudent({ joinCode, nickname: 'Ben', mode: 'versus', nation: game.sides[1] });
  const prompts = b.emits.filter((e) => e.event === 'turn:begin').map((e) => e.payload.prompt);
  assert.equal(prompts.length, 2);
  assert.equal(prompts[0], prompts[1]);
  const r = m.submitMove({ joinCode, studentId: a.studentId, move: { kind: 'decision', choiceIndex: 0 } });
  assert.ok(r.emits.some((e) => e.event === 'duel:update' && e.payload.them.answered === 1));
});
