// Picture seam: every image resolves through here. If a file has not been made
// yet, <Art> draws a plain navy banner, so the game plays with or without art.
import { useState } from 'react';
import { GAME } from '../game/info.js';

export function Art({ name, className }) {
  const [missing, setMissing] = useState(false);
  const alt = GAME.alt[name] || '';
  if (!GAME.art) return null;
  if (!name || missing) {
    return <div className={`art art-missing ${className || ''}`} aria-hidden="true" />;
  }
  return <img className={`art ${className || ''}`} src={`/assets/images/${name}`} alt={alt} onError={() => setMissing(true)} />;
}
