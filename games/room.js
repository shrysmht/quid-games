// The Room: nine people, one decision. Who listens to whom?
{
const { clamp, rng, between, shuffle, pct } = Kit;
const NEED = ['Cost', 'Patient safety', 'Less paperwork', 'Security', 'Fits our systems'];
const P = [
  { name: 'Imogen', role: 'Head nurse', need: 2, start: 60 }, { name: 'Rafe', role: 'Finance director', need: 0, start: 34, veto: 1 }, { name: 'Sunniva', role: 'Security officer', need: 3, start: 30, veto: 1 },
  { name: 'Dr. Adeyemi', role: 'Chief physician', need: 1, start: 42 }, { name: 'Kit', role: 'IT lead', need: 4, start: 40, ai: 1 }, { name: 'Paloma', role: 'Ward manager', need: 2, start: 50 },
  { name: 'Lorne', role: 'Procurement', need: 0, start: 38, ai: 1 }, { name: 'Dr. Weiss', role: 'Research lead', need: 1, start: 44, ai: 1 }, { name: 'Bea', role: 'Patient voice', need: 1, start: 46 }
];
const WEEKS = 8, ACT = 4, YES = 55;
const JON = { name: 'Jonah', job: 'Founder, ex-nurse' }, MAE = { name: 'Maeve', job: 'Your sales partner' };
const world = seed => { const r = rng(seed, 'table'); return { need: P.map(p => r() < 0.5 ? p.need : Math.floor(r() * 5)), ear: P.map((_, i) => shuffle(r, P.map((_, j) => j).filter(j => j !== i)).slice(0, 2)), fake: [3, 4, 5, 6, 7, 8][Math.floor(r() * 6)], leaves: r() < 0.5 ? 3 + Math.floor(r() * 2) : -1 }; };
const nm = (s, i) => i === 0 && s.gone ? 'Emery' : P[i].name;
const mood = (s, i) => clamp(s.sup[i] + (i === world(s.seed).fake && !s.truth[i] ? 26 : 0), 0, 100);
const add = (s, i, x) => { const a = s.sup[i]; s.sup[i] = clamp(a + (x > 0 ? x * (1 - a / 170) : x), 0, 100); s.seen[i] = s.t; return Math.round(s.sup[i] - a); };
function act(s, a) { // {n: 'meet'|'pitch'|'ally'|'check'|'proof'|'dinner', i, need, by}
  const w = world(s.seed), price = a.n === 'proof' || a.n === 'dinner' ? 2 : 1, r = rng(s.seed, 'a' + s.t + a.n + a.i + s.left); let t;
  if (s.left < price || s.t >= WEEKS) return null;
  if (a.n === 'meet') { s.known[a.i] = w.need[a.i]; s.ears[a.i] = 1; add(s, a.i, 4); t = `${nm(s, a.i)} cares most about ${NEED[w.need[a.i]].toLowerCase()}, and listens to ${w.ear[a.i].map(j => nm(s, j)).join(' and ')}.`; }
  if (a.n === 'pitch') { const ok = a.need === w.need[a.i], rep = s.pitched[a.i] || 0; s.pitched[a.i] = rep + 1; const c = add(s, a.i, ok ? 19 * between(r, 0.7, 1.25) * Math.pow(0.72, rep) : -7); t = ok ? `${NEED[a.need]} landed with ${nm(s, a.i)}. Support up ${c}.${rep ? ' They have heard it before, so it counts for less.' : ''}` : `${nm(s, a.i)} does not care much about ${NEED[a.need].toLowerCase()}. Support down ${-c}.`; }
  if (a.n === 'ally') { const key = a.by + '-' + a.i; if (s.sup[a.by] < 62 || s.used[key]) return null; s.used[key] = 1; const heard = w.ear[a.i].includes(a.by), c = add(s, a.i, heard ? 25 : 3); s.seen[a.by] = s.t; t = heard ? `${nm(s, a.by)} spoke to ${nm(s, a.i)}, who listened. Support up ${c}.` : `${nm(s, a.by)} spoke to ${nm(s, a.i)}, who nodded politely. Support up ${c}.`; }
  if (a.n === 'check') { s.truth[a.i] = 1; t = a.i === w.fake ? `Colleagues say ${nm(s, a.i)} smiles in meetings and argues against you afterwards. Real support is ${Math.floor(s.sup[a.i])}.` : `Colleagues say ${nm(s, a.i)} means what they show.`; }
  if (a.n === 'proof') { if (s.proof > 1) return null; s.proof++; const up = s.proof === 1 ? 11 : 5; P.forEach((p, i) => { add(s, i, p.ai ? up : 2); }); t = `You published a case study. ${P.filter(p => p.ai).map(p => p.name).join(', ')} found it through their AI assistants. The others skimmed it.`; }
  if (a.n === 'dinner') { const c = add(s, a.i, between(r, -10, 26)); t = c >= 0 ? `Dinner with ${nm(s, a.i)} went well. Support up ${c}.` : `Dinner with ${nm(s, a.i)} was awkward. Support down ${-c}.`; }
  if (!t) return null; s.left -= price; s.notes.push(t); return t;
}
function step(s, d) {
  const w = world(s.seed), out = [];
  if (s.t === WEEKS - 1) { // the vote
    const r = rng(s.seed, 'vote'), v = s.sup.map(x => x + between(r, -7, 7)), yes = v.map(x => x >= YES), n = yes.filter(Boolean).length, block = P.map((p, i) => p.veto && v[i] < 45 ? i : -1).filter(i => i >= 0);
    s.vote = { yes, n, block, result: n >= 6 && !block.length ? 'win' : n >= 5 ? 'pilot' : 'loss' };
    if (d.guess) s.calls = yes.map((y, i) => d.guess[i] === y ? 100 : 0); s.guess = d.guess; s.t++; s.hist.push(n); return;
  }
  // The rival visits whoever has heard least from you.
  const quiet = P.map((_, i) => i).filter(i => (s.seen[i] ?? -1) < s.t - 1), target = quiet.sort((a, b) => (P[b].veto || 0) - (P[a].veto || 0) || s.sup[b] - s.sup[a])[0];
  if (target != null) { s.sup[target] = clamp(s.sup[target] - 9, 0, 100); out.push(`Monolith, the rival, took ${nm(s, target)} to lunch. You had not been in touch for two weeks.`); }
  quiet.forEach(i => { s.sup[i] = clamp(s.sup[i] - 2, 0, 100); });
  const old = s.sup.slice(); s.sup = s.sup.map((x, i) => clamp(x + w.ear[i].reduce((a, j) => a + (old[j] - x) * 0.05, 0), 0, 100));
  if (w.leaves === s.t) { s.gone = true; s.sup[0] = 40; delete s.known[0]; delete s.truth[0]; s.pitched[0] = 0; out.push('Imogen, your champion, has taken a job at another hospital. The replacement, Emery, has never heard of you.'); }
  s.week = out; s.notes.push(...out); s.t++; s.left = ACT; s.hist.push(s.sup.filter(x => x >= YES).length);
}
const learned = (s, who) => { // meet, pitch what they want, use allies on people who listen to them
  let g = 0; while (s.left > 0 && g++ < 12) {
    const w = world(s.seed), todo = who.filter(j => s.sup[j] < 63), i = todo.sort((a, b) => (P[b].veto || 0) - (P[a].veto || 0) || s.sup[b] - s.sup[a])[0] ?? who[0];
    if (s.known[i] == null) { act(s, { n: 'meet', i }); continue; }
    const by = who.length > 3 && w.ear[i].find(j => s.sup[j] >= 62 && !s.used[j + '-' + i]);
    if (by || by === 0) { act(s, { n: 'ally', i, by }); continue; }
    act(s, { n: 'pitch', i, need: s.known[i] });
  } step(s, {});
};
const { seat } = Art;
function table(s, at, live) {
  const w = s && world(s.seed), sup = s ? P.map((_, i) => mood(s, i)) : P.map((_, i) => [78, 40, 32, 62, 58, 70, 45, 61, 66][i]);
  return `${Art.tableTop()}
  ${s && at != null && s.ears[at] ? w.ear[at].map(j => { const [a, b] = seat(j), [c, e] = seat(at); return `<path d="M${a} ${b}Q600 204 ${c} ${e}" fill="none" stroke="#ffd05a" stroke-width="4" stroke-dasharray="1 9" stroke-linecap="round"/>`; }).join('') : ''}
  ${P.map((p, i) => { const [x, y] = seat(i), on = live && at === i, n = s ? nm(s, i) : p.name; return `<g transform="translate(${x} ${y})" ${live ? `class="isle" data-x="do" data-n="at" data-v="${i}" role="button" tabindex="0" aria-pressed="${on}" aria-label="${n}, ${p.role}, seems ${Math.floor(sup[i])} of 100"` : ''}>${Art.seated(n, on, sup[i], sup[i] >= YES)}${live ? `<text y="61" text-anchor="middle" font-size="17" font-weight="600" fill="#fff" stroke="#173f42" stroke-width="5" paint-order="stroke">${n} ${Math.floor(sup[i])}</text>` : ''}</g>`; }).join('')}`;
}
Games.room = {
  id: 'room', name: 'The Room', theory: 'Is one champion enough, or do you need the whole table?', blurb: 'Nine people decide. Two can block, one is only pretending to like you, and everybody listens to somebody.', company: 'Shiftnote', mins: 12,
  turns: WEEKS, unit: 'Week', left: 'until the vote', world, step, act, usual: 'Pitch by job title', strong: 'Ask first, then use allies', floor: 1, when: t => `Week ${t + 1}`,
  init: seed => { const r = rng(seed, 'mood'); return { v: 1, seed, t: 0, left: ACT, sup: P.map(p => clamp(p.start + between(r, -7, 7), 5, 90)), known: {}, ears: {}, truth: {}, pitched: {}, used: {}, seen: {}, proof: 0, notes: [], week: [], calls: [], log: [], hist: [1] }; },
  draft: (s, o) => ({ at: o ? o.at : 0, need: o ? o.need : 0, by: null, guess: P.map((_, i) => mood(s, i) >= YES) }),
  worth: s => s.vote.n, worthNote: 'Yes votes out of nine. Winning takes six, with neither finance nor security blocking.', fmt: v => (Math.round(v * 10) / 10) + ' yes',
  won: s => s.vote.result === 'win',
  outcome: s => s.vote.result === 'win' ? clamp(75 + (s.vote.n - 6) * 10, 75, 100) : s.vote.result === 'pilot' ? 50 : s.vote.n * 7,
  bots: { 'Champion only': s => learned(s, [0]), 'Pitch by job title': s => { for (let k = 0; k < ACT; k++) { const i = (s.t * ACT + k) % 9; act(s, { n: 'pitch', i, need: P[i].need }); } step(s, {}); }, 'Champion and the two blockers': s => learned(s, [0, 1, 2]), 'Ask first, then use allies': s => learned(s, [0, 1, 2, 3, 4, 5, 6, 7, 8]) },
  stats: s => [['Seem to be yes', P.filter((_, i) => mood(s, i) >= YES).length + ' of 9'], ['Needed to win', '6'], ['Actions left', String(s.left)], ['People you have met', Object.keys(s.known).length + ' of 9'], ['Can block', 'Rafe, Sunniva']],
  prologue: [
    () => ['Nurses write too much', `<p>Shiftnote listens while nurses talk through a shift, and its AI writes the notes. A nurse at St. Alder got forty minutes of her evening back, and told everybody.</p>${Kit.say(JON, 'I did that job for nine years. I wrote notes in my car. I would really like this one.')}<p>St. Alder runs eleven hospitals. If they say yes, Shiftnote is a real company. If they say no, it is a nice story.</p>`, 'Who decides?'],
    () => ['Nine chairs', `${Kit.say({ name: 'Imogen', job: 'Head nurse, St. Alder' }, 'I am your champion. I will fight for this. But I get one vote, and I have never once won an argument with finance.')}${Kit.say(MAE, 'We are up against Monolith. They are slow and expensive, and they buy excellent lunches.')}<ul class="facts"><li><b>8</b> weeks, with four actions in each.</li><li><b>6 of 9</b> yes votes to win. Five gets you a small trial.</li><li><b>2</b> people can block the deal alone: Rafe from finance and Sunniva from security.</li><li><b>1</b> person smiles at you and argues against you when you leave. Nobody will volunteer the name.</li></ul><p><b>Your mission:</b> learn what each person needs and who they listen to. Before the vote, you call every one of the nine.</p>`, 'Knock on the first door']
  ],
  beat: s => s.t === 1 ? Kit.say(MAE, 'Job titles tell you what someone is paid to worry about. Not what they actually worry about.') : s.t === 5 && s.gone ? Kit.say(JON, 'I called Imogen. She is happy there. She is already telling them about us, which is lovely and no help at all.') : s.t === 5 ? Kit.say(JON, 'Three weeks left. Who have we not spoken to? That is the one I would worry about.') : s.t === 7 ? Kit.say(MAE, 'This is it. Four last actions, then they vote. Tell me how each of them will go.') : '',
  hints: ['The number over a head is the mood they show you. For one person, it is not the truth.', 'A colleague they trust can move someone further than you can.', 'The same pitch wears out. Second time around it does less.', 'Leave someone alone for two weeks and the rival will find them.', 'Three people ask an AI assistant about vendors. They read what you publish.', 'Two blockers outweigh seven friends.'],
  scoring: '60% results: a win starts at 75 and climbs with each extra yes vote. A trial is 50. A loss earns a little for each yes. 40% calls: how many of the nine votes you called correctly.',
  real: [['Deals that close involve more buyers', '<a href="https://www.gong.io/blog/data-shows-top-reps-dont-just-sell-they-orchestrate-with-ai">Gong</a>, on 1.8 million opportunities: roughly twice as many buyer contacts. Gong sells sales software, and this shows a link, not a cause'], ['People, needs, influence and the rival', 'Invented']],
  acts: { at: (s, d, v) => { d.at = +v; d.by = null; if (s.known[d.at] != null) d.need = s.known[d.at]; }, go: (s, d, v) => { act(s, { n: v, i: d.at, need: d.need, by: d.by }); if (v === 'meet') d.need = s.known[d.at]; if (v === 'ally') d.by = null; if (s.t === WEEKS - 1) d.guess = P.map((_, i) => mood(s, i) >= YES); } },
  play(s, d) {
    const i = d.at, L = s.left, last = s.t === WEEKS - 1, w = world(s.seed), friends = P.map((_, j) => j).filter(j => j !== i && s.sup[j] >= 62 && !s.used[j + '-' + i]), ear = s.ears[i];
    return Kit.head(last ? 'Week 8 of 8: the vote is on Friday' : `Week ${s.t + 1} of 8: work the room`, `Tap a person. A green ring means they seem to be a yes, which takes ${YES} or more. A red ring means they are not there yet.`) + `<div class="board"><svg viewBox="205 22 790 384" role="group" aria-label="Nine people around a table">${Art.officeFloor()}${table(s, i, true)}</svg></div>` +
      (s.week.length ? `<p class="retake" role="status"><b>Since last week.</b> ${s.week.join(' ')}</p>` : '') + Kit.two(
      `<h3>${nm(s, i)}, ${P[i].role.toLowerCase()}</h3><p>Seems to be at <b>${Math.floor(mood(s, i))}</b> of 100${s.truth[i] ? ', and colleagues confirm it' : ''}. ${P[i].veto ? 'Can block the deal alone. ' : ''}${P[i].ai ? 'Asks an AI assistant about vendors. ' : ''}${s.known[i] != null ? `Wants: <b>${NEED[s.known[i]].toLowerCase()}</b>. ` : 'You have not asked what they want. '}${ear ? `Listens to <b>${w.ear[i].map(j => nm(s, j)).join(' and ')}</b>.` : ''}</p><div class="row">${Kit.act('go', 'Meet and listen (1)', 'meet', !L || s.known[i] != null)}${Kit.act('go', 'Ask colleagues about them (1)', 'check', !L || s.truth[i])}${Kit.act('go', 'Take to dinner, a gamble (2)', 'dinner', L < 2)}</div>
      <fieldset class="gap"><legend>Pitch angle</legend>${Kit.opts('need', NEED.map((n, k) => [k, n]), d.need)}<div class="row" style="margin-top:10px">${Kit.act('go', 'Pitch it (1)', 'pitch', !L)}</div></fieldset>
      <fieldset><legend>Ask an ally to speak to ${nm(s, i)}</legend>${friends.length ? Kit.opts('by', friends.map(j => [j, nm(s, j)]), d.by) : '<p class="note">Allies need real support of 62 or more, and each one speaks to the same person only once.</p>'}<div class="row" style="margin-top:10px">${Kit.act('go', 'Send them (1)', 'ally', !L || d.by == null)}</div></fieldset>
      <fieldset><legend>For everyone</legend>${Kit.act('go', s.proof > 1 ? 'Case studies published' : 'Publish a case study (2)', 'proof', L < 2 || s.proof > 1)}</fieldset>`,
      `<h3>Notebook</h3><p>Actions left this week: <b>${L}</b> of 4.</p><div aria-live="polite">${s.notes.length ? `<ul>${s.notes.slice(-7).reverse().map(n => `<li>${n}</li>`).join('')}</ul>` : '<p>Empty. What people tell you will show up here.</p>'}</div>` + (last ? Kit.call(P.map((p, j) => `<div class="vote"><span>${nm(s, j)}</span>${Kit.opts('guess.' + j, [[true, 'Yes'], [false, 'No']], d.guess[j])}</div>`).join(''), 'How will each person vote? 40% of your score. Minds can still move a little overnight.') : '') + Kit.go(last ? 'Count the votes' : L ? `End the week with ${L} unused` : 'End the week'));
  },
  ending: s => ({ win: Kit.say(JON, 'They said yes. I am going to go and sit in my car for a minute, for old times\' sake.'), pilot: Kit.say(MAE, 'One hospital, ninety days. It is a foot in the door. I have seen feet do great things.'), loss: Kit.say(JON, 'They went with Monolith. I know why, too. I can point at the chairs.') }[s.vote.result]) + (s.vote.block.length ? `<p>${s.vote.block.map(i => nm(s, i)).join(' and ')} blocked the deal.</p>` : ''),
  callRows: s => P.map((p, i) => [nm(s, i), s.guess[i] ? 'Yes' : 'No', s.vote.yes[i] ? 'Yes' : 'No', s.calls[i]]),
  reveal(s) { const w = world(s.seed); return `<h3 class="gap">What was really going on</h3>${Kit.table(['Person', 'Wanted', 'Listened to', 'Final support', 'Vote'], P.map((p, i) => [nm(s, i) + (w.fake === i ? ' (the pretender)' : ''), NEED[w.need[i]], w.ear[i].map(j => nm(s, j)).join(', '), Math.floor(s.sup[i]), `<span class="won">${Kit.mark(s.vote.yes[i], s.vote.yes[i] ? 'For' : 'Against')}<b>${s.vote.yes[i] ? 'Yes' : 'No'}</b></span>`]))}`; },
  art: s => `${Art.officeFloor()}${table(null, null, false)}`, noHero: true
};
}
