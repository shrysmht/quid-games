// Price War: two rivals with hidden temperaments. Does cutting the price pay?
{
const { clamp, rng, between, bell, shuffle, money, pct, retention, DEFAULTS } = Kit;
const NAMES = ['Nibble', 'Grandview'], ANCHOR = [95, 235];
const TYPES = { mirror: ['Mirror', 'Copied your moves, up and down, one quarter later.'], hawk: ['Hawk', 'Cut whenever you cut, and never came back up.'], dove: ['Dove', 'Followed you up and mostly ignored your cuts.'], stoic: ['Stoic', 'Set its own price and paid no attention to you.'] };
const SAY = { none: 'Say nothing', hold: '"Our price is our price"', match: '"We will match anyone"' };
const REN = { name: 'Renske', job: 'Runs sales' }, TOBI = { name: 'Tobias', job: 'Co-founder, watches the costs' }, OLA = { name: 'Ola', job: 'Customer since week one' };
const world = seed => { const r = rng(seed, 'war'), t = shuffle(r, ['mirror', 'hawk', 'dove', 'stoic']); return { types: [t[0], t[1]], sens: between(r, 1.7, 2.7), promo: 2 + Math.floor(r() * 2), chip: 5 + Math.floor(r() * 2) }; };
const cost = (s, t = s.t) => 58 * Math.pow(0.97, t) * (t >= world(s.seed).chip ? 0.75 : 1);
const net = d => d.list * (1 - d.off / 100);
function step(s, d) {
  const w = world(s.seed), r = rng(s.seed, 'w' + s.t), p = net(d), moved = p / s.net - 1, shelf = s.rivals.map((x, i) => i === 0 && s.t === w.promo ? Math.round(x * 0.65) : x);
  // Words count only if the last ones were kept.
  if (s.said === 'hold') s.trust = clamp(s.trust + (Math.abs(moved) < 0.04 && !d.off ? 0.18 : -0.35), 0, 1);
  if (s.said === 'match') s.trust = clamp(s.trust + (p <= s.low * 1.06 ? 0.15 : -0.2), 0, 1);
  s.habit = clamp(s.habit * 0.72 + d.off / 100, 0, 1);
  const pull = (q, x) => Math.exp(q - w.sens * Math.log(x / 140) - 1.5 * Math.max(0, Math.log(x / s.ref)));
  const me = pull(0.5, p) * (1 + 0.9 * d.off / 100) * Math.exp(-1.4 * Math.max(0, s.habit - 0.12 - d.off / 100)), riv = [pull(-0.05, shelf[0]), pull(1.0, shelf[1])], none = 2.2, all = me + riv[0] + riv[1] + none;
  const buyers = 430 * (1 + 0.04 * s.t) * Math.exp(bell(r) * 0.06) * me / all;
  const lost = s.n * (1 - Math.pow(retention(DEFAULTS, s.avg), 0.25)) * 0.8;
  // A quarter of customers renew each quarter. If new buyers pay less, they ask for the same deal.
  const ask = s.avg > p ? 0.3 : 0.12, extra = s.avg < p ? s.n * 0.05 * Math.log(p / s.avg) : 0, kept = Math.max(0, s.n - lost - extra), avg = s.avg + (p - s.avg) * ask;
  s.n = kept + buyers; s.avg = (kept * avg + buyers * p) / s.n;
  const profit = s.n * (s.avg - cost(s)) * 3 - 240e3; s.cash += profit;
  s.ref += 0.3 * ((me * p + riv[0] * shelf[0] + riv[1] * shelf[1]) / (all - none) - s.ref);
  const before = s.rivals.slice(), sure = s.trust > 0.55, first = s.t === 0 && Math.abs(moved) < 0.02;
  s.rivals = s.rivals.map((x, i) => {
    let k = 1; const y = w.types[i];
    if (y === 'mirror') k = 1 + 0.85 * moved;
    if (y === 'hawk') k = moved < -0.03 ? (d.say === 'match' && sure ? 0.97 : 0.85) : 1.005;
    if (y === 'dove') k = moved > 0.02 ? 1 + 0.75 * moved + 0.02 : moved < -0.03 ? 0.98 : d.say === 'hold' && sure ? 1.05 : 1.01;
    if (y === 'stoic') k = 1 + 0.15 * (ANCHOR[i] / x - 1) + bell(r) * 0.03;
    if (y === 'mirror' && d.say === 'hold' && sure && Math.abs(moved) < 0.04) k = 1.03;
    return Math.round(clamp(x * k, ANCHOR[i] * 0.4, ANCHOR[i] * 1.9));
  });
  if (d.guess) s.calls.push(Math.round(Kit.mean(d.guess.map((g, i) => Kit.callPoints(g, s.rivals[i], 0.1)))));
  s.log.push({ p, d: { ...d, guess: d.guess && d.guess.slice() }, buyers, lost: lost + extra, share: { me: me / all, a: riv[0] / all, b: riv[1] / all, none: none / all }, profit, shelf, before, after: s.rivals.slice(), avg: s.avg, moved, margin: s.n * (s.avg - cost(s)) * 12 });
  s.said = d.say; s.net = p; s.low = Math.min(...s.rivals); s.t++; s.hist.push(s.n * (s.avg - cost(s, s.t - 1)) * 12);
}
const plan = (list, off = 0, say = 'none') => ({ list: clamp(Math.round(list), 49, 399), off, say });
Games.price = {
  id: 'price', name: 'Price War', theory: 'Does cutting the price win, or just start a fight?', blurb: 'Three shops, one street. Read two rivals you cannot talk to, and guess how each will react before it does.', company: 'Clausewell', mins: 10,
  turns: 10, unit: 'Quarter', left: 'until the market settles', world, step, floor: 4e5, usual: 'Keep the 20% sale going', strong: 'Hold firm and say so', years: 4, when: t => `Year ${Math.floor(t / 4) + 1}, quarter ${t % 4 + 1}`,
  init: seed => ({ v: 1, seed, t: 0, n: 520, avg: 140, net: 119, ref: 140, habit: 0.2, trust: 0.5, said: 'none', low: 95, rivals: ANCHOR.slice(), cash: 1.2e6, calls: [], log: [], hist: [520 * (140 - 58) * 12] }),
  draft: (s, o) => ({ list: o ? o.list : 149, off: o ? o.off : 20, say: 'none', guess: s.rivals.slice() }),
  worth: s => s.cash + 3 * s.n * (s.avg - cost(s, 9)) * 12, worthNote: 'Money in the bank plus three years of gross profit, which is what is left after running the AI. A scoring rule, not a valuation.',
  bots: { 'Match the cheapest': s => step(s, plan(Math.min(...s.rivals))), 'Keep the 20% sale going': s => step(s, plan(149, 20)), 'Hold firm and say so': s => step(s, plan(149, 0, 'hold')), 'Edge up every quarter': s => step(s, plan(s.t < 2 ? 149 : Math.min(229, 149 * Math.pow(1.07, s.t - 1)), 0, 'none')) },
  stats: s => [['Yearly gross profit', money(s.n * (s.avg - cost(s)) * 12)], ['In the bank', money(s.cash)], ['Customers', Math.round(s.n).toLocaleString('en-US')], ['They pay a month', '$' + Math.round(s.avg)], ['Your word', s.trust > 0.75 ? 'Trusted' : s.trust > 0.45 ? 'Unproven' : 'Doubted']],
  prologue: [
    s => ['Three shops on one street', `<p>Clausewell reads contracts. You upload forty pages, and its AI finds the clause that would have ruined your summer. It costs $149 a month and small law firms love it.</p><p>On the left, there is now a shop called Nibble. It does half as much for $95. On the right stands Grandview, which does more, for $235, with a lobby.</p>${Kit.say(REN, 'I put a 20% off sign in the window last week. Just this once. People love it! Can we do 30?')}${Kit.say(TOBI, 'Every contract we read costs us computing money. "Just this once" is how it starts.')}`, 'Look at the street'],
    s => ['What you know, and what you do not', `<ul class="facts"><li><b>520</b> customers, paying about $140 a month on average, and a 20% off sign in the window.</li><li><b>$58</b> a month is what each one costs you to run. It falls slowly as AI gets cheaper.</li><li><b>2</b> rivals, each with a temperament. One might copy you. One might punish you. One might not care.</li></ul>${Kit.say(OLA, 'I pay full price and I am happy. If I hear my neighbor pays less, I will be calling. Warmly. But calling.')}<p><b>Your mission:</b> ten quarters. End with the most valuable shop, counted in profit rather than customers. Each quarter you set a price, choose whether to discount, and may say something in public. Then guess what your rivals will charge next. Working out their temperaments is the game.</p>`, 'Open the shop']
  ],
  beat: s => { const l = s.log[s.log.length - 1]; return s.t === 1 ? Kit.say(REN, 'Both shops had someone standing across the road, writing down our price. I waved.') : s.t === 4 && s.habit > 0.3 ? Kit.say(OLA, 'A friend told me never to buy from you at full price. "Wait two weeks," they said.') : s.t === 4 ? Kit.say(OLA, 'I recommended you to a friend. I told them the price once and it was still true when they got there.') : s.t === 7 ? Kit.say(TOBI, l && l.profit > 0 ? 'We make money each time someone uses us. I check daily. It is still true.' : 'We are paying people to be our customers. It is a generous hobby.') : ''; },
  hints: ['Change one thing, then watch each rival. Their reaction tells you who they are.', 'A cheap price brings buyers in. It also tells existing customers what to ask for at renewal.', 'Discounts work best the first time. After a while buyers learn to wait for them.', 'Saying something in public only helps if you then do it.', 'A rival on sale may be back to normal next quarter. Not every move needs an answer.', 'Count profit per customer as well as customers.'],
  scoring: '60% results: your shop against two strategies in this same market. 50 matches a shop that never takes down its sale sign, 100 matches one that holds its price and says so in public. 40% calls: how well you guessed each rival\'s next price. More than 10% off earns nothing.',
  real: [['Discounted customers are worth less over time', '<a href="https://paddle.com/blog/saas-discounting-strategy">ProfitWell, on the Paddle blog</a>, reports lifetime value about 30% lower. It sells pricing software, so read it with that in mind'], ['Pricier plans keep customers longer', '<a href="https://chartmogul.com/reports/saas-retention-the-ai-churn-wave/">ChartMogul, December 2025</a>. The game treats price as the cause, which real life may not'], ['Rivals, buyer tastes and running costs', 'Invented']],
  live: (s, d) => { const p = net(d); return { 'g-net': '$' + Math.round(p), 'g-mar': (p < cost(s) ? '-$' : '$') + Math.abs(Math.round(p - cost(s))), 'g-ret': pct(retention(DEFAULTS, p)) }; },
  play(s, d) {
    const w = world(s.seed), l = s.log[s.log.length - 1], n = s.t === w.promo ? `Nibble is having a sale: 35% off, this quarter only. Its sign says $${Math.round(s.rivals[0] * 0.65)}.` : s.t === w.chip ? 'A cheaper AI chip arrives. Running costs drop by a quarter, for you and for everyone.' : '';
    return Kit.head(`Quarter ${s.t + 1} of 10: hang the price sign`, 'New buyers compare the three signs and what they are used to paying. Existing customers move slowly toward whatever new buyers pay.') + Kit.two(
      Kit.news(n) + Kit.slider('list', 'Price on the sign', 'Per month', 49, 399, 5, d.list, 'usd') + Kit.slider('off', 'Discount', 'Buyers like a deal', 0, 40, 5, d.off, 'off') +
      `<fieldset class="gap"><legend>Say in public</legend>${Kit.opts('say', Object.entries(SAY), d.say)}</fieldset><p>New buyers pay <b id="g-net"></b>. You keep <b id="g-mar"></b> a month after running costs. At this price, about <b id="g-ret"></b> of revenue stays each year.</p>` +
      Kit.call(NAMES.map((x, i) => Kit.slider('guess.' + i, `${x} next quarter`, `Now $${s.rivals[i]}`, Math.round(ANCHOR[i] * 0.4), Math.round(ANCHOR[i] * 1.9), 1, d.guess[i], 'usd')).join(''), 'Where will your rivals go next? Guess the regular price and ignore sales. 40% of your score.') + Kit.go('Open for the quarter'),
      l ? `<h3>Who buyers chose</h3>${Kit.bars([['You', l.share.me, 1], [NAMES[0], l.share.a], [NAMES[1], l.share.b], ['Nobody yet', l.share.none]], pct)}<p class="gap">${Math.round(l.buyers)} joined, ${Math.round(l.lost)} left. The quarter made <b>${money(l.profit)}</b> after all costs.</p><h3 class="gap">The street so far</h3>${Kit.table(['Quarter', 'You', ...NAMES, 'You said'], s.log.map((x, i) => [i + 1, '$' + Math.round(x.p), '$' + x.shelf[0], '$' + x.shelf[1], { none: 'Nothing', hold: 'Holding', match: 'Matching' }[x.d.say]]).concat([['Now', '?', ...s.rivals.map((x, i) => '$' + (i === 0 && s.t === w.promo ? Math.round(x * 0.65) + ' (sale)' : x)), '']]))}${Kit.trend(s.hist, 'Yearly gross profit')}` : `<h3>The street today</h3>${Kit.bars([['You, on sale', 119, 1], [NAMES[0], s.rivals[0]], [NAMES[1], s.rivals[1]]], v => '$' + v)}<p class="note">Buyers here expect to pay about $140.</p>`);
  },
  ending: s => Kit.say(TOBI, s.score.outcome >= 75 ? 'We never won the price war. We just declined to attend.' : s.score.outcome >= 45 ? 'We are standing, and so are they. I can live with that.' : 'We sold a great deal of something for less than it costs to make. I have made a chart. It is mostly red.') + Kit.say(OLA, s.habit > 0.3 ? 'I will renew when the next sale starts. There is always a next sale.' : 'Same shop, same people, honest sign. See you next year.'),
  callRows: s => s.log.map((l, i) => [`Quarter ${i + 1}`, l.d.guess.map(x => '$' + x).join(' / '), l.after.map(x => '$' + x).join(' / '), s.calls[i]]), callHead: 'Nibble / Grandview',
  reveal(s) { const w = world(s.seed); return Kit.two(`<h3>Who you were up against</h3>${NAMES.map((n, i) => `<p><b>${n} was a ${TYPES[w.types[i]][0]}.</b> ${TYPES[w.types[i]][1]}</p>`).join('')}<p class="note">Temperaments are dealt again in every new market. The four are Mirror, Hawk, Dove and Stoic.</p>`, `<h3>What buyers were like</h3><p>Price sensitivity was <b>${w.sens.toFixed(2)}</b>, from 1.70 (relaxed) to 2.70 (touchy).</p><p>By the end they expected to pay about <b>$${Math.round(s.ref)}</b>. They started at $140.</p><p>${s.habit > 0.3 ? 'They had learned to wait for your discounts.' : 'They had not learned to wait for discounts.'}</p>`); },
  art: s => Art.price(s)
};
}
