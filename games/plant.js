// Pick or Plant: brand against demand, with a dashboard that credits the wrong channel.
{
const { clamp, rng, between, bell, shuffle, money, pct, retention, DEFAULTS } = Kit;
const CH = { search: ['Search ads', 'Picks buyers who are already looking'], social: ['Social ads', 'Picks some buyers, plants a little memory'], abm: ['Account outreach', 'Hand-picked firms. Results land one quarter later'], content: ['Articles and guides', 'Plants. Hardly shows on the dashboard'], events: ['Events and podcasts', 'Plants quickly, picks a few'], care: ['Customer care', 'Fewer customers leave'] };
const KEYS = Object.keys(CH);
const NEWS = [
  { t: 'A funded rival is bidding on your search words. Search works 35% less well this quarter.', k: 'search', x: 0.65 },
  { t: 'AI assistants are quoting your guides. Articles plant 60% more this quarter.', k: 'content', x: 1.6 },
  { t: 'The big accounting fair is this quarter. Events plant 60% more.', k: 'events', x: 1.6 },
  { t: 'The social network changed its feed. Social ads work 30% less well this quarter.', k: 'social', x: 0.7 }
];
const LILA = { name: 'Lila', job: 'Founder' }, ODD = { name: 'Oddvar', job: 'Finance' }, MIKA = { name: 'Mika', job: 'Runs the dashboard' };
const world = seed => { const r = rng(seed, 'plant'), eff = {}; for (const k of KEYS) eff[k] = between(r, 0.72, 1.28); return { eff, fade: between(r, 0.07, 0.15), news: [null, null, ...shuffle(r, NEWS).slice(0, 3).flatMap(n => [n, null]), null, null] }; };
const sat = (x, half) => x / (x + half);
const team = s => 170e3 + s.arr * 0.07;
function parts(s, mix, r) { // what each channel truly does this quarter
  const w = world(s.seed), n = w.news[s.t], f = k => w.eff[k] * (n && n.k === k ? n.x : 1), luck = () => Math.exp(bell(r) * 0.08);
  const lift = 0.5 + 1.1 * s.aware / 100;
  return {
    pick: { search: 140e3 * f('search') * sat(mix.search, 90e3) * lift * luck(), social: 80e3 * f('social') * sat(mix.social, 120e3) * lift * luck(), abm: s.later * lift * luck(), events: 30e3 * f('events') * sat(mix.events, 90e3) * lift * luck() },
    own: 480e3 * Math.pow(s.aware / 100, 1.15) * luck(),
    plant: { social: mix.social * 0.3 * f('social'), content: mix.content * 0.95 * f('content'), events: mix.events * 0.85 * f('events') }, fade: w.fade
  };
}
function step(s, d) {
  const mix = d.mix, r = rng(s.seed, 'q' + s.t), p = parts(s, mix, r), w = world(s.seed);
  const found = p.pick.search + p.pick.social + p.pick.abm + p.pick.events, add = found + p.own;
  const planted = Object.values(p.plant).reduce((a, b) => a + b, 0), before = s.arr;
  const lost = s.arr * (1 - Math.pow(retention(DEFAULTS, 120), 0.25)) * (1 - 0.5 * sat(mix.care, 70e3) * w.eff.care);
  // Last click: people who came because they remembered you get credited to the ad they clicked on the way in.
  const board = { search: p.pick.search + p.own * 0.55 + p.pick.abm * 0.3, social: p.pick.social + p.own * 0.2, abm: p.pick.abm * 0.7, content: p.own * 0.06, events: p.pick.events * 0.6, direct: p.own * 0.19 + p.pick.events * 0.4 };
  const gain = (100 - s.aware) * 0.3 * planted / (planted + 230e3), a0 = s.aware;
  s.aware = clamp(s.aware * (1 - p.fade) + gain, 0, 100);
  s.later = 175e3 * w.eff.abm * sat(mix.abm, 130e3);
  const spend = KEYS.reduce((a, k) => a + mix[k], 0) + (d.test !== 'none' ? 40e3 : 0);
  s.arr += add - lost; s.cash += before / 4 * DEFAULTS.margin - team(s) - spend;
  let saved = 0; while (s.cash < 0) { s.cash += 1e6; s.saves++; saved++; }
  let test = null;
  if (d.test !== 'none') { const k = d.test, noise = Math.exp(bell(r) * 0.12); test = { k, picked: k === 'care' ? 0 : (k === 'abm' ? s.later : p.pick[k] || 0) * noise, planted: (planted ? (p.plant[k] || 0) / planted : 0) * gain * noise, kept: k === 'care' ? 0.5 * sat(mix.care, 70e3) * w.eff.care * lost : 0, shown: board[k] || 0, spend: mix[k] }; s.tests.push({ t: s.t, ...test }); }
  if (d.call != null) s.calls.push(Kit.callPoints(d.call, add, 0.4));
  s.log.push({ mix: { ...mix }, add, lost, board, test, own: p.own, found, spend, call: d.call, arr: s.arr, aware: s.aware, a0, saved });
  s.hist.push(s.arr); s.t++;
}
const M = (search, social, abm, content, events, care) => ({ mix: { search: search * 1e3, social: social * 1e3, abm: abm * 1e3, content: content * 1e3, events: events * 1e3, care: care * 1e3 }, test: 'none' });
Games.plant = {
  id: 'plant', name: 'Pick or Plant', theory: 'Brand or demand: who really brings the buyers?', blurb: 'Split a budget between harvesting buyers now and growing the ones who come later. Your dashboard is lying a little.', company: 'Plumb', mins: 15,
  turns: 10, unit: 'Quarter', left: 'to grow Plumb', world, step, floor: 6e5, usual: 'Follow the dashboard', strong: 'Plant first, pick later',
  when: t => `Year ${Math.floor(t / 4) + 1}, quarter ${t % 4 + 1}`, years: 4,
  init: seed => ({ v: 1, seed, t: 0, arr: 7e5, cash: 3.6e6, aware: 12, later: 4e4, saves: 0, calls: [], log: [], tests: [], hist: [7e5] }),
  draft: (s, o) => ({ mix: o ? o.mix : { search: 160e3, social: 70e3, abm: 40e3, content: 0, events: 0, care: 10e3 }, test: 'none', call: Math.round((s.log.length ? s.log[s.log.length - 1].add : 12e4) / 5e3) * 5e3 }),
  worth: s => 3 * s.arr + s.cash - 1.5e6 * s.saves, worthNote: '3 x ARR plus money in the bank, minus $1.5M for each investor rescue. The multiple is a scoring rule, not a valuation.',
  bots: { 'Follow the dashboard': s => { const l = s.log[s.log.length - 1], b = l ? l.board : { search: 3, social: 2, abm: 2, content: 0.2, events: 0.3 }, ks = ['search', 'social', 'abm', 'content', 'events'], t = ks.reduce((a, k) => a + b[k], 0), mix = { care: 30e3 }; for (const k of ks) mix[k] = 260e3 * b[k] / t; step(s, { mix, test: 'none' }); }, 'Plant only': s => step(s, M(0, 0, 0, 150, 110, 30)), 'Even split': s => step(s, M(48, 48, 48, 48, 48, 48)), 'Plant first, pick later': s => step(s, s.t < 6 ? M(50, 0, 30, 110, 90, 60) : s.t < 8 ? M(70, 0, 60, 60, 40, 70) : M(80, 20, s.t < 9 ? 60 : 0, 0, 0, 80)) },
  stats: s => [['Yearly revenue (ARR)', money(s.arr)], ['In the bank', money(s.cash)], ['Buyers who remember you', Math.round(s.aware) + ' in 100'], ['Team cost a quarter', money(team(s))]],
  prologue: [
    s => ['The orchard', `<p>Plumb makes an AI bookkeeper for small firms. It reads receipts, files them, and quietly fixes the thing you did in March. You have just been hired to run marketing.</p><p>On your first morning the founder, Lila, walks you to the window. There is an old orchard behind the office.</p>${Kit.say(LILA, 'My grandfather had two jobs out there. Picking, and planting. Everyone clapped for the picking.')}<p>Marketing has the same two jobs. Search ads and outreach <b>pick</b> buyers who are ready today. Articles, events and podcasts <b>plant</b>: they make people remember you, so that they come to you when they are finally ready. Most buyers are not ready today.</p>`, 'Meet the numbers'],
    s => ['The dashboard has opinions', `${Kit.say(MIKA, 'Good news, the dashboard shows exactly what works. Search ads! It is nearly always search ads.')}${Kit.say(ODD, 'Then why did we ever pay for a podcast? I cancelled it. You are welcome.')}<p>The budget you inherit follows the dashboard: nearly all of it goes on ads.</p><ul class="facts"><li><b>${money(s.arr)}</b> in yearly subscription revenue, called ARR.</li><li><b>39%</b> of it leaves in a normal year unless you look after customers.</li><li><b>12 in 100</b> possible buyers remember that Plumb exists.</li><li><b>${money(s.cash)}</b> in the bank. If it runs out, your investors step in to save you, but it costs you points.</li></ul><p><b>Your mission:</b> ten quarters. Build the most valuable company you can. The dashboard credits the last thing a buyer clicked. Whether that is the thing that brought them is for you to find out.</p>`, 'Set the first budget']
  ],
  beat: s => ({ 1: Kit.say(MIKA, 'First report is in. Search wins again. I made it a little trophy.'), 3: s.aware > 25 ? Kit.say(LILA, 'Two people at dinner had heard of us. I did not even bring it up.') : Kit.say(LILA, 'I met forty accountants last night. Not one had heard of us.'), 5: Kit.say(ODD, s.cash < 1.5e6 ? 'I have started turning the lights off myself.' : 'Halfway. The bank account looks alive. Please keep it that way.'), 8: Kit.say(LILA, 'Two quarters left. My grandfather never planted a tree in his last autumn. He did water them, though.') }[s.t] || ''),
  hints: ['The dashboard counts the last click. Ask what made the person search for you in the first place.', 'Memory fades every quarter, faster in some markets. Watch what happens when you stop planting.', 'Each channel weakens as you pour more in. The tenth dollar buys less than the first.', 'A hold-out test pauses one channel for some buyers and compares. It costs $40K and tells you what the dashboard cannot.', 'Planting pays late. Count the quarters you have left.', 'Customer care never shows up as new revenue. Look at revenue lost.'],
  scoring: '60% results: your company against two strategies in this same market. 50 matches a team that follows its dashboard, 100 matches one that plants first and picks later. 40% calls: how close you were on new ARR. More than 40% off earns nothing.',
  real: [['Most buyers are not ready to buy at any one time', '<a href="https://business.linkedin.com/advertise/resources/b2b-institute/b2b-research/trends/95-5-rule">The 95:5 rule</a>, John Dawes, Ehrenberg-Bass Institute. A mental model, not an exact share'], ['A mix of brand and demand beats either alone', '<a href="https://business.linkedin.com/advertise/resources/b2b-institute/marketing-as-growth">Binet and Field for the B2B Institute</a>, 2019: roughly 46% brand, 54% activation in B2B'], ['Revenue that leaves each year', '<a href="https://chartmogul.com/reports/saas-retention-the-ai-churn-wave/">ChartMogul, December 2025</a>: AI products at $50 to $249 a month keep 61%'], ['Channel strengths, fading and last-click shares', 'Invented']],
  live: (s, d) => { const t = KEYS.reduce((a, k) => a + d.mix[k], 0) + (d.test !== 'none' ? 40e3 : 0), burn = t + team(s) - s.arr / 4 * DEFAULTS.margin; return { 'g-tot': money(t), 'g-left': burn <= 0 ? 'indefinitely' : Math.max(0, s.cash / burn).toFixed(1) + ' quarters' }; },
  play(s, d) {
    const l = s.log[s.log.length - 1], n = world(s.seed).news[s.t], T = l && l.test;
    return Kit.head(`Quarter ${s.t + 1} of 10: pick or plant?`, 'Set the budget. The dashboard on the other side shows which ad got the last click. It does not show why the buyer came.') + Kit.two(
      Kit.news(n && n.t) + ['search', 'social', 'abm', 'content', 'events', 'care'].map(k => Kit.slider('mix.' + k, ...CH[k], 0, 25e4, 1e4, d.mix[k], 'money')).join('') +
      `<fieldset class="gap"><legend>Hold-out test, $40K</legend>${Kit.opts('test', [['none', 'No test'], ...KEYS.map(k => [k, CH[k][0]])], d.test)}</fieldset><p>Total <b id="g-tot"></b>, plus <b>${money(team(s))}</b> for the team. At this pace the bank lasts <b id="g-left"></b>.</p>` +
      Kit.call(Kit.slider('call', 'New ARR this quarter', '', 0, 6e5, 5e3, d.call, 'money')) + Kit.go('Run the quarter'),
      (l ? `<h3>The dashboard, last quarter</h3>${Kit.bars([...['search', 'social', 'abm', 'content', 'events'].map(k => [CH[k][0], l.board[k]]), ['No click recorded', l.board.direct]])}<p class="note">New ARR by last click.</p><h3 class="gap">What moved</h3>${Kit.bars([['New ARR', l.add], ['ARR lost', -l.lost], ['Spend', -l.spend]])}<p class="gap">You called <b>${money(l.call)}</b> of new ARR. Actual: <b>${money(l.add)}</b>. Buyers who remember you went from ${Math.round(l.a0)} to <b>${Math.round(l.aware)}</b> in 100.</p>${l.saved ? '<p class="news">The bank hit zero. Your investors stepped in to save you, and it counts against your score.</p>' : ''}${T ? `<div class="retake"><b>Hold-out result: ${CH[T.k][0]}.</b> On ${money(T.spend)} it truly brought in ${T.k === 'care' ? `${money(T.kept)} of revenue that would have left` : `${money(T.picked)} of new ARR${T.k === 'abm' ? ', landing next quarter' : ''} and planted ${T.planted.toFixed(1)} points of memory`}. The dashboard credited it with ${money(T.shown)}.</div>` : ''}` : `<h3>The dashboard</h3><p>Empty until your first quarter closes.</p>`) + Kit.trend(s.hist, 'ARR so far'));
  },
  ending: s => Kit.say(LILA, s.score.outcome >= 75 ? 'You planted, you waited, and you picked. Grandfather would have pretended not to be impressed.' : s.score.outcome >= 45 ? 'A decent harvest. I keep wondering what would have grown with a little more patience, or a little more hurry.' : 'It was a hard season. The trees do not take it personally.') + Kit.say(ODD, s.saves ? `We were rescued ${s.saves === 1 ? 'once' : s.saves + ' times'}. I framed the letter.` : 'We never ran out of money. I would like that on my headstone.'),
  callRows: s => s.log.map((l, i) => [`Quarter ${i + 1}`, money(l.call), money(l.add), s.calls[i]]),
  reveal(s) {
    const w = world(s.seed), t = k => s.log.reduce((a, l) => a + l[k], 0), b = k => s.log.reduce((a, l) => a + l.board[k], 0);
    return Kit.two(`<h3>What really brought new revenue</h3>${Kit.bars([['Came because they remembered you', t('own'), 1], ['Found by ads and outreach', t('found')]])}<p class="note">All ten quarters. The dashboard gave search ${money(b('search'))} and articles ${money(b('content'))}.</p>`, `<h3>Hidden channel strength</h3>${Kit.bars(KEYS.map(k => [CH[k][0], w.eff[k]]), v => v.toFixed(2) + 'x')}<p class="note">1.00x is average. In this market, memory faded ${pct(w.fade)} a quarter.</p>`);
  },
  art: s => Art.plant(s)
};
}
