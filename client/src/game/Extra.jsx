// Every ticket the student placed, in true time order. Big dates glow gold.
const BIG = [1607, 1620, 1776, 1787, 1803, 1861];
export default function Extra({ you }) {
  const tickets = (you.trail || []).map((t) => (t.explain || '').split('|')).filter((x) => x.length === 2)
    .sort((a, b) => Number(a[0]) - Number(b[0]));
  return (
    <div className="rail">
      <b>Your finished rail</b>
      <ol>{tickets.map(([y, name]) => <li key={name} className={BIG.includes(Number(y)) ? 'big-date' : ''}><span>{y}</span> {name}</li>)}</ol>
    </div>
  );
}
