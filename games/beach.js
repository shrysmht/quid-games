// Beachhead: eight islands, four crews. Focus against spreading out.
{
const { clamp, rng, between, bell, shuffle, money, pct } = Kit;
const ISLE = [['Dentists', 150, 120], ['Clinics', 330, 84], ['Insurers', 540, 130], ['Lawyers', 740, 84], ['Estate agents', 940, 150], ['Schools', 215, 280], ['Builders', 470, 300], ['Freight firms', 770, 290]];
const LINK = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [2, 6], [6, 7], [4, 7], [3, 7]];
const PAIN = ['Speed', 'Fewer errors', 'Audit trail', 'Short of staff'], BUILD = ['Fill forms in seconds', 'Double-check every field', 'Keep a full audit trail', 'Work overnight, unattended'];
const ASTA = { name: 'Asta', job: 'Founder, wants everything' }, BEN = { name: 'Bento', job: 'Builds the product' }, HAL = { name: 'Halima', job: 'Runs your crews' };
const CREWS = 4;
const world = seed => {
  const r = rng(seed, 'isles'), pains = shuffle(r, [0.95, 0.85, 0.72, 0.6, 0.5, 0.42, 0.34, 0.25]), sizes = shuffle(r, [0.6, 0.7, 0.75, 0.8, 0.9, 1, 1.1, 1.25]), probs = shuffle(r, [0, 0, 1, 1, 2, 2, 3, 3]);
  return { isle: ISLE.map((_, i) => ({ pain: pains[i], size: sizes[i] * 1e6, prob: probs[i] })), tie: LINK.map(() => between(r, 0.25, 1)), rivalAt: 4 + Math.floor(r() * 2) };
};
const ties = (w, i) => LINK.map((l, k) => l.includes(i) ? [l[0] === i ? l[1] : l[0], w.tie[k]] : null).filter(Boolean);
const left = d => CREWS - d.talk.length - d.build.length - Object.values(d.land).reduce((a, b) => a + b, 0);
const arr = (s, w = world(s.seed)) => s.isle.reduce((a, x, i) => a + x.share * w.isle[i].size, 0);
function step(s, d) {
  const w = world(s.seed), r = rng(s.seed, 'i' + s.t), a0 = arr(s, w), old = s.isle.map(x => x.share), by = [], heard = [];
  for (const m of d.build) s.mod[m] = Math.min(3, s.mod[m] + 1);
  for (const [k, n] of Object.entries(d.land)) if (n) {
    const i = +k, x = w.isle[i], me = s.isle[i], said = d.msg[i] ?? 0, hit = said === x.prob;
    const fit = x.pain * (0.35 + 0.65 * s.mod[x.prob] / 3) * (hit ? 1 : 0.35), near = ties(w, i).reduce((a, [j, t]) => a + t * old[j], 0);
    const proof = Math.min(1.8, 0.3 + 1.5 * old[i] + 2.2 * near), gain = (1 - me.share) * fit * proof * Math.pow(n, 1.25) * 0.105 * Math.exp(bell(r) * 0.12) * (s.rival === i ? 0.6 : 1);
    me.share += gain; me.last = s.t; me.hit = hit; by.push({ i, n, gain, hit, near: near > 0.12 });
  }
  s.isle.forEach((me, i) => { const x = w.isle[i], idle = me.last !== s.t; if (me.share > 0.3) me.share += me.share * (1 - me.share) * 0.1 * x.pain; else if (idle) me.share *= 0.78; });
  for (const i of d.talk) { const me = s.isle[i], x = w.isle[i]; me.talks++; const sure = me.talks > 1; me.pain = sure ? Math.round(x.pain * 10) : clamp(Math.round(x.pain * 10 + bell(r) * 1.3), 1, 10); me.prob = sure || r() < 0.78 ? x.prob : Math.floor(r() * 4); if (sure) me.ties = 1; heard.push(i); }
  if (s.t === w.rivalAt) { const open = s.isle.map((me, i) => [me.share, i]).filter(z => z[0] < 0.3).sort((a, b) => w.isle[b[1]].size * w.isle[b[1]].pain - w.isle[a[1]].size * w.isle[a[1]].pain)[0]; if (open) s.rival = open[1]; }
  const now = arr(s, w), add = now - a0;
  if (d.call != null) s.calls.push(Math.round(100 * clamp(1 - Math.abs(d.call - Math.max(add, 0)) / Math.max(Math.max(add, 0) * 0.7, 6e4), 0, 1)));
  s.log.push({ add, by, heard, built: d.build.slice(), call: d.call, lost: s.isle.map((me, i) => old[i] - me.share).filter(x => x > 0.005).length });
  s.hist.push(now); s.t++;
}
const blank = () => ({ talk: [], build: [], land: {}, msg: {} });
// Bots work from interviews only, like a player.
const know = s => s.isle.map((x, i) => ({ i, ...x })).filter(x => x.talks);
const target = (s, first) => { const k = know(s).filter(x => x.share < 0.62).sort((a, b) => first(b) - first(a)); return k[0]; };
function focus(s, first, hop) {
  const d = blank(), n = s.t * 2;
  if (s.t < 2) { d.talk = [[0, 1, 2, 6], [3, 7, 4, 5]][s.t]; return step(s, d); }
  let g = s.isle[s.at] && (s.isle[s.at].share < 0.6 || !hop) ? { i: s.at, ...s.isle[s.at] } : target(s, x => first(x) + (hop ? LINK.reduce((a, l) => a + (l.includes(x.i) ? s.isle[l[0] === x.i ? l[1] : l[0]].share * 5 : 0), 0) : 0));
  if (!g) g = { i: 0, ...s.isle[0] };
  s.at = g.i; const b = s.mod[g.prob] < 3 ? Math.min(3 - s.mod[g.prob], s.t === 2 ? 2 : 1) : 0;
  for (let k = 0; k < b; k++) d.build.push(g.prob);
  d.land[g.i] = CREWS - b; d.msg[g.i] = g.prob; step(s, d);
}
function map(s, d, w, live) {
  return `<svg viewBox="0 0 1100 390" ${live ? 'role="group" aria-label="Map of eight islands"' : 'aria-hidden="true"'}>${Art.sea(1100, 400)}
  ${LINK.map(([a, b]) => `<path d="M${ISLE[a][1]} ${ISLE[a][2] + 8}L${ISLE[b][1]} ${ISLE[b][2] + 8}" stroke="#e8fbf5" stroke-dasharray="1 10" stroke-linecap="round" stroke-width="4" opacity=".75"/>`).join('')}
  ${ISLE.map(([name, x, y], i) => { const me = s.isle[i], z = 0.72 + w.isle[i].size / 3.6e6, crew = d ? d.land[i] || 0 : 0; return `<g transform="translate(${x} ${y + 6})" ${live ? `data-x="do" data-n="at" data-v="${i}" class="isle" tabindex="0" role="button" aria-pressed="${d.at === i}" aria-label="${name}, ${pct(me.share)} won"` : ''}><g transform="scale(${z.toFixed(2)})">${Art.island(i, me.share, live && d.at === i, s.rival === i)}</g><text y="${(40 * z + 24).toFixed(0)}" text-anchor="middle" font-size="20" font-weight="600" font-family="${Art.F}" fill="#fff" stroke="#084a5a" stroke-width="5" paint-order="stroke">${name}${me.share > 0.005 ? ' ' + pct(me.share) : ''}</text>${Array.from({ length: crew }, (_, k) => Art.boat(64 * z + k * 30, -8 + k * 12, 0.72)).join('')}</g>`; }).join('')}</svg>`;
}
Games.beach = {
  id: 'beach', name: 'Beachhead', theory: 'Win one small market first, or sell to everyone?', blurb: 'Eight islands of customers and only four crews. Find who hurts most, build for them, land, then hop to the neighbors.', company: 'Oarlock', mins: 12,
  turns: 10, unit: 'Sprint', left: 'before the season ends', world, step, floor: 3e5, usual: 'Everywhere at once', strong: 'Ask, focus, then hop', when: t => `Sprint ${t + 1}`,
  init: seed => ({ v: 1, seed, t: 0, isle: ISLE.map(() => ({ share: 0, talks: 0, last: -1 })), mod: [0, 0, 0, 0], rival: null, at: null, calls: [], log: [], hist: [0] }),
  draft: (s, o) => ({ ...blank(), msg: o ? o.msg : {}, at: o ? o.at : 0, call: Math.round(Math.max(s.log.length ? s.log[s.log.length - 1].add : 0, 0) / 1e4) * 1e4 }),
  worth: s => arr(s), worthNote: 'Yearly revenue at the end: the share you won on each island times what that island spends.',
  bots: { 'Everywhere at once': s => { const d = blank(), o = s.t % 2 ? [1, 3, 5, 7] : [0, 2, 4, 6]; if (s.t < 2) d.talk = o; else if (s.t < 4) d.build = [0, 1, 2, 3]; else for (const i of o) { d.land[i] = 1; d.msg[i] = s.isle[i].prob; } step(s, d); }, 'Biggest island only': s => { if (s.at == null) s.at = world(s.seed).isle.map((x, i) => [x.size, i]).sort((a, b) => b[0] - a[0])[0][1]; const d = blank(), me = s.isle[s.at]; if (!me.talks) { d.talk = [s.at]; } const b = me.talks ? Math.min(1, 3 - s.mod[me.prob]) : 0; if (b) d.build.push(me.prob); d.land[s.at] = CREWS - b - d.talk.length; d.msg[s.at] = me.prob ?? 0; step(s, d); }, 'Ask, then stay on one': s => focus(s, x => x.pain, false), 'Ask, focus, then hop': s => focus(s, x => x.pain, true) },
  stats: s => [['Yearly revenue (ARR)', money(arr(s))], ['Islands with a foothold', s.isle.filter(x => x.share > 0.3).length + ' of 8'], ['Crews each sprint', String(CREWS)], ['Product built', s.mod.reduce((a, b) => a + b, 0) + ' of 12']],
  prologue: [
    s => ['Everybody hates forms', `<p>Oarlock makes an AI agent that fills in forms. Any form. This is the problem. Dentists have forms. Freight firms have forms. Schools appear to be made of forms.</p>${Kit.say(ASTA, 'So our market is everyone! I have already ordered the banner.')}${Kit.say(HAL, 'I have four crews. Everyone is a lot of people.')}<p>You are the new head of launch. You have one season to turn a clever demo into a business.</p>`, 'Unroll the chart'],
    s => ['Eight islands, four crews', `<p>Each kind of customer is an island. Some are big. Some are in real pain. They are rarely the same ones. Dotted lines show which islands gossip with each other.</p>${Kit.say(BEN, 'I can build for speed, accuracy, audits or night shifts. Not all of them this month. Please go and ask people first.')}<ul class="facts"><li><b>4</b> crews each sprint. A crew can <b>talk</b> to an island, <b>build</b> part of the product, or <b>land</b> and sell.</li><li><b>30%</b> of an island is a foothold. Above it, customers start telling each other. Below it, an island you ignore forgets you.</li><li><b>10</b> sprints, and a rival boat is out there somewhere.</li></ul><p><b>Your mission:</b> end the season with as much yearly revenue as you can.</p>`, 'Push off']
  ],
  beat: s => ({ 1: Kit.say(HAL, 'The crews are back. They would like it known that they talked to people and nobody bit them.'), 3: arr(s) < 1e4 ? Kit.say(ASTA, 'Three sprints and no revenue. I have moved the banner to where you can see it.') : Kit.say(ASTA, 'A real customer! They sent a photo of an empty in-tray. I cried a bit.'), 6: s.rival != null ? Kit.say(HAL, `There is a rival flag on ${ISLE[s.rival][0]}. A rival got there. Landing is harder for us now, unless the neighbors speak up.`) : Kit.say(HAL, 'The rival boat sailed right past. Every shore it tried already knew us.'), 8: Kit.say(BEN, 'Two sprints left. Whatever I build now, somebody has to sell it by Friday.') }[s.t] || ''),
  hints: ['Size is painted on the map. Pain is not. You have to go and ask.', 'One conversation can mislead. A second one settles it, and shows which neighbors they listen to.', 'Four crews on one beach do more than four times what one does.', 'Selling before the product fits is possible, and slow.', 'Islands that share a problem share the thing you built for it.', 'Footholds under 30% wash away when nobody visits.'],
  scoring: '60% results: your final revenue against two strategies in this same market. 50 matches a team that goes everywhere at once, 100 matches one that asks, focuses and then hops. 40% calls: how close you were on new revenue each sprint. More than 70% off earns nothing, though a miss of a few thousand dollars is always forgiven.',
  real: [['Win one niche, then use it to win the next', 'The bowling-alley idea in Geoffrey Moore\'s books Crossing the Chasm and Inside the Tornado. A strategy argument, not a measured law'], ['Island sizes, pain, gossip and crew strength', 'Invented, and tuned so that focus usually wins. The end screen shows how often it does not']],
  acts: {
    at: (s, d, v) => { d.at = +v; }, talk: (s, d) => { if (left(d) > 0 && !d.talk.includes(d.at)) d.talk.push(d.at); }, land: (s, d) => { if (left(d) > 0) d.land[d.at] = (d.land[d.at] || 0) + 1; },
    build: (s, d, v) => { if (left(d) > 0 && s.mod[v] + d.build.filter(x => x === +v).length < 3) d.build.push(+v); }, clear: (s, d) => { d.talk = []; d.build = []; d.land = {}; }
  },
  play(s, d) {
    const w = world(s.seed), n = left(d), i = d.at, me = s.isle[i], l = s.log[s.log.length - 1], sz = w.isle[i].size, near = ties(w, i);
    return Kit.head(`Sprint ${s.t + 1} of 10: send your crews`, 'Tap an island to see what you know about it. Your orange flag grows as you win it. Then decide what each of your four crews does.') +
      `<div class="board">${map(s, d, w, true)}</div>` + Kit.two(
      `<h3>${ISLE[i][0]}</h3><p>The whole island spends about <b>${money(sz)}</b> a year. You have won <b>${pct(me.share)}</b>.${s.rival === i ? ' A rival is here, so landing is harder.' : ''}</p><p>${me.talks ? `Pain: <b>${me.pain} of 10</b>. What hurts: <b>${PAIN[me.prob].toLowerCase()}</b>. ${me.talks > 1 ? 'You are sure of this.' : 'One conversation, so it may be off.'}` : 'Nobody has asked them anything yet.'}</p><p>${me.ties ? 'Listens to ' + near.map(([j, t]) => `${ISLE[j][0].toLowerCase()} (${t > 0.7 ? 'a lot' : t > 0.45 ? 'somewhat' : 'barely'})`).join(', ') + '.' : `Gossips with ${near.map(([j]) => ISLE[j][0].toLowerCase()).join(', ')}.`}</p>
      <fieldset><legend>If you land here, lead with</legend>${Kit.opts('msg.' + i, PAIN.map((p, k) => [k, p]), d.msg[i] ?? 0)}</fieldset><div class="row">${Kit.act('talk', d.talk.includes(i) ? 'Crew will talk' : 'Send a crew to talk', '', !n || d.talk.includes(i) || me.talks > 1)}${Kit.act('land', `Land a crew${d.land[i] ? ` (${d.land[i]} going)` : ''}`, '', !n)}</div>
      <h3 class="gap">Build the product</h3>${BUILD.map((b, k) => { const q = d.build.filter(x => x === k).length; return `<div class="deal"><div><b>${b}</b><p class="note">For: ${PAIN[k].toLowerCase()}. ${s.mod[k]} of 3 built${q ? `, ${q} under way` : ''}.</p></div>${Kit.act('build', 'Build', k, !n || s.mod[k] + q > 2)}</div>`; }).join('')}`,
      `<h3>This sprint</h3><p>Crews left: <b>${n}</b> of 4.</p><ul>${d.talk.map(x => `<li>Talk to ${ISLE[x][0].toLowerCase()}</li>`).join('')}${d.build.map(x => `<li>Build: ${BUILD[x].toLowerCase()}</li>`).join('')}${Object.entries(d.land).filter(x => x[1]).map(([x, c]) => `<li>${c} ${c === 1 ? 'crew lands' : 'crews land'} at ${ISLE[x][0].toLowerCase()}, leading with ${PAIN[d.msg[x] ?? 0].toLowerCase()}</li>`).join('')}</ul>${n < 4 ? `<div class="row" style="margin-top:10px">${Kit.act('clear', 'Clear orders')}</div>` : ''}` +
      Kit.call(Kit.slider('call', 'New revenue won this sprint', 'Zero is a fair answer when nobody lands', 0, 12e5, 1e4, d.call, 'money')) + Kit.go(n ? `${n} ${n === 1 ? 'crew is' : 'crews are'} still idle` : 'Run the sprint', n > 0) +
      (l ? `<h3 class="gap">Last sprint</h3><ul>${l.by.map(b => `<li>${ISLE[b.i][0]}: won ${(b.gain * 100).toFixed(1)}% more. ${b.hit ? 'The message landed.' : 'The message did not interest them.'}${b.near ? ' The neighbors helped.' : ''}</li>`).join('')}${l.heard.map(x => `<li>${ISLE[x][0]} told you what hurts.</li>`).join('')}${l.built.map(x => `<li>Built: ${BUILD[x].toLowerCase()}.</li>`).join('')}${l.lost ? `<li>${l.lost} ${l.lost === 1 ? 'island' : 'islands'} started to forget you.</li>` : ''}</ul><p class="gap">You called <b>${money(l.call)}</b>. Actual: <b>${money(l.add)}</b>.</p>` : '') + Kit.trend(s.hist, 'ARR so far'));
  },
  ending: s => Kit.say(ASTA, s.score.outcome >= 75 ? 'I returned the banner. We had a smaller one made. It names an actual customer.' : s.score.outcome >= 45 ? 'We are known on a couple of beaches. It is a start. I kept the banner.' : 'Everyone has heard of us. Nobody can say from where.') + Kit.say(HAL, 'The crews would like next season to begin with a nap.'),
  callRows: s => s.log.map((l, i) => [`Sprint ${i + 1}`, money(l.call), money(l.add), s.calls[i]]),
  reveal(s) { const w = world(s.seed); return `<h3 class="gap">What was true on every island</h3>${Kit.table(['Island', 'Spends', 'Pain', 'What hurt', 'You won'], w.isle.map((x, i) => [ISLE[i][0], money(x.size), Math.round(x.pain * 10) + ' of 10', PAIN[x.prob], `<b>${pct(s.isle[i].share)}</b>`]))}`; },
  art: s => { const w = world(s ? s.seed : 7), t = s || { isle: ISLE.map((_, i) => ({ share: [0, 0.2, 0.7, 0.45, 0, 0, 0.35, 0][i] })), rival: 4 }; return `<svg x="0" y="0" width="1200" height="420" viewBox="0 0 1100 380" preserveAspectRatio="xMidYMid slice">${map(t, { land: { 2: 2, 6: 1 } }, w, false).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`; }, noHero: true
};
}
