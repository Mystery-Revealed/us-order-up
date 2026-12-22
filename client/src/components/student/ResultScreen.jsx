// Report: ending (from meters), accuracy (the grade), decision trail, debrief.
import { Art } from '../../services/assets.jsx';
import VocabText from './VocabText.jsx';
import Meters from './Meters.jsx';
import Visual from '../../game/Visual.jsx';
import Extra from '../../game/Extra.jsx';
import { GAME } from '../../game/info.js';

const ICON = { right: '✅', partial: '⚠️', wrong: '❌', choice: '⚙️' };

export default function ResultScreen({ state, dispatch }) {
  const you = state.matchEnd.you;
  const debrief = you.debrief || {};
  return (
    <div className="card result-screen">
      <div className="event-kicker">Your report</div>
      <h1>{you.ending.title}</h1>
      <Art name={GAME.endingImage} className="result-art" />
      <p>{you.ending.text}</p>
      <div className="accuracy-block">
        <div className="accuracy-number">{you.accuracy}%</div>
        <div>
          <b>Your accuracy. This is the score your teacher sees.</b>
          <p>Accuracy is how well you knew the history.</p>
        </div>
      </div>
      <Visual meters={you.meters} stepIndex={99} chapters={state.match?.begin?.meta?.chapters || []} side={you.base} duel={state.match?.duel || state.matchEnd.duel} />
      <Extra you={you} name={state.name} duel={state.match?.duel || state.matchEnd.duel} />
      <Meters meters={you.meters} />
      <div className="trail-block">
        <h3>Decision by decision</h3>
        <div className="table-wrap">
          <table className="trail-table">
            <thead><tr><th>{GAME.chapterWord}</th><th></th><th>Your call</th><th>Best call</th></tr></thead>
            <tbody>
              {(you.trail || []).map((t) => (
                <tr key={t.stepIndex}>
                  <td>{t.title}</td>
                  <td className="trail-verdict" aria-label={t.verdict}>{ICON[t.verdict]}</td>
                  <td>{t.yourCall}</td>
                  <td>{t.verdict === 'right' ? <span className="muted">Same as yours</span> : t.verdict === 'choice' ? <span className="muted">Your choice, not graded</span> : t.realCall}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <h3>What to take with you</h3>
      <ul className="how-list">
        {(debrief.points || []).map((p, i) => <li key={i}><VocabText text={p} /></li>)}
      </ul>
      <div className="btn-col">
        <button className="btn big" onClick={() => dispatch({ type: 'play-again' })}>Play again</button>
      </div>
    </div>
  );
}
