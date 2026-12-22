// Tap-for-plain-words bubbles (Common Standards §3).
import { useState } from 'react';
import { GAME } from '../../game/info.js';

const terms = [...GAME.vocab].sort((a, b) => b.term.length - a.term.length);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const COMBINED = terms.length
  ? new RegExp(`\\b(${terms.map((t) => esc(t.term)).join('|')})(s|es|d|ed)?\\b`, 'gi') : null;

export default function VocabText({ text }) {
  if (!text || !COMBINED) return text || null;
  const nodes = [];
  const used = new Set();
  let last = 0;
  for (const m of text.matchAll(COMBINED)) {
    const entry = terms.find((t) => t.term.toLowerCase() === m[1].toLowerCase());
    if (!entry || used.has(entry.term)) continue;
    used.add(entry.term);
    nodes.push(text.slice(last, m.index), <Bubble key={m.index} word={m[0]} entry={entry} />);
    last = m.index + m[0].length;
  }
  nodes.push(text.slice(last));
  return <span>{nodes}</span>;
}

function Bubble({ word, entry }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="vocab-wrap">
      <button type="button" className="vocab-term" aria-expanded={open} onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}>{word}</button>
      {open && (
        <span className="vocab-bubble" role="tooltip">
          <b>{entry.term}</b>: {entry.def}
          <button type="button" className="vocab-close" aria-label="Close" onClick={(e) => { e.stopPropagation(); setOpen(false); }}>×</button>
        </span>
      )}
    </span>
  );
}
