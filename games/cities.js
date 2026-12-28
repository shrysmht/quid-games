// Territory Bet: build your own forecasting formula, then pay for what it says.
{
const { clamp, rng, between, bell, shuffle, money } = Kit;
const NAMES = [['Port Ansel', 18, 20], ['Merrow', 30, 14], ['Calla Bay', 42, 22], ['Dunmarsh', 24, 34], ['Osprey Key', 60, 88], ['Lantern', 53, 18], ['Tupelo', 63, 26], ['Brackwater', 50, 34], ['Heron Point', 72, 34], ['Saltgrass', 57, 44], ['Fennimore', 47, 52], ['Palm Verity', 77, 47], ['Indigo', 63, 54], ['Marisol', 52, 64], ['Cutler', 71, 60], ['Sandrift', 80, 62], ['Bellhaven', 60, 70], ['Gulliver', 73, 73], ['Coral Gate', 81, 77], ['Mossy Head', 36, 28], ['Tamarind', 66, 80], ['Kingfisher', 68, 44], ['Alder Springs', 57, 28], ['Cape Doyle', 86, 56]];
const SIG = ['Local shops', 'Missed-call complaints', 'Wages', 'Web searches', 'Rival coverage', 'Population', 'Social buzz'];
const COST = 350e3, PICK = 3, UNIT = 1e4;
const VERA = { name: 'Vera', job: 'Founder, former plumber' }, GIL = { name: 'Gil', job: 'Loves a trend' }, NOA = { name: 'Noa', job: 'Analyst for hire' };
const cache = {};
function world(seed) {
  if (cache[seed]) return cache[seed];
  const r = rng(seed, 'bet'), top = shuffle(r, [6.5, 4.2, 2.2]), w = [top[0], top[1], top[2], between(r, 0.3, 1.4), -between(r, 2, 4), 0, 0], order = shuffle(r, NAMES.map((_, i) => i)), first = order.slice(0, 8);
  const cities = NAMES.map(([name, x, y], i) => {
    const sig = SIG.map(() => Math.round(between(r, 1, 10)));
    sig[5] = clamp(Math.round(sig[0] * 0.75 + between(r, 0, 3.5)), 1, 10); // people and shops go together, so population looks useful
    const base = -14 + sig.reduce((a, v, k) => a + v * w[k], 0), luck = bell(r) * 12;
    return { i, name, x, y, sig, base, luck, old: first.includes(i) };
  });
  return cache[seed] = { w, cities, shift: 2, extra: -between(r, 2, 3.2) };
}
const truth = (w, c, t) => Math.round(clamp(c.base + c.luck + (t >= w.shift ? w.extra * (c.sig[4] - 3) : 0), 2, 130)) * UNIT;
const predict = (m, sig) => Math.max(0, Math.round(m.base + sig.reduce((a, v, k) => a + v * m.w[k], 0))) * UNIT;
const known = s => { const w = world(s.seed); return w.cities.filter(c => c.old || s.open[c.i]).map(c => ({ c, rev: s.open[c.i] ? s.open[c.i].rev : truth(w, c, 0) })); };
// Least squares on the chosen signals. A tiny ridge keeps it solvable; with many signals and few cities it fits noise, as in life.
function fit(rows, ks, ridge = 1e-3) {
  const X = rows.map(r => [1, ...ks.map(k => r.c.sig[k])]), y = rows.map(r => r.rev / UNIT), n = ks.length + 1, A = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => j < n ? X.reduce((a, x) => a + x[i] * x[j], 0) + (i === j ? (i ? ridge : 1e-6) : 0) : X.reduce((a, x, q) => a + x[i] * y[q], 0)));
  for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; for (let k = 0; k < n; k++) if (k !== i) { const f = A[k][i] / (A[i][i] || 1e-9); for (let j = i; j <= n; j++) A[k][j] -= f * A[i][j]; } }
  const b = A.map((row, i) => row[n] / (row[i] || 1e-9)), w = SIG.map(() => 0); ks.forEach((k, i) => { w[k] = b[i + 1]; }); return { base: b[0], w };
}
const miss = (m, rows) => Kit.mean(rows.map(r => Math.abs(predict(m, r.c.sig) - r.rev)));
function step(s, d) {
  const w = world(s.seed), by = d.pick.map(i => ({ i, call: predict(d.m, w.cities[i].sig), rev: truth(w, w.cities[i], s.t) }));
  for (const b of by) { s.open[b.i] = { rev: b.rev, t: s.t }; s.made += b.rev - COST; if (d.count !== false) s.calls.push(Kit.callPoints(b.call, b.rev, 0.6)); }
  if (d.hired) s.made -= 60e3;
  s.log.push({ by, hired: d.hired, model: Kit.clone(d.m) }); s.hist.push(s.made); s.t++;
}
const pickBest = (s, m, n = PICK) => { const w = world(s.seed); return w.cities.filter(c => !c.old && !s.open[c.i]).map(c => [predict(m, c.sig), c.i]).sort((a, b) => b[0] - a[0]).filter(x => x[0] > COST).slice(0, n).map(x => x[1]); };
const useBot = (m, hired) => s => { const k = m(s); step(s, { pick: pickBest(s, k), m: k, hired, count: false }); };
const single = k => { const w = SIG.map(() => 0); w[k] = 11; return () => ({ base: 0, w }); };
Games.cities = {
  id: 'cities', name: 'Territory Bet', theory: 'Which signals really predict demand?', blurb: 'Study the cities you know, build a forecasting formula, then bet real money on new ones.', company: 'Pickup', mins: 12,
  turns: 5, unit: 'Round', left: 'to place your bets', world, step, floor: 5e5, usual: 'Follow the population', strong: 'Four signals that make sense', when: t => `Round ${t + 1}`,
  init: seed => ({ v: 1, seed, t: 0, open: {}, made: 0, calls: [], log: [], hist: [0] }),
  draft: (s, o) => ({ pick: [], m: o ? o.m : { base: 0, w: [5, 0, 0, 0, 0, 0, 0] }, at: null, hired: false }),
  worth: s => s.made, worthNote: 'First-year revenue from the cities you opened, minus $350K for each one and any analyst fees.',
  bots: { 'Chase social buzz': useBot(single(6)), 'Follow the population': useBot(single(5)), 'Use all seven signals': useBot(s => fit(known(s), [0, 1, 2, 3, 4, 5, 6]), true), 'Four signals that make sense': useBot(s => fit(known(s), [0, 1, 2, 4], 6)) },
  stats: s => [['Profit so far', money(s.made)], ['Cities you opened', String(Object.keys(s.open).length)], ['Cities you can learn from', String(8 + Object.keys(s.open).length)], ['Cost to open one', money(COST)]],
  prologue: [
    s => ['The phone keeps ringing', `<p>Pickup is an AI that answers the phone for local shops. The plumber is under a sink, the phone rings, and Pickup books the job. Vera built it because she used to be the plumber.</p>${Kit.say(VERA, 'Eight cities work. Some of them work very well. I could not tell you why, and that is starting to bother me.')}<p>You run expansion. Along the coast there are sixteen more cities, and money to open some of them.</p>`, 'Spread out the map'],
    s => ['Everyone has a theory', `${Kit.say(GIL, 'Go where people are talking about us! Social buzz never lies.')}${Kit.say(NOA, 'I can fit a formula to your eight cities for $60K. It will match them perfectly. You may want to think about why that worries me.')}<ul class="facts"><li><b>7</b> signals for every city, scored 1 to 10. Some matter a lot, some a little, some not at all, and one works against you.</li><li><b>${money(COST)}</b> to open a city. If its first-year revenue is lower than that, you lost money.</li><li><b>5</b> rounds, with up to 3 cities in each. You may open fewer.</li></ul><p><b>Your mission:</b> build a formula that explains the cities you know, then trust it with the ones you do not. Your formula makes the call for each city, so it earns your forecast points too.</p>`, 'Build the formula']
  ],
  beat: s => { const l = s.log[s.log.length - 1]; return s.t === 1 ? Kit.say(VERA, l.by.length ? `First results are in. ${l.by.every(b => b.rev > COST) ? 'Every one of them paid for itself. Do not get used to it.' : 'Not all of them paid for themselves. Good. Now we know something.'}` : 'You opened nothing. My old boss used to say the cheapest job is the one you do not take.') : s.t === 2 ? Kit.say(GIL, 'The rival just dropped its prices everywhere it operates. Anyway, have you seen the buzz in some of these towns?') : s.t === 4 ? Kit.say(NOA, 'Last round. The good cities may be gone. Nobody ever thanks you for leaving money in the bank, but I will.') : ''; },
  hints: ['Find two known cities that look alike except for one signal, then compare their revenue.', 'A formula that fits perfectly may have memorized the past.', 'Some signals travel together. One of them does the work and the other takes the credit.', 'A signal can count against a city.', 'Old cities were measured before the rival changed its prices. Check whether your formula still holds for new ones.', 'You do not have to spend the money.'],
  scoring: '60% results: your profit against two strategies in this same market. 50 matches a team that follows population, 100 matches one that uses four sensible signals. 40% calls: how close your formula was for each city you opened. More than 60% off earns nothing. Opening no cities at all earns no call points.',
  real: [['The idea', 'Inspired by classroom simulations where players forecast revenue by city before entering'], ['Formulas with too many inputs fit the past and miss the future', 'Overfitting, a standard result in statistics. The "all seven signals" strategy pays Noa each round and matches the known cities best, and misses new ones by far more'], ['Cities, signals and revenue', 'Invented']],
  acts: {
    at: (s, d, v) => { d.at = +v; }, pick: (s, d, v) => { const i = +v; d.at = i; d.pick = d.pick.includes(i) ? d.pick.filter(x => x !== i) : [...d.pick, i].slice(0, PICK); },
    hire: (s, d) => { const f = fit(known(s), [0, 1, 2, 3, 4, 5, 6]); d.m = { base: Math.round(clamp(f.base, -60, 60)), w: f.w.map(x => clamp(Math.round(x * 2) / 2, -12, 12)) }; d.hired = true; }
  },
  live(s, d) { // the formula redraws the chart without redrawing the page
    const rows = known(s), W = world(s.seed).cities, out = { 'g-miss': money(miss(d.m, rows)), 'g-plot': plot(s, d) };
    for (const c of W) out['p-' + c.i] = money(predict(d.m, c.sig)); return out;
  },
  play(s, d) {
    const w = world(s.seed), l = s.log[s.log.length - 1], c = d.at != null && w.cities[d.at], is = x => x.old || s.open[x.i], val = x => s.open[x.i] ? s.open[x.i].rev : truth(w, x, 0);
    const rows = w.cities.slice().sort((a, b) => !!is(b) - !!is(a) || (is(a) ? val(b) - val(a) : 0));
    return Kit.head(`Round ${s.t + 1} of 5: place your bets`, 'Solid pins are open and earning. Tune the formula until it explains them, then pick up to three new cities.') + Kit.news(s.t === w.shift ? 'The rival cut its prices everywhere it operates. Cities opened from now on feel its presence more.' : '') + Kit.two(
      `<div class="map tall"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${Art.coast()}</svg>${w.cities.map(x => `<button class="pin ${is(x) ? 'old' : ''}" style="left:${x.x}%;top:${x.y}%" data-x="do" data-n="${is(x) ? 'at' : 'pick'}" data-v="${x.i}" aria-pressed="${d.pick.includes(x.i)}">${x.name}</button>`).join('')}</div>` +
      (c ? `<div class="retake"><b>${c.name}</b>${is(c) ? `, earning <b>${money(val(c))}</b> a year` : `. Your formula says <b id="p2">${money(predict(d.m, c.sig))}</b>`}<br><span class="note">${SIG.map((n, k) => `${n} ${c.sig[k]}`).join(', ')}</span></div>` : '<p class="note">Tap a pin to see its signals. Tapping an open spot also picks it.</p>') +
      `<p><b>Picked:</b> ${d.pick.length ? d.pick.map(i => `${w.cities[i].name} (<span id="q-${i}">${money(predict(d.m, w.cities[i].sig))}</span>)`).join(', ') : 'none yet'}. Opening costs ${money(COST)} each.</p>` + Kit.go(d.pick.length ? `Open ${d.pick.length} ${d.pick.length === 1 ? 'city' : 'cities'}` : 'Open nothing this round') +
      (l ? `<h3 class="gap">Last round</h3>${l.by.length ? Kit.table(['City', 'Called', 'Revenue', 'Profit'], l.by.map(b => [w.cities[b.i].name, money(b.call), money(b.rev), `<b>${money(b.rev - COST)}</b>`])) : '<p>You kept your money.</p>'}` : ''),
      `<h3>Your formula</h3><p class="note">What one extra point of a signal adds to yearly revenue, in units of $10K.</p>${SIG.map((n, k) => Kit.slider('m.w.' + k, n, '', -12, 12, 0.5, d.m.w[k], 'w')).join('')}${Kit.slider('m.base', 'Starting point', 'Added to every city', -60, 60, 1, d.m.base, 'w')}<p style="margin-top:12px">On known cities the formula is off by <b id="g-miss"></b> on average.</p><div id="g-plot"></div><p class="note">Each dot is a city you know. On the line, your formula is right. Highlighted dots are ones you opened.</p><div class="row">${Kit.act('hire', d.hired ? 'Analyst has fitted it' : 'Hire Noa to fit all seven, $60K', '', d.hired)}</div>`) +
      `<h3 class="gap">Every city, every signal</h3>${Kit.table(['City', 'Revenue', 'Formula', ...SIG], rows.map(x => [is(x) ? x.name : `<button class="lk" data-x="do" data-n="pick" data-v="${x.i}" aria-pressed="${d.pick.includes(x.i)}">${x.name}</button>`, is(x) ? `<b>${money(val(x))}</b>` : d.pick.includes(x.i) ? '<b>Picked</b>' : '?', `<span id="p-${x.i}"></span>`, ...x.sig]))}`;
  },
  ending: s => Kit.say(VERA, s.score.outcome >= 75 ? 'You found out why. Turns out it was never the thing people were shouting about.' : s.score.outcome >= 45 ? 'Some good calls, some expensive lessons. I have had worse years under a sink.' : 'Well. We now know a great deal about cities we should not be in.') + Kit.say(NOA, 'The next eight cities will be easier. That is the real return on this money.'),
  callRows: s => { let k = 0; const w = world(s.seed); return s.log.flatMap(l => l.by.map(b => [w.cities[b.i].name, money(b.call), money(b.rev), s.calls[k++]])); },
  reveal(s) {
    const w = world(s.seed), last = s.log[s.log.length - 1].model;
    return Kit.two(`<h3>What a point was really worth</h3>${Kit.bars(SIG.map((n, k) => [n, w.w[k] + (k === 4 ? w.extra : 0)]), v => money(v * UNIT))}<p class="note">Highlighted bars work against you. Population is worth nothing: it only looks useful because big cities have more shops. Rivals hurt more after round 2, and that is the figure shown.</p>`, `<h3>What your last formula believed</h3>${Kit.bars(SIG.map((n, k) => [n, last.w[k]]), v => money(v * UNIT))}`) +
      `<h3 class="gap">The sixteen cities you could open</h3><p class="note">The ones you opened are highlighted. Revenue is as of the last round.</p>${Kit.bars(w.cities.filter(c => !c.old).map(c => [c.name, s.open[c.i] ? s.open[c.i].rev : truth(w, c, 4), !!s.open[c.i]]).sort((a, b) => b[1] - a[1]))}`;
  },
  art: () => Art.cities()
};
function plot(s, d) {
  const rows = known(s), M = 1.3e6, X = v => 46 + Math.min(v, M) / M * 330, Y = v => 236 - Math.min(v, M) / M * 220;
  return `<svg viewBox="0 0 390 270" role="img" aria-label="Formula against actual revenue for ${rows.length} cities" style="width:100%;max-width:480px;display:block"><path d="M46 16v220h330" fill="none" stroke="var(--soft)" stroke-width="1.5"/><path d="M46 236 376 16" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="5 5"/>${rows.map(r => `<circle cx="${X(predict(d.m, r.c.sig))}" cy="${Y(r.rev)}" r="6.5" fill="${s.open[r.c.i] ? 'var(--hot)' : 'var(--ink)'}"><title>${r.c.name}: formula ${money(predict(d.m, r.c.sig))}, actual ${money(r.rev)}</title></circle>`).join('')}<g font-size="13" fill="var(--soft)"><text x="376" y="258" text-anchor="end">Formula says, up to $1.3M</text><text x="52" y="14">Actual</text></g></svg>`;
}
}
