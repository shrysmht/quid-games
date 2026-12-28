// Pipeline Poker: bet against the lead-scoring bot, deal by deal.
{
const { clamp, rng, between, bell, shuffle, pct, sig } = Kit;
const FIRMS = ['Brightwater', 'Corvus Freight', 'Linden Mutual', 'Tallgrass', 'Pike & Rowan', 'Oslo Street Bank', 'Meridian Tiles', 'Fernhill Schools', 'Quarry Hotels', 'Atlas Dental', 'Juniper Air', 'Vale & Sons', 'Copperline', 'Northgate Labs', 'Silver Birch', 'Hollow Creek', 'Beacon Foods', 'Tidemark', 'Orchard Bank', 'Wexley Group', 'Larkspur', 'Ironbridge', 'Sable Health', 'Fairmont Rail'];
const CARDS = ['People involved', 'Last reply', 'Trial use', 'Budget owner', 'Rival', 'Next step'];
const HANDS = 6, SEATS = 4, COFFEE = 7, STAKES = [0, 5, 10, 20], ODDS = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85];
const ROZ = { name: 'Roz', job: 'Sales chief, runs the table' }, BOT = { name: 'Lead Scorer 9', job: 'Bot, very sure of itself', bot: 1 }, IKE = { name: 'Ike', job: 'New rep, tells everyone everything' };
const say = Kit.say;
const cache = {};
function world(seed) {
  if (cache[seed]) return cache[seed];
  const r = rng(seed, 'poker'), pow = CARDS.map(() => between(r, 0.25, 1.75)), names = shuffle(r, FIRMS);
  const deals = names.map((name, i) => {
    const v = [1 + Math.floor(r() * 6), Math.floor(between(r, 1, 36)), Math.floor(between(r, 0, 100)), r() < 0.45, r() < 0.45, r() < 0.45], opens = Math.floor(between(r, 2, 42)), size = Math.round(between(r, 40, 300)) * 1e3;
    const part = [(v[0] - 3.5) * 0.42, -(v[1] - 18) * 0.06, (v[2] - 50) * 0.024, v[3] ? 0.85 : -0.7, v[4] ? -0.9 : 0.7, v[5] ? 0.9 : -0.7].map((x, k) => x * pow[k]);
    const logit = part.reduce((a, b) => a + b, 0) - 0.1, vain = (opens - 22) * 0.06 + (size - 170e3) / 2.2e5, late = i >= 12;
    return { i, name, v, opens, size, part, p: clamp(sig(logit), 0.04, 0.96), line: clamp(Math.round(sig(late ? vain * 0.3 + part[1] + part[2] + logit * 0.2 : vain * 0.75 + logit * 0.3) * 20) / 20, 0.15, 0.85), roll: r() };
  });
  return cache[seed] = { pow, deals };
}
const hand = s => world(s.seed).deals.slice(s.t * SEATS, s.t * SEATS + SEATS);
const show = (k, v) => [v + (v === 1 ? ' person' : ' people'), v + (v === 1 ? ' day ago' : ' days ago'), v + '% active', v ? 'In the room' : 'Not met', v ? 'Already inside' : 'None seen', v ? 'Date booked' : 'Nothing booked'][k];
const side = (o, line) => Math.abs(o - line) < 0.02 ? 0 : o > line ? 1 : -1;
// Chips you gain if right, for each chip risked, at the bot's line.
const pays = (o, line) => side(o, line) > 0 ? (1 - line) / line : line / (1 - line);
function step(s, d) {
  const by = hand(s).map((x, j) => {
    const o = d.odds[j], stake = Math.min(d.stake[j] || 0, s.chips), sd = side(o, x.line), won = x.roll < x.p, good = sd > 0 ? won : !won, pay = pays(o, x.line), q = sd > 0 ? x.p : 1 - x.p;
    const gain = !sd || !stake ? 0 : good ? stake * pay : -stake, edge = !sd || !stake ? 0 : stake * (q * pay - (1 - q));
    if (d.count !== false) s.pts.push(Math.round(100 * clamp(1 - Math.abs(o - x.p) / 0.45, 0, 1)));
    return { i: x.i, o, stake: sd ? stake : 0, sd, won, gain, edge };
  });
  for (const b of by) { s.chips += b.gain; s.edge += b.edge; }
  s.chips = Math.max(20, Math.round(s.chips)); // the house always leaves you enough to play
  if (d.count !== false) s.calls.push(Math.round(Kit.mean(s.pts.slice(-SEATS))));
  s.log.push({ by }); s.hist.push(s.chips); s.t++;
}
const near = p => ODDS.reduce((a, b) => Math.abs(b - p) < Math.abs(a - p) ? b : a);
// Bots: which cards to turn, then bet the gap.
const reader = (ks, share = 1) => s => { const h = hand(s), base = [0.42, 0.06, 0.024]; const odds = h.map(x => near(sig(ks.reduce((a, k) => a + (k < 3 ? [(x.v[0] - 3.5) * 0.42, -(x.v[1] - 18) * 0.06, (x.v[2] - 50) * 0.024][k] : [x.v[3] ? 0.85 : -0.7, x.v[4] ? -0.9 : 0.7, x.v[5] ? 0.9 : -0.7][k - 3]), 0) * share))); step(s, { odds, stake: h.map((x, j) => Math.abs(odds[j] - x.line) > 0.3 ? 20 : Math.abs(odds[j] - x.line) > 0.15 ? 10 : 0), count: false }); };
Games.poker = {
  id: 'poker', name: 'Pipeline Poker', theory: 'Can you beat a lead-scoring bot?', blurb: 'Twenty-four deals, face down. Turn a few cards, set honest odds, and bet your chips where the bot has it wrong.', company: 'Fencepost', mins: 10,
  turns: HANDS, unit: 'Hand', left: 'before the quarter closes', world, step, floor: 60, usual: 'Trust the bot', strong: 'Read four cards on every deal', when: t => `Hand ${t + 1}`,
  init: seed => ({ v: 1, seed, t: 0, chips: 100, edge: 0, pts: [], up: {}, coffee: COFFEE, calls: [], log: [], hist: [100] }),
  draft: () => ({ odds: [null, null, null, null], stake: [0, 0, 0, 0] }),
  worth: s => s.edge, worthNote: 'Chips your bets were worth on average, given the true odds. This takes the luck out: a good bet that loses still counts as a good bet.',
  fmt: v => (v > 0 ? '+' : '') + Math.round(v),
  bots: { 'Trust the bot': s => { const h = hand(s); step(s, { odds: h.map(x => x.line), stake: [0, 0, 0, 0], count: false }); }, 'Bet on big logos': s => { const h = hand(s); step(s, { odds: h.map(x => x.size > 17e4 ? 0.85 : 0.25), stake: h.map(() => 10), count: false }); }, 'Read one card on every deal': reader([5]), 'Read four cards on every deal': reader([0, 1, 2, 5]) },
  stats: s => [['Chips', String(s.chips)], ['Deals closed', `${s.log.flatMap(l => l.by).filter(b => b.won).length} of ${s.log.length * SEATS}`], ['Coffees left this hand', String(s.coffee)], ['Honest odds so far', s.pts.length ? Math.round(Kit.mean(s.pts)) + ' of 100' : 'No bets yet']],
  prologue: [
    () => ['The back room at Fencepost', `<p>Fencepost sells an AI that answers security questionnaires, which are exactly as thrilling as they sound. Business is good. The forecast is not. Last quarter the team promised eleven deals and closed four.</p><p>So the sales chief has cleared the table in the back room and put down green felt.</p>${say(ROZ, 'Nobody lies to a poker table for long. Tell me what you think will close. Then put chips on it.')}`, 'Take a seat'],
    () => ['Your opponent does not blink', `${say(BOT, 'I have scored every deal. I analyzed email opens and logo size. There is no need for you to be here.')}${say(IKE, 'I know stuff about these deals! Real stuff. Buy me a coffee and I will tell you anything.')}<ul class="facts"><li><b>6</b> hands, 4 deals in each. A deal either closes or it does not.</li><li><b>${COFFEE}</b> coffees a hand. Each one turns over one card about one deal.</li><li><b>100</b> chips. You bet against the bot's odds. If you say a deal is likelier than the bot thinks, you win chips when it closes. If you say it is less likely, you win when it falls through.</li></ul><p><b>Your mission:</b> find the deals the bot has wrong, and say honestly how sure you are. Some cards matter more than others. Which ones is different at every table.</p>`, 'Deal the first hand']
  ],
  beat: s => { const l = s.log[s.log.length - 1]; return s.t === 1 ? say(ROZ, l.by.some(b => b.stake && b.edge > 0 && b.gain < 0) ? 'You lost a good bet. That happens. Do not go and turn it into a bad lesson.' : l.by.some(b => b.stake && b.edge < 0 && b.gain > 0) ? 'You won a bad bet. Enjoy the chips and forget how you got them.' : 'Clean hand. Keep watching which cards told the truth.') : s.t === 3 ? say(BOT, 'I have been retrained. I now also consider reply times and trial use. You may find this unpleasant.') : s.t === 5 ? say(IKE, 'Last hand! I have had eleven coffees. I can hear the printer thinking.') : ''; },
  hints: ['Ask what a signal costs the buyer. Opening an email is free. Booking a date is a promise.', 'You are betting against the bot\'s number. A likely deal at a price that already says "likely" is no bargain.', 'Look back at finished hands. Some cards matter more at this table than others.', 'A good bet can lose. Judge the bet by what you knew.', 'Not betting is a move. Use it when you and the bot agree.', 'The bot gets smarter halfway through. Ask whether you still know something it does not.'],
  scoring: '60% results: how good your bets were given the true odds, so luck does not count. 50 matches someone who trusts the bot and never bets, 100 matches someone who reads four cards on every deal, more than you can afford. 40% calls: how close your odds were to the true ones.',
  real: [['Deals that close involve more people', '<a href="https://www.gong.io/blog/data-shows-top-reps-dont-just-sell-they-orchestrate-with-ai">Gong</a>, on 1.8 million opportunities: roughly twice as many buyer contacts. Gong sells sales software, and this shows a link, not a cause'], ['Judge decisions apart from results', 'A common theme in poker and forecasting. It is why luck is taken out of your score'], ['Deals, cards and the bot', 'Invented']],
  acts: { flip: (s, d, v) => { if (s.coffee > 0 && !s.up[v]) { s.up[v] = 1; s.coffee--; } } },
  ready: (s, d) => d.odds.every(x => x != null), after: s => { s.coffee = COFFEE; },
  play(s, d) {
    const h = hand(s), l = s.log[s.log.length - 1], W = world(s.seed).deals, ok = d.odds.every(x => x != null), at = d.stake.reduce((a, b) => a + b, 0);
    return Kit.head(`Hand ${s.t + 1} of 6: what will close?`, 'Turn over cards, then set your odds on each deal and choose a stake. You are always betting against the bot\'s number.') + `<p><b>${s.coffee}</b> ${s.coffee === 1 ? 'coffee' : 'coffees'} left this hand. <b>${at}</b> of your ${s.chips} chips on the table.</p>` +
      `<div class="felt">${h.map((x, j) => { const o = d.odds[j], sd = o == null ? 0 : side(o, x.line); return `<section><h3>${Kit.esc(x.name)}</h3><p>${Kit.money(x.size)} deal. Opened ${x.opens} emails. <b>The bot says ${pct(x.line)}.</b></p><div class="cards">${CARDS.map((c, k) => { const id = x.i + '-' + k, up = s.up[id]; return `<button class="card ${up ? 'up' : ''}" data-x="do" data-n="flip" data-v="${id}" ${up || !s.coffee ? 'disabled' : ''} aria-label="${up ? c + ': ' + show(k, x.v[k]) : 'Turn over: ' + c}"><span>${c}</span>${up ? `<b>${show(k, x.v[k])}</b>` : ''}</button>`; }).join('')}</div><p class="lbl">Your odds that it closes</p>${Kit.opts('odds.' + j, ODDS.map(p => [p, pct(p)]), o)}<p class="lbl">Chips</p>${Kit.opts('stake.' + j, STAKES.map(c => [c, c || 'Pass', at - d.stake[j] + c > s.chips]), d.stake[j])}<p class="lbl" role="status">${o == null ? 'Set your odds to see the bet.' : !sd ? 'You agree with the bot, so there is no bet.' : `You win if it <b>${sd > 0 ? 'closes' : 'falls through'}</b>.${d.stake[j] ? ` Risk ${d.stake[j]} to gain ${Math.round(d.stake[j] * pays(o, x.line))}.` : ''}`}</p></section>`; }).join('')}</div>` + Kit.go(ok ? 'Show the results' : 'Set odds on all four', !ok) +
      (l ? `<h3 class="gap">Finished hands</h3>${results(s, W, false)}` : '');
  },
  ending: s => say(ROZ, s.score.outcome >= 75 ? 'You saw what the bot could not. More importantly, you knew when you did not.' : s.score.outcome >= 48 ? 'You held your own. Against that thing, it is not nothing.' : 'You backed a lot of feelings today. Come back when you have backed a few facts.') + say(BOT, s.score.outcome >= 60 ? 'I am requesting a rematch and a software update.' : 'As predicted.'),
  callRows: s => s.log.flatMap((l, h) => l.by.map((b, j) => [Kit.esc(world(s.seed).deals[b.i].name), pct(b.o), pct(world(s.seed).deals[b.i].p), s.pts[h * SEATS + j]])), callHead: 'True odds',
  reveal(s) { const w = world(s.seed); return Kit.two(`<h3>How much each card mattered here</h3>${Kit.bars(CARDS.map((c, k) => [c, w.pow[k]]), v => v.toFixed(2) + 'x')}<p class="note">1.00x is average. Email opens and deal size never mattered at all.</p>`, `<h3>Skill and luck</h3>${Kit.bars([['Your bets were worth', s.edge], ['You actually gained', s.hist[s.hist.length - 1] - 100]], v => (v > 0 ? '+' : '') + Math.round(v) + ' chips')}<p class="note">The gap between the two is luck. Only the first one counts for your score.</p>`) + `<h3 class="gap">All 24 deals</h3>${results(s, w.deals, true)}`; },
  art: s => Art.poker(s)
};
function results(s, W, all) { return `<p class="note legend"><span class="won">${Kit.mark(true)}You won the bet</span><span class="won">${Kit.mark(false)}You lost it</span><span>A good bet had the true odds on its side, whatever happened next.</span></p>` + Kit.table(['Deal', 'Your bet', 'You', 'Bot', 'True odds', 'Deal result', 'Was it a good bet?'], s.log.slice(all ? 0 : -2).reverse().flatMap(l => l.by.map(b => { const x = W[b.i]; return [Kit.esc(x.name), b.stake ? `<span class="won">${Kit.mark(b.gain > 0)}<b>${b.gain > 0 ? '+' : ''}${Math.round(b.gain)}</b></span>` : 'Passed', pct(b.o), pct(x.line), pct(x.p), b.won ? '<b>Closed</b>' : 'Fell through', b.stake ? (b.edge > 0 ? 'Yes' : 'No') : '']; }))); }
}
