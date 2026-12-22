// One decision at a time: scene card, three choices, feedback, next.
import { useEffect, useRef, useState } from 'react';
import { emitAck, errorText } from '../../services/socket.js';
import { Art } from '../../services/assets.jsx';
import VocabText from './VocabText.jsx';
import Meters from './Meters.jsx';
import Visual from '../../game/Visual.jsx';
import { GAME } from '../../game/info.js';

export default function MatchView({ state, dispatch }) {
  const { match } = state;
  const { eventCard, turn, feedback } = match;
  const chapters = match.begin?.meta?.chapters || [];
  // While feedback is up, the server has already pushed the next chapter, so
  // read the chapter from the resolved step, not from the newest card.
  let chapter = eventCard?.chapter || turn?.chapter;
  if (feedback && chapters.length) {
    let start = 0;
    const i = chapters.findIndex((c) => (start += c.steps) > feedback.stepIndex);
    if (i >= 0) chapter = { index: i, count: chapters.length, ...chapters[i] };
  }

  return (
    <div className="match">
      <header className="match-header">
        {chapter && <div className="chapter-chip">{GAME.chapterWord} {chapter.index + 1} of {chapter.count} · {chapter.date}</div>}
      </header>
      <div className="match-topbar">
        <Visual meters={match.meters} stepIndex={feedback?.stepIndex ?? turn?.stepIndex ?? 0} chapters={chapters} side={match.begin?.side} last={feedback} duel={match.duel} turn={turn} />
        <Meters meters={match.meters} />
      </div>
      <div className="match-body single">
        <section className="action-panel" aria-live="polite">
          {feedback ? (
            <Feedback key={feedback.stepIndex} feedback={feedback} matchEnded={!!state.matchEnd} onContinue={() => dispatch({ type: 'dismiss-feedback' })} />
          ) : eventCard && eventCard.folders && !eventCard.picked ? (
            <Desk folders={eventCard.folders} />
          ) : eventCard ? (
            <div className="event-card">
              <div className="event-kicker">{GAME.chapterWord} {eventCard.chapter.index + 1} of {eventCard.chapter.count} · {eventCard.chapter.date}</div>
              <h2>{eventCard.chapter.title}</h2>
              <Art name={eventCard.chapter.image} className="event-art" />
              <p className="event-text"><VocabText text={eventCard.text} /></p>
              <button className="btn big" onClick={() => dispatch({ type: 'dismiss-event' })}>Continue</button>
            </div>
          ) : turn?.yourTurn && turn.kind === 'decision' ? (
            <Decision turn={turn} />
          ) : (
            <div className="waiting-panel"><div className="pulse-dot" aria-hidden="true" /><p>One moment…</p></div>
          )}
        </section>
      </div>
    </div>
  );
}

// The case desk: pick any folder that is not stamped yet.
function Desk({ folders }) {
  const busy = useRef(false);
  async function open(id) {
    if (busy.current) return;
    busy.current = true;
    await emitAck('student:pick_chapter', { id });
    busy.current = false;
  }
  return (
    <div className="desk">
      <h2>{GAME.desk}</h2>
      <p>{folders.filter((f) => f.done).length} of {folders.length} examined. Pick one.</p>
      <div className="desk-grid">
        {folders.map((f) => (
          <button key={f.id} type="button" className={`folder ${f.done ? 'done' : ''}`} disabled={f.done} onClick={() => open(f.id)}>
            <span>{f.title}</span>
            {f.done && <span className="examined">EXAMINED</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

function Decision({ turn }) {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false); // stops a double tap
  const [err, setErr] = useState('');
  useEffect(() => { busyRef.current = false; setBusy(false); setErr(''); }, [turn.stepIndex]);

  const [left, setLeft] = useState(turn.seconds || 0);
  useEffect(() => {
    if (!turn.seconds) return undefined;
    setLeft(turn.seconds);
    const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(t);
  }, [turn.stepIndex, turn.seconds]);
  useEffect(() => { if (turn.seconds && left === 0) choose(-1); }, [left]);

  // Swipe games: right = first choice, left = second. Arrow keys do the same.
  const startX = useRef(null);
  useEffect(() => {
    if (!GAME.swipe) return undefined;
    const onKey = (e) => {
      if (e.key === 'ArrowRight') choose(0);
      if (e.key === 'ArrowLeft') choose(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [turn.stepIndex]);
  const swipe = GAME.swipe ? {
    onTouchStart: (e) => { startX.current = e.touches[0].clientX; },
    onTouchEnd: (e) => {
      if (startX.current == null) return;
      const dx = e.changedTouches[0].clientX - startX.current;
      startX.current = null;
      if (Math.abs(dx) > 80) choose(dx > 0 ? 0 : 1);
    },
  } : {};

  async function choose(choiceIndex) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    const res = await emitAck('student:submit_move', { move: { kind: 'decision', choiceIndex } });
    if (!res.ok) { setErr(errorText(res.error)); busyRef.current = false; setBusy(false); }
  }

  return (
    <div data-tag={turn.tag || undefined} className={`decision-panel ${GAME.swipe ? 'swipe' : ''}`} {...swipe}>
      {turn.seconds ? <div className="timer" aria-label={`${left} seconds left`}>⏱ {left}s</div> : null}
      {turn.speaker && <div className="event-kicker">{turn.speaker}</div>}
      {turn.tag && <div className="tag-chip">{turn.tag}</div>}
      {turn.stimulus && <blockquote className="stimulus"><VocabText text={turn.stimulus} /></blockquote>}
      <p className="decision-prompt"><VocabText text={turn.prompt} /></p>
      <div className="choice-col" role="group" aria-label="Your call">
        {(turn.choices || []).map((label, i) => (
          <button key={i} type="button" className={`choice-btn c${i}`} disabled={busy || !!turn.locked?.[i]} onClick={() => choose(i)}>{turn.locked?.[i] ? '🔒 ' : ''}{label}</button>
        ))}
      </div>
      {GAME.swipe && <p className="swipe-hint">Swipe right for {turn.choices?.[0]}, left for {turn.choices?.[1]}.</p>}
      <p className="err" role="alert">{err}</p>
    </div>
  );
}

const VERDICT = {
  right: { icon: '✅', key: 'right' },
  partial: { icon: '⚠️', key: 'partial' },
  wrong: { icon: '❌', key: 'wrong' },
  choice: { icon: '⚙️', key: 'choice' },
};

function Feedback({ feedback, matchEnded, onContinue }) {
  const v = VERDICT[feedback.verdict] || VERDICT.partial;
  return (
    <div className="feedback-panel">
      <div className={`verdict-badge ${v.key}`}><span aria-hidden="true">{v.icon}</span> {GAME.verdicts[v.key]}</div>
      <p className="feedback-text"><VocabText text={feedback.feedback} /></p>
      {feedback.answer && feedback.verdict !== 'right' && <p className="answer-line">Correct answer: <b>{feedback.answer}</b></p>}
      <div className="effects-row">
        {Object.entries(feedback.effects || {}).map(([k, val]) => (
          <span key={k} className={`effect-chip ${val > 0 ? 'up' : val < 0 ? 'down' : 'flat'}`}>
            {GAME.meters.find((m) => m.key === k)?.label || k} {val > 0 ? `+${val}` : val}
          </span>
        ))}
      </div>
      {feedback.reveal?.question && <Link key={feedback.stepIndex} link={feedback.reveal} />}
      <button className="btn big" onClick={onContinue}>{matchEnded ? 'See your report' : 'Next decision'}</button>
    </div>
  );
}

// A free, ungraded tap: two events are linked in time, but did one cause the other?
function Link({ link }) {
  const [pick, setPick] = useState(null);
  return (
    <div className="link-box">
      <p><b>{link.question}</b></p>
      {pick === null ? (
        <div className="btn-row">
          <button type="button" className="btn secondary" onClick={() => setPick(true)}>Yes, it caused it</button>
          <button type="button" className="btn secondary" onClick={() => setPick(false)}>No, it just came first</button>
        </div>
      ) : (
        <p role="status">{pick === link.causal ? 'Right. ' : 'Not this time. '}{link.lesson}</p>
      )}
    </div>
  );
}
