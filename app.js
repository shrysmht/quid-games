// Runway interface. Draws the state from engine.js and turns clicks into engine steps.
{
const E = Engine, ROOT = document.querySelector('#runway'), $ = s => ROOT.querySelector(s), KEY = 'runway-sim-1';
const money = x => { const a = Math.abs(x), s = x < 0 ? '-$' : '$'; return a >= 1e6 ? s + (a / 1e6).toFixed(2) + 'M' : a >= 1e3 ? s + Math.round(a / 1e3) + 'K' : s + Math.round(a); };
const pct = x => Math.round(x * 100) + '%', esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const LEGS = ['Budget', 'Pricing', 'Launch', 'Cities', 'Pipeline', 'Committee'];
const CH = { search: ['Search ads', 'Quick, but tops out early'], social: ['LinkedIn ads', 'Reaches buyers, costs more'], content: ['Content and AI search', 'Articles and guides that people and AI assistants find. Slow start'], events: ['Events', 'Also builds reputation, which helps every channel'], onboard: ['Onboarding', 'Helps new customers settle in, so fewer leave'] };
const MODEL = { flat: 'Flat', usage: 'Per use', hybrid: 'Base plus use', outcome: 'Per solved ticket' };
const MODELNOTE = { flat: 'One simple price. Heavy users cost you more than they pay.', usage: 'Customers pay for what they use. Fair, but the bill is hard to predict.', hybrid: 'A base fee plus use. A middle road.', outcome: 'Customers pay only when a ticket is solved. Buyers like it, but you collect about 75% of the listed price, or 95% with the premium model.' };
const WIDE = ['One segment', 'Two segments', 'Everyone'];
const drafts = () => ({ mix: { search: 60e3, social: 60e3, content: 60e3, events: 20e3, onboard: 40e3 }, call: null,
  price: { price: 79, model: 'hybrid', premium: false }, launch: { width: 0, seg: 0, seg2: 1, msg: 0, price: 300, polish: false }, city: [], calls: {}, bets: {}, help: [], who: 1, need: 0, odds: 50 });
const fresh = (seed, seen) => ({ story: seen ? 'brief' : 0, tale: [], g: E.begin(E.newGame(seed, {}), 0), view: 'leg', d: drafts(), lab: 'budget', A: { ...E.DEFAULTS }, last: null });
const anySeed = () => 1 + Math.floor(Math.random() * 9998);
let U, prev = null, res = null;

const save = () => { try { localStorage.setItem(KEY, JSON.stringify(U)); } catch {} };
const slider = (id, name, hint, min, max, step, val, fmt) => `<label class="sl" for="${id}"><span>${name}${hint ? `<br><small>${hint}</small>` : ''}</span><output id="${id}-o">${FMT[fmt](val)}</output><input type="range" id="${id}" data-f="${fmt}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
const FMT = { money, pct, pts: v => v + '%', mo: v => '$' + v + ' a month', x: v => (+v).toFixed(2) + 'x' };
const opts = (key, list, cur) => `<div class="op">${list.map(([v, t, off]) => `<button data-a="set" data-k="${key}" data-v="${v}" aria-pressed="${String(v) === String(cur)}" ${off ? 'disabled' : ''}>${t}</button>`).join('')}</div>`;
const bars = (rows, fmt = money) => { const m = Math.max(...rows.map(r => Math.abs(r[1])), 1e-9); return rows.map(r => `<div class="bar"><span>${esc(r[0])}</span><i class="${r[1] < 0 || r[2] ? 'neg' : ''}" style="width:${Math.abs(r[1]) / m * 100}%"></i><b>${r[3] || fmt(r[1])}</b></div>`).join(''); };
const intro = (title, text) => `<h2>${title}</h2><p style="margin-top:10px">${text}</p>`;
const go = (a, t, off) => `<div class="row acts"><button class="go" data-a="${a}" ${off ? 'disabled' : ''}>${t}</button>${prev ? '<button class="b" data-a="undo">Take back last turn</button>' : ''}</div>`;
const callBox = (id, label, min, max, step, val) => `<div class="call">${slider(id, `<b>Call it first:</b> ${label}`, 'Accuracy is 40% of your score', min, max, step, val, 'money')}</div>`;
const defCall = arr => Math.round(arr * 1.1 / 5e3) * 5e3;

function lastTurn(l, extra = '') {
  if (!l) return '';
  return `<h3>Last quarter</h3>${bars([['New ARR', l.add], ['ARR lost', -l.lost], ['Gross profit', l.gross], ['Team', -l.team], ['Spend', -l.spend]])}${l.call != null ? `<p class="gap">You called <b>${money(l.call)}</b>. Actual: <b>${money(l.after)}</b>.</p>` : ''}${extra}`;
}
function path(g) {
  if (g.hist.length < 2) return '';
  const h = g.hist.slice(-14), m = Math.max(...h.map(x => x.arr));
  return `<div class="gap"><h3>ARR so far</h3><div class="hist" role="img" aria-label="ARR by period: ${h.map(x => x.t + ' ' + money(x.arr)).join(', ')}">${h.map(x => `<div style="height:${x.arr / m * 100}%" title="${x.t}: ${money(x.arr)}"></div>`).join('')}</div><p class="note row" style="justify-content:space-between"><span>${h[0].t}: ${money(h[0].arr)}</span><span>${h[h.length - 1].t}: ${money(h[h.length - 1].arr)}</span></p></div>`;
}

const WATCH = [
  ['Compare ARR lost with new ARR. If they match, you are running to stand still.', 'Each channel weakens as you pour more in. Watch what the last dollars bought.', 'Content builds up over time, and 30% of it fades each quarter. Judge it late, not early.', 'Onboarding never shows up as new ARR. Look for it in ARR lost.', 'One good quarter can be luck or a news event. Two is a pattern.'],
  ['More buyers is not more revenue. Check both numbers.', 'New customers bring their price and their loyalty with them, so the effect builds slowly.', 'Rivals react after you move. Look at the shelf before you lock the price.', 'A better AI model costs more on every ticket. Watch the margin line as you switch.', 'Buyers have a favorite way to pay, and nobody will tell you what it is.'],
  ['Need tells you who wants it. Budget tells you who can pay. You want to know both.', 'An interview is one opinion. People sometimes name the wrong message.', 'Aiming wider splits your strength across segments.', 'Rough launches cost reputation. Polishing costs a quarter of time and upkeep.', 'A segment you already launched to has fewer new buyers left.'],
  ['Find two open cities that look alike except for one signal. That signal is your clue.', 'A high number is not always good news.', 'Some signals get talked about more than they matter.', 'Your first two cities are also evidence for the next two.', 'Four examples is thin proof. Keep your calls modest.'],
  ['Ask what a signal costs the buyer. Opening an email is cheap. Using the trial is work.', 'Silence gets worse with time.', 'One friendly contact can feel like a whole company.', 'An engineer moves a coin-flip deal more than one that is nearly won or lost.', 'Good odds are honest odds. Saying 90% and losing hurts far more than saying 70%.'],
  ['Job titles hint at what people want, and are sometimes wrong.', 'Influence is uneven. So is the power to block.', 'Anyone you ignore for two weeks starts to drift.', 'Your champion is one person, and people change jobs.', 'Pitching a guess costs support. Asking costs time.']
];
const SCORING = [
  '60% results: the company you end with, against one that split the budget evenly. 50 means a tie. 40% calls: how close each one was. More than 20% off earns nothing.',
  '60% results: the company you end with, against one that stayed at $39 flat. 50 means a tie. 40% calls: more than 20% off earns nothing.',
  '60% results: the company you end with, against one that launched to everyone. 50 means a tie. 40% calls: more than 60% off earns nothing.',
  '60% results: the company you end with, against one that followed event buzz. 50 means a tie. 40% calls: more than 60% off earns nothing.',
  '60% results: whether you sent engineers where they helped most. Sending none scores zero. 40% calls: how honest your odds were.',
  '60% results: win, pilot or loss, with more for a comfortable win. 40% calls: how well you judged your chances before the vote.'
];
const watch = i => `<details class="watch" open><summary>What to look out for</summary><ul>${WATCH[i].map(x => `<li>${x}</li>`).join('')}</ul><p class="note"><b>How this leg is scored.</b> ${SCORING[i]} Investor rescues count against you.</p></details>`;
const PLAY = [
  () => { // budget
    const g = U.g, L = g.L, d = U.d, n = E.world1(g.seed).news[L.q], c = d.call ?? defCall(g.arr), l = L.log[L.log.length - 1];
    return intro(`Quarter ${L.q + 1} of 5: split the budget`, `Tern costs $39 a month. At that price about ${pct(1 - E.retention(g.A, 39))} of revenue walks out each year, so growth has to outrun the leak. Channel strength is hidden and differs in every market.`) +
      `<div class="two"><div>${n ? `<p class="news">${n.text}</p>` : ''}${E.CHANNELS.map(k => slider('m-' + k, CH[k][0], CH[k][1], 0, 250e3, 10e3, d.mix[k], 'money')).join('')}
      <p style="margin-top:12px">Total <b id="tot"></b>, plus about <b>${money(E.teamCost(g))}</b> for the team. Your money would last <b id="left"></b>.</p>${callBox('call', 'ARR at quarter end', 1e5, 15e5, 5e3, c)}${go('step1', 'Run the quarter')}</div>
      <div>${l ? lastTurn(l, `<h3 class="gap">New ARR by channel</h3>${bars(Object.entries(l.by).map(([k, v]) => [CH[k][0], v]))}`) : ''}${path(g)}</div></div>`;
  },
  () => { // pricing
    const g = U.g, L = g.L, d = U.d.price, l = L.log[L.log.length - 1], c = U.d.call ?? defCall(g.arr);
    return intro(`Quarter ${L.q + 1} of 4: set the price`, 'Two rivals watch you. Thrift undercuts whatever you charge. Abbey sells a better product for more and discounts when it loses share. Existing customers keep their old price.') +
      `<div class="two"><div>${slider('p-price', 'Price', 'Pricier plans keep customers longer', 19, 499, 10, d.price, 'mo')}
      <fieldset style="margin-top:16px"><legend>How you charge</legend>${opts('price.model', Object.entries(MODEL), d.model)}<p class="note" style="margin-top:8px">${MODELNOTE[d.model]}</p></fieldset><fieldset><legend>AI model behind the product</legend>${opts('price.premium', [[false, 'Standard'], [true, 'Premium, twice the running cost']], d.premium)}<p class="note" style="margin-top:8px">${d.premium ? 'Better answers, and buyers notice.' : 'Good answers at a lower running cost.'}</p></fieldset>
      <p>Margin per new customer <b id="mar"></b>. Yearly retention at this price <b id="ret"></b>.</p>${callBox('call', 'ARR at quarter end', 1e5, 25e5, 5e3, c)}${go('step2', 'Lock the price')}</div>
      <div><h3>On the shelf</h3>${bars([['Tern (you)', d.price, 1], ['Thrift', L.rivals.thrift], ['Abbey', L.rivals.abbey]], v => '$' + v)}
      ${l ? `<h3 class="gap">Who buyers chose</h3>${bars([['Tern (you)', l.share.me, 1], ['Thrift', l.share.thrift], ['Abbey', l.share.abbey], ['Nobody yet', l.share.none]], pct)}<p>${Math.round(l.buyers)} new customers.</p><div class="gap">${lastTurn(l)}</div>` : ''}${path(g)}</div></div>`;
  },
  () => { // launch
    const g = U.g, L = g.L, d = U.d.launch, l = L.log[L.log.length - 1], c = U.d.call ?? 3e5;
    const segs = E.SEGMENTS.map((s, i) => [i, s]);
    return intro(`Launch ${L.q + 1} of 2: pick who it is for`, 'Tern is moving upmarket. Each segment has a hidden need, a message that clicks and a price it can bear. Interviews cost $70K each and are right most of the time.') +
      `<div class="two"><div><fieldset><legend>Aim at</legend>${opts('launch.width', WIDE.map((t, i) => [i, t]), d.width)}</fieldset>
      ${d.width < 2 ? `<fieldset><legend>Segment</legend>${opts('launch.seg', segs, d.seg)}</fieldset>` : ''}${d.width === 1 ? `<fieldset><legend>Second segment</legend>${opts('launch.seg2', segs.map(s => [...s, s[0] === d.seg]), d.seg2)}</fieldset>` : ''}
      <fieldset><legend>Lead message</legend>${opts('launch.msg', E.MESSAGES.map((m, i) => [i, m]), d.msg)}</fieldset><fieldset><legend>Timing</legend>${L.polished ? '<p>The product is already polished.</p>' : opts('launch.polish', [[false, 'Launch now, rough edges'], [true, 'Polish one quarter first']], d.polish)}</fieldset>
      ${slider('l-price', 'Price', '', 50, 1200, 10, d.price, 'mo')}${callBox('call', 'new ARR from this launch', 0, 15e5, 1e4, c)}${go('step3', 'Launch for $450K')}</div>
      <div><h3>Interview notes</h3>${segs.map(([i, s]) => { const n = L.intel[i]; return `<div class="deal"><div><b>${s}</b><p>${n ? `Need for this: ${n.pain} out of 10. Clicked with "${E.MESSAGES[n.best]}". Would pay about $${n.budget} a month.` : 'Nobody has asked them yet.'}</p></div>${n ? '' : `<button class="b" data-a="ask3" data-v="${i}" ${g.cash < 7e4 ? 'disabled' : ''}>Interview, $70K</button>`}</div>`; }).join('')}
      ${l ? `<h3 class="gap">Last launch</h3>${bars(l.by.map(b => [E.SEGMENTS[b.i], b.add]))}<p>You called <b>${money(l.call)}</b>. Actual: <b>${money(l.add)}</b>. A second launch to the same segment finds fewer new buyers.</p>` : ''}${path(g)}</div></div>`;
  },
  () => { // cities
    const g = U.g, L = g.L, w = E.world4(g.seed), d = U.d, open = new Map(L.open.map(o => [o.i, o]));
    return intro(`Round ${L.q + 1} of 2: open two cities`, 'Four cities are already running. Compare their signals with their revenue, work out which signals matter, then pick two cities and call each one\'s revenue. Opening two costs $500K.') +
      `<div class="two"><div><div class="map"><svg viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden="true"><path fill="var(--h1)" d="M4 14C16 2 38 4 52 6s34-4 44 6c6 14-2 26 0 38-8 16-26 14-40 13S18 70 8 56C-2 42 2 28 4 14Z"/><path fill="var(--h2)" opacity=".55" d="M30 20c10-8 22-2 26 6s-4 20-14 18-20-16-12-24Z"/><path fill="none" stroke="var(--s1)" stroke-width="1.4" d="M56 5c-4 16 8 22 2 34s4 16 0 24"/></svg>
      ${w.cities.map(c => { const old = c.past || open.has(c.i); return `<button class="pin ${old ? 'old' : ''}" style="left:${c.x}%;top:${c.y}%" ${old ? 'disabled' : ''} data-a="city" data-v="${c.i}" aria-pressed="${d.city.includes(c.i)}">${c.name}</button>`; }).join('')}</div><p class="note">Solid pins are open. Pick two others here or in the table.</p>
      ${d.city.map(i => callBox('c-' + i, `yearly revenue in ${w.cities[i].name}`, 0, 11e5, 1e4, d.calls[i] ?? 3e5)).join('')}${go('step4', d.city.length < 2 ? `Pick ${2 - d.city.length} more` : 'Open both', d.city.length < 2)}</div>
      <div><h3>Signals, 1 to 10</h3><div class="scroll"><table><thead><tr><th>City</th><th>Revenue</th>${E.SIGNALS.map(s => `<th>${s}</th>`).join('')}</tr></thead><tbody>${w.cities.slice().sort((a, b) => (b.past || open.has(b.i)) - (a.past || open.has(a.i))).map(c => `<tr class="${d.city.includes(c.i) ? 'on' : ''}"><td>${c.past || open.has(c.i) ? c.name : `<button class="lk" data-a="city" data-v="${c.i}" aria-pressed="${d.city.includes(c.i)}">${c.name}</button>`}</td><td><b>${c.past || open.has(c.i) ? money(open.has(c.i) ? open.get(c.i).rev : c.rev / g.A.cac) : '?'}</b></td>${c.sig.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${L.log.length ? `<p class="gap">${L.log[L.log.length - 1].by.map(b => `${w.cities[b.i].name}: called ${money(b.call)}, got <b>${money(b.rev)}</b>.`).join(' ')}</p>` : ''}${path(g)}</div></div>`;
  },
  () => { // pipeline
    const g = U.g, L = g.L, w = E.world5(g.seed).slice(L.q * 5, L.q * 5 + 5), d = U.d, peeks = Object.keys(L.peeks).filter(k => Math.floor(k / 5) === L.q).length;
    const ready = w.every(x => d.bets[x.i]);
    return intro(`Batch ${L.q + 1} of 2: which deals close?`, 'Put odds on five deals. Your rival is the lead-scoring bot, which loves email opens and big logos. You may send an engineer to two deals, which lifts their odds, and read the private notes on two.') +
      `<p>Engineers left: <b>${2 - d.help.length}</b>. Notes left: <b>${2 - peeks}</b>.</p><div>${w.map(x => `<div class="deal"><div><h3>${esc(x.name)}, ${money(x.size)}</h3><p>${x.contacts} ${x.contacts === 1 ? 'person there is' : 'people there are'} talking to you. Last reply ${x.silent} ${x.silent === 1 ? 'day' : 'days'} ago. ${x.trial}% of their trial users are active. They opened ${x.opens} of your emails. Bot says ${pct(x.bot)}.</p>${L.peeks[x.i] ? `<p><b>Note:</b> ${x.note}</p>` : ''}</div>
      <div><p style="margin:0 0 6px">Your odds that it closes</p><div class="row">${opts('bets.' + x.i, [.1, .3, .5, .7, .9].map(p => [p, pct(p)]), d.bets[x.i])}</div><div class="row" style="margin-top:8px"><button class="b" data-a="help" data-v="${x.i}" aria-pressed="${d.help.includes(x.i)}" ${!d.help.includes(x.i) && d.help.length > 1 ? 'disabled' : ''}>${d.help.includes(x.i) ? 'Engineer sent' : 'Send engineer'}</button>${L.peeks[x.i] ? '' : `<button class="b" data-a="peek" data-v="${x.i}" ${peeks > 1 ? 'disabled' : ''}>Read note</button>`}</div></div></div>`).join('')}</div>${ready && d.help.length < 2 ? `<p class="retake">You still have ${2 - d.help.length === 1 ? 'one engineer' : 'two engineers'} to send.</p>` : ''}${go('step5', ready ? 'Close the quarter' : 'Set odds on all five', !ready)}${L.log.length ? `<div class="gap"><h3>First batch</h3>${hands(L.results)}</div>` : ''}`;
  },
  () => { // committee
    const g = U.g, L = g.L, d = U.d, vote = L.phase === 'vote', p = E.PEOPLE, nm = i => i === 0 && L.gone ? 'Emeka' : p[i].name, known = L.known[d.who];
    return intro(vote ? 'The vote is tomorrow' : `Week ${L.q + 1} of ${E.TURNS}: win the room`, `Northline Air, a ${money(E.DEAL)} deal, seven people deciding. To win, average support must reach 61, weighted by influence, with both finance and security at 45 or more. From 52 up they offer a small pilot. Minds can still move a little the night before the vote. Three of them ask an AI assistant about vendors before they talk to you, so your earlier content already ${g.vis > 1e5 ? 'warmed them up' : 'could have warmed them up, but there was little of it'}.`) +
      `<p>Weighted support: <b>${Math.floor(E.weighted(L))}</b>. ${vote ? '' : `Actions left this week: <b>${L.left}</b>.`}</p><div class="ppl">${p.map((x, i) => `<button class="who" data-a="set" data-k="who" data-v="${i}" aria-pressed="${d.who === i}">${face(i, L.gone)}<span><b>${nm(i)}</b>${x.role}${x.veto ? ', can block' : ''}<br>Influence ${x.w} of 3${x.ai ? '. Asks AI first' : ''}<br>${L.known[i] != null ? 'Wants: ' + E.NEEDS[L.known[i]].toLowerCase() : 'Wants: unknown'}<u><i class="${L.support[i] < 45 ? 'low' : ''}" style="width:${L.support[i]}%"></i></u>Support ${Math.floor(L.support[i])}</span></button>`).join('')}</div>` +
      (vote ? `<div class="call">${slider('odds', '<b>Call it first:</b> chance you win outright', 'Accuracy is 40% of your score', 0, 100, 5, d.odds, 'pts')}</div>${go('vote', 'Count the votes')}` :
      `<div class="two"><div><h3>With ${nm(d.who)}</h3><fieldset><legend>Pitch angle</legend>${opts('need', E.NEEDS.map((n, i) => [i, n]), d.need)}</fieldset><div class="row"><button class="b" data-a="act" data-t="ask" ${known != null || !L.left ? 'disabled' : ''}>Ask what matters (1)</button><button class="b" data-a="act" data-t="pitch" ${!L.left ? 'disabled' : ''}>Pitch it (1)</button><button class="b" data-a="act" data-t="room" ${L.left < 2 ? 'disabled' : ''}>Workshop for all (2)</button></div>${L.notes.length ? `<p class="retake" role="status">${L.notes[L.notes.length - 1]}</p>` : ''}${go('week', L.left ? 'End week early' : 'End the week')}</div><div aria-live="polite"><h3>Field notes</h3>${L.notes.length ? `<ul>${L.notes.slice(-6).reverse().map(n => `<li>${n}</li>`).join('')}</ul>` : '<p>Nothing yet. What people tell you shows up here.</p>'}</div></div>`);
  }
];
const hands = rs => { const w = E.world5(U.g.seed); return `<div class="scroll"><table><thead><tr><th>Deal</th><th>You</th><th>Bot</th><th>True odds</th><th>Result</th></tr></thead><tbody>${rs.map(b => `<tr><td>${esc(w[b.i].name)}</td><td>${pct(b.call)}</td><td>${pct(b.bot)}</td><td>${pct(b.p)}</td><td><span class="won">${Kit.mark(b.won)}<b>${b.won ? 'Won ' + money(b.size) : 'Lost'}</b></span></td></tr>`).join('')}</tbody></table></div>`; };
const face = (i, gone) => Art.face(i === 0 && gone ? 'Emeka' : i < 7 ? E.PEOPLE[i].name : ['Juno', 'Wes', 'Marguerite'][i - 7]);

// ---------- story ----------
const CAST = { juno: [7, 'Juno', 'Co-founder, builds the product'], wes: [8, 'Wes', 'Runs sales'], marg: [9, 'Marguerite', 'Lead investor'], noor: [0, 'Noor', 'Head of support, Northline Air'], priya: [4, 'Priya', 'Operations chief, Northline Air'] };
const say = (who, line) => `<div class="say">${face(CAST[who][0])}<div><b>${CAST[who][1]}</b> <span class="note">${CAST[who][2]}</span><p>${line}</p></div></div>`;
const seats = g => Math.round(g.arr / g.price / 12).toLocaleString('en-US');
const PROLOGUE = [
  g => ['Come back when you are a company', `<p>Monday, 8:40. You are three days into your job as Tern's first head of growth. Tern makes an AI agent that answers customer support tickets, so a shopper asking "where is my order?" gets a real answer in seconds. It has eleven people, one loud coffee machine, and a sales inbox everyone is watching.</p><p>Northline Air, the airline everyone hoped to sign, has replied.</p>${say('priya', `Nice demo. But we get 40,000 tickets a week, and you have ${seats(g)} customers paying $39. You are a clever tool. Come back when you are a company.`)}<p>It is a fair point. Northline alone gets more tickets in a week than all your customers put together. It is also the kind of customer that makes other big customers pay attention.</p><p>Nobody in the office says anything for a while.</p>`, 'Read the room'],
  () => ['Three voices, three opinions', `<p>Your new teammates pull chairs around one desk. Everyone knows what went wrong, and nobody agrees.</p>${say('juno', 'The product is good. People leave before they see it. Fix that and the rest follows.')}${say('wes', 'We need bigger names. Give me a lead list and some budget and I will fill the calendar.')}<p>The third voice is on speakerphone. Marguerite leads the investors who paid for all of this.</p>${say('marg', 'We put in $3 million. I like you all. I will not like you forever.')}<p>They are all partly right. You decide who gets the money.</p>`, 'Open the books'],
  g => ['What you have to work with', `<ul class="facts"><li><b>${money(g.arr)}</b> in yearly subscription revenue, called ARR. It is the number everyone will judge you on.</li><li><b>${pct(1 - E.retention(g.A, 39))}</b> of that revenue disappears each year, because cheap plans are easy to cancel.</li><li><b>${money(g.cash)}</b> in the bank. If it runs out, your investors step in to save you, and your reputation pays for it.</li></ul>${say('noor', 'Saw the email Priya sent you. For what it is worth, I pay for Tern on my own card. My team loves it. Do not give up on us.')}<p><b>Your mission:</b> you have four years, which is sixteen quarters. Take Tern through six stages, which we call legs: budget, pricing, launch, cities, pipeline, and the Northline committee itself. Before each result you call what will happen. The market never tells you its rules up front.</p>`, 'Start the engine']
];
const BRIEF = [
  g => ['Day four: the first real budget', `${U.skipped ? `<p>You run growth at Tern, a small startup whose AI agent answers customer support tickets. Northline Air turned you down: too small. You have four years to become a company they will buy from. Tern earns ${money(g.arr)} a year in subscriptions (called ARR), loses ${pct(1 - E.retention(g.A, 39))} of that each year, and has ${money(g.cash)} from its investors in the bank.</p>` : ''}${say('marg', 'Five quarters. Show me growth that does not leak straight back out.')}${say('juno', 'Every customer who quits after a month costs us money. Save some budget for onboarding.')}`, 'Split the budget'],
  g => ['Fifteen months in: a copycat appears', `<p>${g.arr > 6e5 ? `ARR has reached ${money(g.arr)}, and success gets noticed.` : `ARR is ${money(g.arr)}. It is slower than anyone wanted, and now there is company.`} A startup called Thrift has cloned your homepage and charges less. Above you sits Abbey, polished and expensive. Abbey is what Northline uses today.</p>${say('wes', 'Match Thrift. We are losing deals over ten dollars.')}${say('juno', 'Every ticket we answer costs us computing time. Go too cheap and we pay people to use us.')}`, 'Set the price'],
  g => ['Two years in: stop selling to everyone', `<p>The average customer now pays about $${Math.round(g.price)} a month. ${g.price > 150 ? 'Larger teams have started to call.' : 'Larger teams still see a cheap tool.'} None of them can say who Tern is for.</p>${say('noor', 'I tried to explain you to my boss. I said "AI for support". She said "so is everything".')}${say('marg', 'Pick who you are for. You get two launches.')}`, 'Plan the launch'],
  g => ['Nearly three years in: new ground', `<p>${g.L.from.done[2] == null ? 'Tern has found its first real segment.' : g.L.from.done[2] >= 50 ? 'The launch gave Tern a name.' : 'The launch was rough, but Tern has a story to tell now.'} Big customers want people nearby, so it is time to open offices.</p>${say('wes', 'Go where the conferences are. The buzz is unreal.')}${say('juno', 'Four cities are already running. Maybe look at what they have in common first?')}`, 'Unroll the map'],
  g => ['The pipeline fills up', `<p>${g.L.from.done[3] == null ? 'Tern is selling in more cities now.' : g.L.from.done[3] >= 50 ? 'The new offices are paying off.' : 'The new offices are quieter than planned.'} Ten real deals are on the table. Wes has bought a lead-scoring bot and trusts it completely.</p>${say('wes', 'The bot says these are basically closed.')}${say('noor', 'Heads up: our contract with Abbey ends this spring. If you can show you close serious customers, I can get you in the room.')}`, 'Look at the deals'],
  g => ['The last quarter: back to Northline', `<p>It is almost four years since that email. Same airline. Same Priya. ${g.arr > 3e6 ? `This time Tern walks in with ${money(g.arr)} in ARR.` : `Tern has ${money(g.arr)} in ARR. That is smaller than you hoped, but you are here.`}</p>${say('priya', 'You came back. There are seven of us now, and we do not agree on much. You have five weeks.')}${say('noor', 'I am on your side. But I cannot carry this alone.')}`, 'Enter the room']
];
function ending(g) {
  const r = g.L.result.result, b = g.bridges;
  return { win: say('priya', 'You are a company. Send the contract.') + (g.L.gone ? '<p>Emeka signs Tern up on a company card. Somewhere, Noor hears the news and cancels a $39 personal plan.</p>' : '<p>Noor cancels a $39 plan on a personal card, and signs in with a company one.</p>'), pilot: say('priya', 'One region, one quarter. Impress me.') + '<p>It is not the deal you wanted. It is a door, and it is open.</p>', loss: say('priya', g.L.result.support >= 45 ? 'Not this time. You were closer than you think.' : 'Most of my colleagues still could not tell me what you do for them. That is your answer.') + '<p>Wes has already put the renewal date in the calendar.</p>' }[r] +
    say('marg', b ? `I wired you emergency money ${b === 1 ? 'once' : b + ' times'}. ${r === 'win' ? 'Today I stop bringing that up.' : 'We should talk about that.'}` : r === 'win' ? 'And you never once called me for emergency money. Remarkable.' : 'You kept the lights on by yourselves. That counts. Go again.');
}
const WHO = [['juno', 'Built the first version of Tern. Cares about customers who stay.'], ['wes', 'Wants bigger names and trusts whatever fills the calendar.'], ['marg', 'Speaks for your investors. They top up the bank between legs and rescue you if it runs dry.'], ['noor', 'Uses Tern on a $39 plan at Northline, and wants the whole airline to have it.'], ['priya', 'Turned you down. Has a big say in whether Northline ever says yes.']];
function story() {
  const g = U.g, pro = typeof U.story === 'number', [h, body, btn] = pro ? PROLOGUE[U.story](g) : BRIEF[g.leg](g);
  return `<div class="tale"><h2>${h}</h2>${body}<div class="row acts"><button class="go" data-a="page">${btn}</button>${pro && U.story ? '<button class="b" data-a="back">Back</button>' : ''}${pro ? '<button class="b" data-a="skip">Skip the story</button>' : ''}</div></div>`;
}
const soFar = () => `<div class="tale"><h2>The story so far</h2><h3 class="gap">Who is who</h3>${WHO.map(([k, x]) => `<div class="say">${face(CAST[k][0])}<div><b>${CAST[k][1]}</b> <span class="note">${CAST[k][2]}</span><br>${x}</div></div>`).join('')}${[...PROLOGUE.map(f => f(E.newGame(U.g.seed, U.g.A))), ...(U.tale || [])].map(x => `<section class="gap"><h3>${x[0]}</h3>${x[1]}</section>`).join('')}<div class="row acts"><button class="go" data-a="leg" data-v="${U.g.leg}">Back to the game</button></div></div>`;

// What was hidden, shown once the leg is over.
const REVEAL = [
  g => {
    const w = E.world1(g.seed), ends = Object.entries({ 'Even split': 'even', 'All ads': 'ads', 'Content first': 'content', 'Retention first': 'keep' }).map(([n, k]) => { const b = E.begin(E.clone(g.L.from), 0); b.L.bot = 1; E.playMix(b, E.MIXES[k]); return [n, E.worth(b)]; });
    return `<div><h3>Hidden channel strength</h3>${bars(Object.entries(w.eff).map(([k, v]) => [CH[k][0], v]), v => v.toFixed(2) + 'x')}<p class="note">1.00x is an average market.</p></div><div><h3>Company worth, same market</h3>${bars([['You', E.worth(g), 1], ...ends])}<p class="note">Worth here means 3 x ARR plus money in the bank, minus $1.5M for each investor rescue. The multiple is made up for scoring.</p></div>`;
  },
  g => {
    const w = E.world2(g.seed), runs = [];
    for (const m in E.MODELS) for (const p of [29, 59, 99, 149, 199, 299, 399, 499]) for (const x of [false, true]) { const b = E.begin(E.clone(g.L.from), 1); b.L.bot = 1; for (let i = 0; i < 4; i++) E.step2(b, { price: p, model: m, premium: x }); runs.push({ m, p, x, v: E.worth(b) }); }
    const top = m => runs.filter(r => r.m === m).sort((a, b) => b.v - a.v)[0];
    return `<div><h3>Best steady price for each model</h3>${bars([['You', E.worth(g), 1], ...Object.keys(E.MODELS).map(m => { const t = top(m); return [`${MODEL[m]}, $${t.p}${t.x ? ', premium' : ''}`, t.v]; })])}<p class="note">Company worth in this same market if you had held one price all year.</p></div><div><h3>What buyers were like</h3><p>Price sensitivity was <b>${w.sens.toFixed(2)}</b>, on a range of 1.05 (relaxed) to 1.75 (touchy).</p><p>They most liked paying <b>${MODEL[Object.entries(w.taste).sort((a, b) => b[1] - a[1])[0][0]].toLowerCase()}</b>.</p></div>`;
  },
  g => `<div class="scroll" style="grid-column:1/-1"><table><thead><tr><th>Segment</th><th>True need</th><th>Message that clicks</th><th>Comfortable price</th></tr></thead><tbody>${E.world3(g.seed).map((s, i) => `<tr><td>${E.SEGMENTS[i]}</td><td>${pct(s.fit)}</td><td>${E.MESSAGES[s.best]}</td><td>$${s.budget}</td></tr>`).join('')}</tbody></table></div>`,
  g => { const w = E.world4(g.seed); return `<div><h3>What really drove revenue</h3>${bars(E.SIGNALS.map((s, i) => [s, w.weight[i]]), v => v.toFixed(2))}<p class="note">Highlighted bars hurt. Event buzz is always worth nothing. The other weights change by market.</p></div><div><h3>All eight cities you could pick</h3>${bars(w.cities.filter(c => !c.past).sort((a, b) => b.rev - a.rev).map(c => [c.name, c.rev / g.A.cac, g.L.open.some(o => o.i === c.i)]))}<p class="note">The ones you opened are highlighted.</p></div>`; },
  g => `<div style="grid-column:1/-1">${hands(g.L.results)}<p class="gap">Forecast error, lower is better: you <b>${g.L.brier.mine.toFixed(2)}</b>, bot <b>${g.L.brier.bot.toFixed(2)}</b>. Guessing 50% on everything gives 0.25.</p></div>`,
  g => { const L = g.L, w = E.world6(g.seed), r = L.result; return `<div><h3>${{ win: 'Northline signed', pilot: 'Northline wants a small pilot', loss: 'Northline passed' }[r.result]}</h3><p>Final support was ${Math.floor(r.support)}. ${r.blocked.length ? `Blocked by ${r.blocked.map(i => E.PEOPLE[i].name).join(' and ')}.` : 'Nobody blocked it.'} Worth ${money(r.add)} in ARR.</p>${path(g)}</div><div><h3>What each one wanted, and final support</h3><p class="note">Highlighted bars are below 45. Support moved a little overnight before the vote.</p>${bars(E.PEOPLE.map((p, i) => [i === 0 && L.gone ? 'Emeka' : p.name, L.support[i], L.support[i] < 45, `${E.NEEDS[w.need[i]]}, ${Math.floor(L.support[i])}`]))}</div>`; }
];
function recap(g) {
  const l = g.L.log, i = g.leg, w = i === 3 && E.world4(g.seed);
  if (i > 3) return '';
  const rows = i === 3 ? l.flatMap(x => x.by.map(b => [w.cities[b.i].name, b.call, b.rev])) : l.map((x, k) => [`${i === 2 ? 'Launch' : 'Quarter'} ${k + 1}`, x.call, i === 2 ? x.add : x.after]);
  return `<div class="two"><div><h3>Your calls</h3><table><thead><tr><th></th><th>Called</th><th>Actual</th><th>Points</th></tr></thead><tbody>${rows.map((r, k) => `<tr><td>${r[0]}</td><td>${money(r[1])}</td><td>${money(r[2])}</td><td>${g.L.calls[k]}</td></tr>`).join('')}</tbody></table></div><div>${lastTurn({ ...l[l.length - 1], call: null })}</div></div>`;
}
function debrief() {
  const g = U.g, s = g.L.score, t = s.total, end = g.leg === 5, all = g.done.filter(x => x != null);
  const mean = all.length ? all.reduce((a, b) => a + b) / all.length : t;
  return intro(end ? Kit.verdict(Math.round(mean), g.L.result.result === 'win') : `${LEGS[g.leg]} leg: ${t >= 75 ? 'smooth landing' : t >= 50 ? 'safe landing' : t >= 30 ? 'bumpy landing' : 'hard landing'}`, end ? `Tern ends at ${money(g.arr)} ARR with ${money(g.cash)} in the bank. ${g.bridges ? `Investors bailed you out ${g.bridges === 1 ? 'once' : g.bridges + ' times'}.` : 'You never needed a bailout.'} ${g.L.result.result === 'win' ? 'You won Northline.' : mean >= 50 ? 'You averaged 50 or more.' : 'It takes an average of 50, or the Northline deal, to survive.'}` : `Your investors add ${money(g.L.raise)} before the next leg. Your ARR, bank balance, reputation and content carry over.`) +
    `<div class="score"><div class="big">${t}</div><p>Results <b>${s.outcome}</b>${g.leg === 4 ? ', how well you placed your engineers' : s.bot ? `, measured against ${s.bot}` : ''}<br>Calls <b>${s.call}</b>${g.leg > 3 ? ', how honest your odds were' : ', how close your forecasts were'}${end && all.length === 6 ? `<br>Average over six legs <b>${Math.round(all.reduce((a, b) => a + b) / 6)}</b>` : ''}${g.L.first != null ? `<br>This was a replay. Your first score, <b>${g.L.first}</b>, stays on the board.` : ''}</p></div>
    ${end ? `<div class="tale">${ending(g)}</div>` : ''}${recap(g)}<div class="two">${REVEAL[g.leg](g)}</div><div class="row acts">${end ? '<button class="go" data-a="new">New market</button>' : `<button class="go" data-a="next">Next leg: ${LEGS[g.leg + 1]}</button>`}<button class="b" data-a="again">Replay this leg, same market</button></div>`;
}
function lab() {
  const T = E.THEORIES[U.lab], room = U.lab === 'room', A = U.A, m = res ? Math.max(...res.map(r => r.hi), 1e-9) : 1, best = res && Math.max(...res.map(r => room ? r.mean : r.mid));
  return intro('Theory lab', 'Pick a claim and run each strategy through the same 200 simulated markets. The answer follows from the assumptions on the right, so change them and see what flips it.') +
    `<div class="two"><div><div class="op">${Object.entries({ budget: 'Budget mix', price: 'Price', focus: 'Launch focus', signal: 'City signal', room: 'Committee' }).map(([k, t]) => `<button data-a="theory" data-v="${k}" aria-pressed="${k === U.lab}">${t}</button>`).join('')}</div>
    <h3 class="gap">${T.ask}</h3><div aria-live="polite">${res.map(r => room ? `<div class="lab"><span>${r.name}</span><div class="rng"><i style="left:0;width:${r.mean * 100}%"></i></div><b>${pct(r.mean)}</b></div>` : `<div class="lab"><span>${r.name}</span><div class="rng"><i style="left:${r.lo / m * 100}%;width:${(r.hi - r.lo) / m * 100}%"></i><u style="left:calc(${r.mid / m * 100}% - 2px)"></u></div><b>${money(r.mid)}</b></div>`).join('')}</div>
    <p class="note">${room ? 'Share of 200 markets where the deal was won outright.' : `Upright mark: middle result, ${T.unit}. Shaded band: 8 in 10 markets land here.`}</p><p>Best here: <b>${res.filter(r => (room ? r.mean : r.mid) === best).map(r => r.name).join(', ')}</b>. This shows what the model implies, not what real buyers do.</p></div>
    ${room ? '<div><h3>Assumptions</h3><p>The committee runs on its own invented rules, so the retention, margin and cost settings do not affect it. Pick another claim to use them.</p></div></div>' : `<div><h3>Assumptions</h3>${[['retLow', 'Yearly retention under $50', 0.1, 1], ['retMid', 'Yearly retention, $50 to $249', 0.1, 1], ['retHigh', 'Yearly retention, $250 and up', 0.1, 1], ['margin', 'Gross margin', 0.2, 0.9]].map(([k, n, a, b]) => slider('a-' + k, n, '', a, b, 0.01, A[k], 'pct')).join('')}${slider('a-cac', 'Cost to win customers', '', 0.5, 2, 0.05, A.cac, 'x')}${slider('a-noise', 'Luck', '', 0, 0.5, 0.01, A.noise, 'pct')}
    <div class="row acts"><button class="go" data-a="play-lab">Play with these</button><button class="b" data-a="reset-lab">Reset to defaults</button></div></div></div>`}`;
}
const SRC = [
  ['Yearly net retention by price', '32% under $50, 61% at $50 to $249, 85% over $250', '<a href="https://chartmogul.com/reports/saas-retention-the-ai-churn-wave/">ChartMogul, December 2025</a>, AI-native companies. The game blends smoothly between bands, so a $39 plan keeps 40%'],
  ['Gross margin', '53%', '<a href="https://www.iconiq.com/growth/insights/state-of-ai-2026">ICONIQ, July 2026</a>, projected 2026 average for AI products'],
  ['Cost of new ARR', 'Tuned to about $1.80 per $1 on an even split', '<a href="https://www.benchmarkit.ai/2025benchmarks">Benchmarkit</a> reports a $2.00 median that includes sales. This is a loose match'],
  ['Retention above $320 a month', 'Climbs to 101% at $2,500', 'Endpoint near Benchmarkit\'s 101% median for all SaaS. The curve is a guess'],
  ['Channel curves, price sensitivity, rivals', 'Different in every market', 'Invented'], ['Segments, cities, deals, people', 'Different in every market', 'Invented'], ['Signal weights and deal odds', 'Different in every market', 'Invented']
];
const about = () => intro('What is real and what is made up', 'A few key numbers come from published benchmarks. Everything else is invented to make trade-offs you can feel. Use Runway to sharpen questions, not to set a real budget.') +
  `<table class="stack gap"><thead><tr><th>Input</th><th>Value in the game</th><th>Where it comes from</th></tr></thead><tbody>${SRC.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>
  <div class="two"><div><h3>Known weak spots</h3><ul><li>Retention rises with price in the data. The game treats price as the cause. In life, pricier products may simply attract steadier customers.</li><li>There is one buyer pool per market and no seasons.</li><li>Worth is 3 x ARR plus money in the bank, a scoring rule rather than a valuation.</li></ul></div>
  <div><h3>Same market, different choices</h3><p>Every market has a number. The same number and the same decisions always give the same result, so replaying one isolates your choice from luck.</p><label for="seed">Market number</label><div class="row" style="margin-top:6px"><input id="seed" type="number" min="1" max="9999" value="${U.g.seed}" style="width:7em;height:44px;padding:0 10px;border:1.5px solid var(--ink);border-radius:6px;background:var(--bg)"><button class="b" data-a="seed">Start this market</button><button class="b" data-a="new">Random market</button></div></div></div>`;

// Four years, sixteen quarters. Polishing a launch adds one.
const PLAN = [5, 4, 2, 2, 2, 1], BEFORE = [0, 5, 9, 11, 13, 15];
const quartersIn = h => h.filter(x => x.t !== 'Start' && x.t !== 'Raise').length;
function clock(g) {
  const start = Math.max(quartersIn(g.L.from.hist), BEFORE[g.leg]), used = start + g.hist.length - g.L.from.hist.length;
  return { used, now: g.L.phase === 'debrief' ? used : used + 1, total: Math.max(16, used + (g.L.phase === 'debrief' ? 0 : Math.max(1, PLAN[g.leg] - g.L.q)) + PLAN.slice(g.leg + 1).reduce((a, b) => a + b, 0)) };
}
const when = n => `Year ${Math.ceil(n / 4)}, quarter ${(n - 1) % 4 + 1}`;
function timeline(g) {
  const c = clock(g), left = c.total - c.used;
  return `<p><b>${when(c.now)}</b> ${left > 1 ? `${left} quarters left to win Northline` : left ? 'Last quarter: win Northline' : 'The four years are up'}</p><div role="img" aria-label="Quarter ${c.now} of ${c.total}">${Array.from({ length: c.total }, (_, i) => `<i class="${i < c.used ? 'did' : i === c.now - 1 ? 'now' : ''}${i % 4 === 3 ? ' yr' : ''}"></i>`).join('')}</div>`;
}
function live() { // numbers that follow the sliders without a redraw
  const g = U.g, d = U.d;
  if ($('#tot')) { const t = Object.values(d.mix).reduce((a, b) => a + b, 0), m = E.runwayMonths(g, t); $('#tot').textContent = money(t); $('#left').textContent = m >= 60 ? 'five years or more' : Math.round(m) + ' months at this pace'; }
  if ($('#mar')) { $('#mar').textContent = pct(E.unit2(g, d.price).margin); $('#ret').textContent = pct(E.retention(g.A, d.price.price)); }
}
function draw(focus) {
  const g = U.g, last = [...g.L.log].reverse().find(l => l.spend), m = E.runwayMonths(g, last ? last.spend : 240e3);
  if (U.view === 'lab' && !res) res = E.experiment(U.lab, U.A);
  $('.stats .in').innerHTML = [['Yearly revenue (ARR)', money(g.arr), g.arr - (U.was || g).arr], ['In the bank', money(g.cash), g.cash - (U.was || g).cash], ['Money lasts', m >= 60 ? '5+ years' : Math.round(m) + ' mo'], ['Reputation', Math.round(g.rep) + ' of 100'], ['Average price a month', '$' + Math.round(g.price)]].map(([a, b, d]) => `<div><span>${a}</span><b>${b}</b>${d && Math.abs(d) >= 500 ? ` <em class="${d < 0 ? 'down' : ''}">${d > 0 ? '+' : ''}${money(d)}</em>` : ''}</div>`).join('');
  const tab = ([k, t]) => `<button data-a="view" data-v="${k}" aria-current="${U.view === k}">${t}</button>`;
  $('.time').innerHTML = timeline(g);
  $('.legs .in').innerHTML = tab(['tale', 'Story']) + LEGS.map((t, i) => `<button data-a="leg" data-v="${i}" aria-current="${U.view === 'leg' && g.leg === i}">${t}${g.done[i] != null ? ' ' + g.done[i] : ''}</button>`).join('') + [['lab', 'Theory lab'], ['about', 'Sources']].map(tab).join('');
  $('#lights').innerHTML = Array.from({ length: 24 }, (_, i) => `<circle cx="${326 + i * 24}" cy="380" r="5" fill="${i < m ? '#ffd36b' : '#55606b'}"/>`).join('');
  const up = E.clamp(Math.log(g.arr / 2e5) / Math.log(30), 0, 1);
  const ground = typeof U.story === 'number' && U.view === 'leg' && U.ask == null;
  ROOT.classList.toggle('pro', ground);
  $('#plane').style.transform = ground ? 'translate(600px,322px) rotate(7deg)' : `translate(600px,${270 - up * 175}px)`;
  $('.panel').innerHTML = U.ask != null ? `<h2>${typeof U.ask === 'number' ? `Jump to ${LEGS[U.ask]}?` : 'Start over?'}</h2><p style="margin-top:10px">${typeof U.ask === 'number' ? 'This starts that leg with a typical company for that stage. It' : 'This'} replaces your current run and clears its scores.</p><div class="row acts"><button class="go" data-a="${typeof U.ask === 'number' ? 'jump' : 'sure'}">${typeof U.ask === 'number' ? 'Jump there' : 'Start over'}</button><button class="b" data-a="stay">Keep my run</button></div>` : U.view === 'lab' ? lab() : U.view === 'about' ? about() : U.view === 'tale' ? soFar() : g.L.phase === 'debrief' ? (U.alert ? `<p class="news">${U.alert}</p>` : '') + debrief() : U.story != null ? story() : (U.alert ? `<p class="news">${U.alert}</p>` : '') + (U.retake ? '<p class="retake">You have seen how this turn went, so your first call still counts for the score. Change anything else you like.</p>' : '') + PLAY[g.leg]() + (g.L.phase === 'vote' ? '' : watch(g.leg));
  live(); save();
  if (focus) { $('.panel').focus({ preventScroll: true }); (ROOT.classList.contains('pro') ? $('.scene') : typeof U.story === 'string' ? $('.scene') : $('.stats')).scrollIntoView({ block: 'start' }); }
}
function over(ask) { U.ask = ask; if (U.g.leg === 5 && U.g.L.phase === 'debrief') DO.sure(); else draw(true); }
function turn(fn, keep = true) {
  prev = E.clone(U.g); U.retake = false; fn(U.g); U.d.call = null;
  U.was = { arr: prev.arr, cash: prev.cash };
  const n = U.g.bridges - prev.bridges;
  U.alert = n > 0 ? `The bank account hit zero. Your investors wired ${money(n * 1e6)} to save you. Your reputation dropped, and the rescue counts against your score.` : '';
  if (!keep) prev = null;
  draw(true);
}
const val = v => v === 'true' ? true : v === 'false' ? false : v !== '' && !isNaN(v) ? +v : v;
const DO = {
  step1: () => turn(g => E.step1(g, { ...U.d.mix, call: U.d.call ?? defCall(g.arr) })),
  step2: () => turn(g => E.step2(g, { ...U.d.price, call: U.d.call ?? defCall(g.arr) })),
  step3: () => turn(g => E.step3(g, { ...U.d.launch, call: U.d.call ?? 3e5 })),
  ask3: v => { E.interview(U.g, +v); prev = null; draw(); },
  city: v => { const c = U.d.city, i = +v; U.d.city = c.includes(i) ? c.filter(x => x !== i) : [...c, i].slice(-2); draw(); },
  step4: () => turn(g => { E.step4(g, U.d.city.map(i => ({ i, call: U.d.calls[i] ?? 3e5 }))); U.d.city = []; }),
  help: v => { const h = U.d.help, i = +v; U.d.help = h.includes(i) ? h.filter(x => x !== i) : [...h, i]; draw(); },
  peek: v => { U.g.L.peeks[v] = 1; prev = null; draw(); },
  step5: () => turn(g => { const o = g.L.q * 5; E.step5(g, [0, 1, 2, 3, 4].map(k => ({ i: o + k, p: U.d.bets[o + k], help: U.d.help.includes(o + k) }))); U.d.help = []; }, false),
  act: (v, el) => { prev = null; E.act6(U.g, { type: el.dataset.t, i: U.d.who, need: U.d.need }); if (el.dataset.t === 'ask') U.d.need = U.g.L.known[U.d.who]; draw(); },
  week: () => { prev = null; E.week6(U.g); draw(); },
  vote: () => turn(g => E.vote6(g, U.d.odds / 100), false),
  undo: () => { if (prev) { const fixed = U.g.L.calls.slice(prev.L.calls.length); U.g = prev; U.g.L.fixed = fixed; prev = null; U.retake = true; U.was = null; U.alert = ''; U.d.city = []; draw(true); } },
  next: () => { E.nextLeg(U.g); begin(U.g); }, again: () => begin(E.restart(U.g), true),
  page: () => { if (typeof U.story === 'number') { U.story = U.story < 2 ? U.story + 1 : 'brief'; } else { (U.tale ||= []).push(BRIEF[U.g.leg](U.g).slice(0, 2)); U.story = null; } draw(true); },
  back: () => { U.story--; draw(true); }, skip: () => { U.skipped = true; U.story = 'brief'; draw(true); },
  new: () => over({ seed: anySeed() }), 'play-lab': () => over({ seed: anySeed(), A: { ...U.A } }),
  sure: () => { const { seed, A } = U.ask; U = fresh(seed, true); if (A) U.A = A; res = null; begin(E.begin(E.newGame(seed, A || {}), 0)); },
  seed: () => over({ seed: E.clamp(Math.round(+$('#seed').value) || 1, 1, 9999) }),
  leg: v => { if (+v === U.g.leg) { U.view = 'leg'; U.ask = null; } else U.ask = +v; draw(); },
  jump: () => { const l = U.ask; U.ask = null; U.tale = []; begin(E.jump(U.g.seed, U.g.A, l)); }, stay: () => { U.ask = null; draw(); },
  view: v => { U.view = v; U.ask = null; draw(); }, theory: v => { U.lab = v; res = null; draw(); },
  'reset-lab': () => { U.A = { ...E.DEFAULTS }; res = null; draw(); },
  set: (v, el) => { const p = el.dataset.k.split('.'), o = p.length > 1 ? U.d[p[0]] : U.d, L = U.d.launch; o[p[p.length - 1]] = val(v); if (el.dataset.k === 'who') U.d.need = U.g.L.known[+v] ?? U.d.need; if (L.seg2 === L.seg) L.seg2 = (L.seg + 1) % 4; draw(); }
};
function begin(g, quiet) { U.g = g; U.was = null; U.alert = ''; U.retake = false; U.story = quiet ? null : 'brief'; U.view = 'leg'; U.d = drafts(); prev = null; draw(true); }
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  const key = ['a', 'k', 'v', 't'].map(k => el.dataset[k] != null ? `[data-${k}="${el.dataset[k]}"]` : '').join('');
  DO[el.dataset.a](el.dataset.v, el);
  if (!document.activeElement || document.activeElement === document.body) ($(key) || $('.panel')).focus({ preventScroll: true });
});
document.addEventListener('input', e => {
  const t = e.target; if (t.type !== 'range' || !ROOT.contains(t)) return;
  const v = +t.value, [k, id] = t.id.split('-'), d = U.d;
  $('#' + t.id + '-o').textContent = FMT[t.dataset.f](v);
  if (k === 'm') d.mix[id] = v; else if (k === 'p') d.price.price = v; else if (k === 'l') d.launch.price = v; else if (k === 'c') d.calls[id] = v; else if (k === 'a') U.A[id] = v; else d[t.id] = v;
  live(); save();
});
document.addEventListener('change', e => { if (ROOT.contains(e.target) && e.target.id.startsWith('a-')) { const id = e.target.id; res = null; draw(); $('#' + id).focus({ preventScroll: true }); } });

const start = data => {
  let old = data && data.U; if (!old) try { old = JSON.parse(localStorage.getItem(KEY)); } catch {}
  U = old && old.g && old.g.v === 1 ? old : fresh(anySeed());
  U.ask = null;
  try { draw(); } catch { U = fresh(anySeed()); draw(); }
};
document.getElementById('paint').innerHTML = `<defs>${Art.defs}</defs>`;
$('.scene svg').innerHTML = Art.runway();
window.Runway = { start, state: () => U, progress: () => ({ leg: LEGS[U.g.leg], over: U.g.leg === 5 && U.g.L.phase === 'debrief', begun: typeof U.story !== 'number', done: U.g.done.filter(x => x != null) }) }; // hub.js starts it
}
