// The rail: the dated tickets already hanging.
export default function Visual({ turn }) {
  if (!turn?.rail) return null;
  return (
    <div className="rail" aria-label="The timeline rail">
      <b>On the rail, oldest first</b>
      <ol>{turn.rail.map((t) => <li key={t.name}><span>{t.year}</span> {t.name}</li>)}</ol>
    </div>
  );
}
