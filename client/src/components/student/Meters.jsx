// Meters are drama only. Accuracy is the grade.
import { GAME } from '../../game/info.js';

export default function Meters({ meters }) {
  if (!meters || !GAME.meters.length) return null;
  return (
    <div className="journey-meters">
      {GAME.meters.map((m, i) => {
        const v = Math.max(0, Math.min(100, meters[m.key] ?? 0));
        return (
          <div key={m.key} className={`meter-row meter-${i}`}>
            <span className="meter-icon" aria-hidden="true">{m.icon}</span>
            <span className="meter-name">{m.label}</span>
            <div className="meter-track" role="meter" aria-valuenow={v} aria-valuemin="0" aria-valuemax="100" aria-label={`${m.label}: ${v} of 100`}>
              <div className="meter-fill" style={{ width: `${v}%` }} />
            </div>
            <span className="meter-name">{v}</span>
          </div>
        );
      })}
    </div>
  );
}
