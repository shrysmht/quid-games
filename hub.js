// Home screen, tabs, and the shared shell that runs the six stand-alone games. Runway runs itself in app.js.
{
const K = Kit, $ = s => document.querySelector(s), KEY = 'market-games-1', ORDER = ['plant', 'price', 'beach', 'cities', 'poker', 'room'];
const R = $('#game'), g$ = s => R.querySelector(s), anySeed = () => 1 + Math.floor(Math.random() * 9998);
let H = { runs: {}, best: {}, plays: {} }, view = 'home', sweeps = {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(H)); } catch {} };
const fresh = (id, seed, page = 0, replay = false) => { const s = Games[id].init(seed); return { s, d: Games[id].draft(s, null), page, tab: 'play', was: null, ask: null, replay }; };
const run = id => H.runs[id] ||= fresh(id, anySeed());
const over = u => u.s.t >= Games[view].turns;

const won = (G, s) => !!G.won && G.won(s);

// ---------- home ----------
function runwayArt() { return $('#runway .scene svg').innerHTML.replace(/ id="(plane|lights)"/g, ' id="h-$1"').replace('<g id="h-plane"', '<g transform="translate(560 170) scale(1.1)" id="h-plane"').replace(/ style="[^"]*"/g, ''); }
function home() {
  const p = window.Runway.progress(), avg = p.done.length ? Math.round(K.mean(p.done)) : null;
  const status = id => { const u = H.runs[id], G = Games[id]; return u && u.s.t >= G.turns ? `${won(G, u.s) || u.s.score.total >= 50 ? 'Survived' : 'Eliminated'}, see the debrief` : u && (u.s.t || typeof u.page !== 'number') ? `Continue: ${G.unit.toLowerCase()} ${u.s.t + 1} of ${G.turns}` : 'New'; };
  $('#home .inv').innerHTML = `<b>Player ${K.player}</b>, you have been invited to play.`;
  $('#home .wall').innerHTML = `<a class="box lead" href="#runway"><svg viewBox="150 0 900 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${runwayArt()}</svg><div><h2>Runway</h2><p class="q">The campaign: all six arguments, one company, four years.</p><p>An airline says you are too small to matter. Take Tern from cheap self-serve to its first big deal. Includes the Theory lab.</p><small><span>${p.over ? 'Finished, see the debrief' : p.begun ? 'Continue: ' + p.leg : 'New'}</span>${avg != null ? `<b>Average ${avg}</b>` : '<span>About 40 minutes</span>'}</small></div></a>` +
    ORDER.map(id => { const G = Games[id]; return `<a class="box" data-g="${id}" href="#${id}"><svg viewBox="${id === 'cities' ? '300 20' : '260 14'} 680 392" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${G.art(null)}</svg><div><h2>${G.name}</h2><p class="q">${G.theory}</p><p>${G.blurb}</p><small><span>${status(id)}</span>${H.best[id] != null ? `<b>Best ${H.best[id]}</b>` : `<span>About ${G.mins} minutes</span>`}</small></div></a>`; }).join('');
}

// ---------- one game ----------
const hints = G => `<details class="watch" open><summary>What to look out for</summary><ul>${G.hints.map(x => `<li>${x}</li>`).join('')}</ul><p class="note"><b>How this is scored.</b> ${G.scoring}</p></details>`;
const ask = u => `<h2>${u.ask.t}</h2><p style="margin-top:10px">Your current run will be replaced. Your best score stays.</p><div class="row acts"><button class="go" data-x="sure">Start over</button><button class="b" data-x="stay">Keep playing</button></div>`;
function pages(G, u) {
  const [h, body, btn] = G.prologue[u.page](u.s);
  return `<div class="tale"><h2>${h}</h2>${body}<div class="row acts"><button class="go" data-x="page">${btn}</button>${u.page ? '<button class="b" data-x="back">Back</button>' : ''}<button class="b" data-x="skip">Skip the story</button></div></div>`;
}
function about(G, u) {
  return K.head('About this game', `${G.name} is a small model with a story on top. It is good for sharpening a question. It is not evidence about your own market.`) + K.two(`<h3>What is real and what is made up</h3>${G.real.map(([a, b]) => `<p><b>${a}.</b> ${b}.</p>`).join('')}<h3 class="gap">Scoring</h3><p>${G.scoring}</p><p class="note">${G.worthNote}</p>`,
    `<h3>Same market, different choices</h3><p>Every market has a number. The same number with the same decisions always gives the same result, so replaying one separates your choices from luck.</p><label for="mk">Market number</label><div class="row" style="margin-top:6px"><input id="mk" type="number" min="1" max="9999" value="${u.s.seed}" style="width:7em;height:44px;padding:0 10px;border:1.5px solid var(--ink);border-radius:6px;background:var(--bg)"><button class="b" data-x="market">Start this market</button><button class="b" data-x="new">Random market</button></div>`);
}
function end(G, u) {
  const s = u.s, c = s.score, t = c.total, fmt = G.fmt || K.money, all = sweeps[G.id] ||= K.sweep(G), top = all.slice().sort((a, b) => b.best - a.best)[0];
  return K.head(K.verdict(t, won(G, s)), `${t >= 75 ? 'A great run' : t >= 50 ? 'A solid run' : t >= 35 ? 'A rough run' : 'A hard lesson'} for ${G.company}. ${won(G, s) ? 'You won the vote.' : t >= 50 ? 'You scored 50 or more.' : 'It takes 50 to survive.'}`) +
    `<div class="score"><div class="big">${t}</div><p>Results <b>${c.outcome}</b><br>Calls <b>${c.calls}</b><br>${u.replay ? 'You had seen this market before, so this run does not change your best score.' : `Best so far <b>${H.best[G.id]}</b>`}</p></div><div class="tale">${G.ending(s)}</div>` +
    K.two(`<h3>You against other strategies, same market</h3>${K.bars([['You', c.mine, 1], ...Object.entries(c.bots)], fmt)}<p class="note">${G.worthNote}</p>`,
      `<h3>Would it hold in other markets?</h3>${K.bars(all.map(x => [x.name, x.best]), K.pct)}<p class="note">Each strategy played 100 other markets. The bar shows how often it came out on top, ties included. Here <b>${top.name.toLowerCase()}</b> did best most often. That follows from the rules of this game, not from real buyers.</p>`) +
    G.reveal(s) + `<h3 class="gap">Your calls</h3>${G.callRows(s).length ? K.table(['', 'You called', G.callHead || 'Actual', 'Points'], G.callRows(s)) : '<p>You made no calls.</p>'}` +
    `<div class="row acts"><button class="go" data-x="new">New market</button><button class="b" data-x="again">Replay this market</button><a class="b" href="#home" style="text-decoration:none;color:inherit;border-radius:6px;min-height:44px;display:flex;align-items:center">All games</a></div>`;
}
function story(G, u) {
  const s0 = G.init(u.s.seed);
  return `<div class="tale"><h2>The story</h2>${G.prologue.map(f => f(s0)).map(p => `<section class="gap"><h3>${p[0]}</h3>${p[1]}</section>`).join('')}<div class="row acts"><button class="go" data-x="tab" data-v="play">Back to the game</button></div></div>`;
}
function live() {
  const G = Games[view], u = run(view); if (!G.live || u.tab !== 'play' || typeof u.page === 'number' || over(u)) return;
  for (const [id, v] of Object.entries(G.live(u.s, u.d))) { const el = document.getElementById(id); if (el) el.innerHTML = v; const q = id.startsWith('p-') && document.getElementById('q' + id.slice(1)); if (q) q.innerHTML = v; }
}
function draw(focus) {
  const G = Games[view], u = run(view), s = u.s, pro = typeof u.page === 'number' && u.tab === 'play', done = over(u), sl = R.querySelector('.board')?.scrollLeft;
  R.dataset.g = view; R.classList.toggle('pro', pro);
  const hero = g$('.scene'); hero.hidden = !!G.noHero && !pro && !done;
  hero.innerHTML = `<svg viewBox="0 0 1200 420" preserveAspectRatio="xMidY${['cities', 'poker', 'room'].includes(view) ? 'Mid' : 'Max'} slice" aria-hidden="true">${G.art(pro ? null : s)}</svg><h1>${G.name}<small>${G.theory}</small></h1>`;
  const left = G.turns - s.t;
  g$('.time').innerHTML = `<p><b>${done ? 'Finished' : G.when(s.t)}</b> ${done ? '' : `${left} ${G.unit.toLowerCase()}${left === 1 ? '' : 's'} left ${G.left}`}</p><div role="img" aria-label="${s.t} of ${G.turns} done">${Array.from({ length: G.turns }, (_, i) => `<i class="${i < s.t ? 'did' : i === s.t ? 'now' : ''}${G.years && i % 4 === 3 ? ' yr' : ''}"></i>`).join('')}</div>`;
  g$('.stats .in').innerHTML = G.stats(s).map(([a, b], i) => `<div><span>${a}</span><b>${b}</b>${u.was && i < 2 && u.was[i] !== b ? ` <em>was ${u.was[i]}</em>` : ''}</div>`).join('');
  g$('.legs .in').innerHTML = [['play', done ? 'Debrief' : 'Play'], ['story', 'Story'], ['about', 'About this game']].map(([k, t]) => `<button data-x="tab" data-v="${k}" aria-current="${u.tab === k}">${t}</button>`).join('');
  g$('.panel').innerHTML = u.ask ? ask(u) : u.tab === 'story' ? story(G, u) : u.tab === 'about' ? about(G, u) : pro ? pages(G, u) : done ? end(G, u) : `${G.beat(s) ? `<div class="tale" style="margin:0 0 24px">${G.beat(s)}</div>` : ''}${G.play(s, u.d)}${hints(G)}`;
  live(); save();
  const b = R.querySelector('.board'); if (b) b.scrollLeft = sl ?? (b.scrollWidth - b.clientWidth) / 2;
  if (focus) { g$('.panel').focus({ preventScroll: true }); (pro || done ? hero : g$('.stats')).scrollIntoView({ block: 'start' }); }
}
const put = (o, path, v) => { const p = path.split('.'); p.slice(0, -1).forEach(k => { o = o[k]; }); o[p[p.length - 1]] = v; };
const val = v => v === 'true' ? true : v === 'false' ? false : v !== '' && !isNaN(v) ? +v : v;
const start = (seed, replay) => { H.runs[view] = fresh(view, seed, null, replay); draw(true); };
const replace = (seed, replay, t) => { const u = run(view); if (over(u) || !u.s.t) start(seed, replay); else { u.ask = { seed, replay, t }; draw(true); } };
const DO = {
  set: (v, el) => { put(run(view).d, el.dataset.k, val(v)); draw(); },
  do: (v, el) => { const u = run(view); Games[view].acts[el.dataset.n](u.s, u.d, v); draw(); },
  step: () => {
    const G = Games[view], u = run(view), s = u.s; if (over(u)) return; u.was = G.stats(s).map(x => x[1]);
    G.step(s, u.d); if (G.after) G.after(s);
    if (over(u)) { K.finish(G, s); H.plays[view] = (H.plays[view] || 0) + 1; if (!u.replay) H.best[view] = Math.max(H.best[view] ?? 0, s.score.total); } else u.d = G.draft(s, u.d);
    draw(true);
  },
  page: () => { const u = run(view); u.page = u.page + 1 < Games[view].prologue.length ? u.page + 1 : null; draw(true); }, back: () => { run(view).page--; draw(true); }, skip: () => { run(view).page = null; draw(true); },
  tab: v => { const u = run(view); u.tab = v; u.ask = null; draw(); },
  new: () => replace(anySeed(), false, 'Start a new market?'), again: () => replace(run(view).s.seed, true, 'Replay this market?'),
  market: () => { const n = Math.round(K.clamp(+$('#mk').value || 1, 1, 9999)); replace(n, n === run(view).s.seed, `Start market ${n}?`); },
  sure: () => { const a = run(view).ask; start(a.seed, a.replay); }, stay: () => { run(view).ask = null; draw(); }
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-x]'); if (!el || el.disabled) return;
  const key = ['x', 'n', 'k', 'v'].map(k => el.dataset[k] != null ? `[data-${k}="${el.dataset[k]}"]` : '').join('');
  DO[el.dataset.x](el.dataset.v, el);
  if (!document.activeElement || document.activeElement === document.body) (g$(key) || g$('.panel')).focus({ preventScroll: true });
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('isle')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
document.addEventListener('input', e => {
  const t = e.target; if (t.type !== 'range' || !R.contains(t)) return;
  put(run(view).d, t.dataset.k, +t.value); $('#' + t.id + '-o').textContent = K.FMT[t.dataset.f](+t.value); live(); save();
});

// ---------- tabs ----------
function show(first) {
  const h = location.hash.slice(1); view = h === 'runway' || Games[h] ? h : 'home';
  $('#tabs .in').innerHTML = [['home', 'Home'], ['runway', 'Runway'], ...ORDER.map(k => [k, Games[k].name])].map(([k, t]) => `<a href="#${k}" ${k === view ? 'aria-current="page"' : ''}>${t}</a>`).join('');
  $('#home').hidden = view !== 'home'; $('#runway').hidden = view !== 'runway'; R.hidden = !Games[view];
  if (view === 'home') home(); else if (Games[view]) { try { draw(); } catch { delete H.runs[view]; draw(); } }
  const on = $('#tabs [aria-current]'), bar = $('#tabs .in'); bar.scrollLeft = on.offsetLeft - bar.clientWidth / 2 + on.clientWidth / 2;
  if (!first) scrollTo(0, 0);
}
addEventListener('hashchange', () => show());
const hot = window.claude?.hot;
const boot = data => {
  let old = data && data.H; if (!old) try { old = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (old && old.runs) H = { ...H, ...old };
  H.player ||= 1 + Math.floor(Math.random() * 456); K.player = String(H.player).padStart(3, '0'); save();
  window.Runway.start(data); show(true);
};
hot?.snapshot?.(() => ({ U: window.Runway.state(), H }));
hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
