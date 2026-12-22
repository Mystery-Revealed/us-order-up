// Order Up! The Chronology Kitchen. The answer key lives only here, on the server.
import { makeGame, step, mix } from './_make.js';

// [name on the rail, sort key (year, with a fraction to order one year), flavor, why it matters]
const PACKS = [
  [['Jamestown is founded', 1607, 'About 104 settlers land by a swamp and hunt for gold.', 'The first lasting English colony.'],
    ['Virginia’s first assembly meets', 1619, 'Colonists send their own lawmakers to a church.', 'An early start for representative government.'],
    ['The Mayflower Compact', 1620, 'Storm-blown passengers agree to make their own rules.', 'Self-government by agreement.'],
    ['Providence is founded', 1636, 'Roger Williams starts over after being forced out.', 'A place with more religious freedom.'],
    ['Fundamental Orders of Connecticut', 1639, 'Towns write down how they will govern.', 'An early written frame of government.'],
    ['Pennsylvania is chartered', 1681, 'A king grants land to a Quaker named William Penn.', 'A colony known for religious tolerance.'],
    ['The Salem witch trials', 1692, 'Fear spreads through a Massachusetts village.', 'A warning about unfair trials.'],
    ['Georgia is founded', 1733, 'The last of the thirteen colonies takes shape.', 'A new start for some and a buffer against Spain.']],
  [['The Stamp Act', 1765.2, 'A tax on newspapers, wills, and even playing cards.', 'Colonists cry "no taxation without representation."'],
    ['Stamp Act protests spread', 1765.6, 'Boycotts, crowds, and a congress of angry colonies.', 'Colonies act together. Parliament backs down the next year.'],
    ['The Boston Massacre', 1770, 'Soldiers fire into a crowd on a cold night.', 'Anger at British troops grows.'],
    ['The Boston Tea Party', 1773, 'A harbor full of ruined tea.', 'Colonists defy a British law.'],
    ['The Intolerable Acts', 1774, 'Parliament closes Boston’s port.', 'The colonies meet in a Continental Congress.'],
    ['The Declaration of Independence', 1776, 'The colonies say why they are breaking away.', 'The nation’s founding statement.'],
    ['Victory at Saratoga', 1777, 'A whole British army surrenders.', 'A turning point: France joins the fight.'],
    ['The British surrender at Yorktown', 1781.8, 'Trapped by land and sea.', 'The last major battle of the Revolution.']],
  [['The Articles of Confederation take effect', 1781.2, 'A first plan with a very weak center.', 'Congress cannot tax.'],
    ['The Treaty of Paris', 1783, 'The war ends on paper.', 'Britain recognizes American independence.'],
    ['Shays’ Rebellion', 1786, 'Angry farmers shut down courts, and Congress cannot stop them.', 'An alarm bell for a stronger government.'],
    ['The Northwest Ordinance', 1787.5, 'A step-by-step path from territory to state.', 'It set rules for new states and banned slavery in that region.'],
    ['The Constitution is written', 1787.7, 'Delegates meet all summer behind closed doors.', 'A stronger national government is planned.'],
    ['The Federalist Papers begin', 1787.9, 'Essays try to win over the states.', 'They argue for approving the Constitution.'],
    ['The Constitution is approved', 1788, 'The ninth state says yes.', 'The new plan can take effect.'],
    ['The Bill of Rights', 1791, 'Ten amendments answer old complaints.', 'It protects basic freedoms.']],
  [['Washington becomes president', 1789, 'Every move he makes sets a pattern.', 'The new government begins.'],
    ['The Whiskey Rebellion', 1794, 'Farmers refuse a tax on their drink.', 'The new government enforces its law.'],
    ['The XYZ Affair', 1797, 'French agents ask for a bribe.', 'Anger leads to an undeclared sea war.'],
    ['The Louisiana Purchase', 1803.3, 'The nation doubles in size in one deal.', 'It opens the way west.'],
    ['Marbury v. Madison', 1803.1, 'A missing job paper leads to a huge ruling.', 'The Court claims judicial review.'],
    ['The War of 1812 begins', 1812, 'The young nation takes on Britain again.', 'National pride grows from it.'],
    ['McCulloch v. Maryland', 1819, 'A state tries to tax a national bank.', 'National law beats state interference.'],
    ['The Monroe Doctrine', 1823, 'A warning to Europe: no new colonies here.', 'A lasting foreign policy.']],
  [['The "corrupt bargain" election is decided', 1825.1, 'The House picks Adams over Jackson.', 'Jackson’s supporters cry foul.'],
    ['Jackson is elected president', 1828, 'Crowds cheer for a general from Tennessee.', 'A new style of politics.'],
    ['The Indian Removal Act', 1830, 'Congress approves moving Native nations west.', 'It led to forced removals.'],
    ['Worcester v. Georgia', 1832.2, 'The Cherokee win in court.', 'The ruling was not enforced.'],
    ['The Bank veto', 1832.5, 'Jackson rejects the national bank’s new charter.', 'A big fight over money and power.'],
    ['The Nullification Crisis', 1832.9, 'South Carolina says it can cancel a national law.', 'A test of states against the Union.'],
    ['The Panic of 1837', 1837, 'Banks fail and jobs vanish.', 'A long, hard depression.'],
    ['The Trail of Tears', 1838, 'Soldiers force the Cherokee from their homes.', 'A forced removal that killed thousands.']],
  [['Lewis and Clark set out', 1804, 'A team heads up the Missouri River.', 'They map a way to the Pacific.'],
    ['The Erie Canal opens', 1825.8, 'Shipping costs fall by a huge amount.', 'The East and the Midwest are linked.'],
    ['Texas declares independence', 1836, 'Delegates sign while an army closes in.', 'Texas becomes a republic.'],
    ['A great wagon train heads to Oregon', 1843, 'Hundreds of settlers roll west together.', 'The Oregon Trail fills up.'],
    ['Texas becomes a state', 1845, 'A lone star joins the flag.', 'Tension with Mexico rises.'],
    ['The U.S.-Mexican War begins', 1846, 'A border fight turns into a war.', 'It leads to a huge land transfer.'],
    ['The war with Mexico ends', 1848.1, 'A treaty moves the border.', 'The U.S. gains California and much of the Southwest.'],
    ['Forty-niners rush to California', 1849, 'Gold fever pulls thousands west.', 'California grows fast.']],
  [['The Missouri Compromise', 1820, 'A line is drawn across the map.', 'A first big bargain over slavery’s spread.'],
    ['Nat Turner’s rebellion', 1831, 'Enslaved people rise up in Virginia.', 'Southern states pass harsher laws.'],
    ['The Seneca Falls Convention', 1848.5, 'Women write their own declaration.', 'A start for the women’s rights movement.'],
    ['The Compromise of 1850', 1850, 'A package deal tries to hold the Union.', 'It includes a harsh Fugitive Slave Act.'],
    ['Uncle Tom’s Cabin is published', 1852, 'A novel makes readers face slavery.', 'Anger over slavery grows.'],
    ['The Kansas-Nebraska Act', 1854, 'Let settlers vote on slavery, Congress says.', 'It undoes the Missouri line.'],
    ['Bleeding Kansas', 1855.5, 'Rival governments and raided towns.', 'Voting on slavery turns violent.'],
    ['The Dred Scott decision', 1857, 'A man sues for his freedom and loses.', 'The Court says Black Americans are not citizens.']],
  [['Lincoln is elected', 1860, 'A president wins without Southern support.', 'Southern states begin to leave.'],
    ['The Civil War begins at Fort Sumter', 1861.2, 'Guns open fire on a harbor fort.', 'The war starts.'],
    ['The First Battle of Bull Run', 1861.6, 'Some people come with picnics to watch.', 'Both sides learn the war will be long.'],
    ['The Battle of Antietam', 1862, 'The bloodiest single day in American history.', 'It gives Lincoln the moment to announce emancipation.'],
    ['The Emancipation Proclamation takes effect', 1863.0, 'Signed on New Year’s Day.', 'The war becomes a war against slavery.'],
    ['The Battle of Gettysburg', 1863.5, 'Three days on Pennsylvania hills.', 'Lee’s invasion is turned back.'],
    ['Atlanta falls', 1864, 'A key rail city is taken.', 'It helps Lincoln win again.'],
    ['Lee surrenders at Appomattox', 1865.3, 'A quiet parlor ends a loud war.', 'The main Southern army gives up.']],
  [['The 13th Amendment is approved', 1865.9, 'A change to the Constitution.', 'Slavery is ended.'],
    ['The Reconstruction Acts', 1867, 'The South is split into military districts.', 'Black men gain the vote in those states.'],
    ['President Johnson is impeached', 1868.1, 'The House charges the president.', 'The Senate keeps him by one vote.'],
    ['The 14th Amendment is approved', 1868.5, 'Born here means citizen.', 'It promises equal protection.'],
    ['Hiram Revels joins the Senate', 1870.1, 'A first for the United States Senate.', 'He is the first African American senator.'],
    ['The 15th Amendment is approved', 1870.2, 'A change about who can vote.', 'Race cannot be used to deny the vote.'],
    ['The Freedmen’s Bureau closes', 1872, 'An office for freed people shuts its doors.', 'Federal help shrinks.'],
    ['The Compromise of 1877', 1877, 'A disputed election ends in a deal.', 'Reconstruction ends.']],
];

// cause, effect, did the first cause the second, the lesson
const PAIRS = [
  ['The Stamp Act', 'Stamp Act protests spread', true, 'The tax set off the protests.'],
  ['Shays’ Rebellion', 'The Constitution is written', true, 'The rebellion helped push leaders to meet.'],
  ['The Boston Tea Party', 'The Intolerable Acts', true, 'Parliament passed them to punish Boston.'],
  ['The Boston Massacre', 'The Boston Tea Party', false, 'It came first, but the Tea Act was what set off the Tea Party.'],
  ['The Kansas-Nebraska Act', 'Bleeding Kansas', true, 'Letting settlers vote on slavery led to fighting.'],
  ['The Indian Removal Act', 'The Trail of Tears', true, 'The law opened the way for forced removal.'],
  ['The Louisiana Purchase', 'Lewis and Clark set out', true, 'The new land needed exploring.'],
  ['The Erie Canal opens', 'Jackson is elected president', false, 'That is order in time only. The canal did not elect Jackson.'],
  ['The Battle of Antietam', 'The Emancipation Proclamation takes effect', true, 'Antietam gave Lincoln the moment to announce it.'],
  ['Pennsylvania is chartered', 'The Salem witch trials', false, 'One came before the other, in different colonies.'],
  ['The Seneca Falls Convention', 'Forty-niners rush to California', false, 'They are close in time and not connected as cause and effect.'],
  ['The Erie Canal opens', 'Texas declares independence', false, 'That is order in time only.'],
];

const ANCHORS = [
  [['Jamestown is founded', 1607], ['The Constitution is written', 1787.7]],
  [['The Louisiana Purchase', 1803.3], ['The Civil War begins at Fort Sumter', 1861.2]],
  [['The Declaration of Independence', 1776], ['The Civil War ends', 1865.3]],
];
const SHIFTS = [
  ['Breakfast', 'Colonies to Constitution', [0, 1, 2]],
  ['Lunch', 'Early Republic to Sectionalism', [3, 4, 5, 6]],
  ['Dinner Rush', 'All eras', [0, 1, 2, 3, 4, 5, 6, 7, 8]],
];
const year = (k) => Math.floor(k);
const BIG = [1607, 1620, 1776, 1787, 1803, 1861];
const ALL = PACKS.flat().map(([name, key, flavor, why]) => ({ name, key, flavor, why }));

function dealShift(rng, pool, used, anchorSet, forced) {
  const anchors = anchorSet.map(([name, key]) => ({ name, key }));
  const names = new Set([...used, ...anchors.map((a) => a.name)]);
  // Lee's surrender is already on the rail as "The Civil War ends".
  if (names.has('The Civil War ends')) names.add('Lee surrenders at Appomattox');
  const years = new Set(anchors.map((a) => year(a.key)));
  const free = (t) => !names.has(t.name) && !years.has(year(t.key));
  const cards = [];
  const take = (t) => { cards.push(t); names.add(t.name); years.add(year(t.key)); used.add(t.name); };
  const byName = (n) => pool.find((t) => t.name === n);
  forced.map(byName).filter((t) => t && free(t)).forEach(take);
  // One cause pair and one "only came first" pair, when the packs allow it.
  for (const causal of [true, false]) {
    const pair = mix(PAIRS.filter((p) => p[2] === causal), rng).find(([a, b]) => {
      const x = byName(a), y = byName(b);
      return x && y && free(y) && (anchors.some((t) => t.name === a) || free(x)) && cards.length < 7;
    });
    if (!pair) continue;
    const [a, b, , lesson] = pair;
    if (!anchors.some((t) => t.name === a)) take(byName(a));
    const effect = { ...byName(b), link: { question: `"${a}" is on your rail before "${b}." Did the first one CAUSE the second?`, causal, lesson } };
    names.add(b); years.add(year(effect.key)); used.add(b);
    cards.push(effect);
  }
  for (const t of mix(pool, rng)) if (cards.length < 8 && free(t)) take(t);
  // Shuffle, but keep every cause ahead of its effect.
  const out = mix(cards, rng);
  for (const [a, b] of PAIRS) {
    const i = out.findIndex((t) => t.name === a), j = out.findIndex((t) => t.name === b && t.link);
    if (i >= 0 && j >= 0 && i > j) [out[i], out[j]] = [out[j], out[i]];
  }
  return { anchors, cards: out };
}

function ticket(rail, t) {
  const sorted = [...rail].sort((a, b) => a.key - b.key);
  const right = sorted.filter((x) => x.key < t.key).length;
  const labels = [
    `Before "${sorted[0].name}"`,
    ...sorted.slice(1).map((x, i) => `Between "${sorted[i].name}" and "${x.name}"`),
    `After "${sorted[sorted.length - 1].name}"`,
  ];
  const stamp = `${year(t.key)}. ${t.why}`;
  return step(
    t.name,
    labels.map((label, i) => {
      const off = Math.abs(i - right);
      const verdict = off === 0 ? 'right' : off === 1 ? 'partial' : 'wrong';
      const text = off === 0 ? stamp : `It belongs here: ${labels[right]}. ${stamp}`;
      return [label, verdict, { satisfaction: off === 0 ? 8 : off === 1 ? 2 : -6 }, text];
    }),
    {
      tag: 'New order', stimulus: t.flavor, fixed: true, reveal: t.link || null,
      explain: `${year(t.key)}|${t.name}`,
      rail: sorted.map((x) => ({ name: x.name, year: year(x.key) })),
    },
  );
}

export default makeGame({
  id: 'us-order-up', title: 'Order Up! The Chronology Kitchen', sides: ['class'],
  meters: { satisfaction: 50 }, sharedDraw: true, adjacent: true,
  briefing: { title: 'The kitchen is open', text: 'Each order is a moment in American history. Clip it on the rail where it belongs.' },
  teacherNotes: {
    framing: 'Everyone in one class session sorts the same tickets. Pick packs on the start screen to review only what you have taught.',
    prompts: ['Name two events where one came first but did not cause the other.', 'Which of the big dates helped you place other events?', 'Where did the class slip, and why?'],
  },
  draw: (rng, options) => {
    const picked = (Array.isArray(options.packs) ? options.packs : []).filter((i) => Number.isInteger(i) && PACKS[i]);
    const used = new Set();
    const phases = [];
    SHIFTS.forEach(([title, date, packs], n) => {
      const pool = (picked.length ? picked : packs).flatMap((p) => PACKS[p]).map(([name]) => ALL.find((t) => t.name === name));
      const { anchors, cards } = dealShift(rng, pool, used, ANCHORS[n], !picked.length && n === 0 ? ['The Mayflower Compact'] : []);
      if (!cards.length) return;
      const rail = [...anchors];
      const steps = cards.map((t) => { const s = ticket(rail, t); rail.push(t); return s; });
      phases.push({ title, date: picked.length ? 'Your teacher’s packs' : date, image: `c${n + 1}.webp`, event: 'Two dated tickets already hang on the rail. Clip each new order in the right place. After is not the same as because.', steps });
    });
    return phases;
  },
  tierBy: 'accuracy',
  tiers: [
    [80, 'Five-Star Kitchen', 'Your rail is in great order.'],
    [60, 'Solid Service', 'Most orders landed. A few dates need another look.'],
    [0, 'Health Inspector’s Notes', 'Study the rail below, then take another shift.'],
  ],
  points: [
    'Big dates to know: 1607, 1620, 1776, 1787, 1803, and 1861 to 1865.',
    'After is not the same as because. Ask what really made the next event happen.',
  ],
});

export const packs = PACKS;
