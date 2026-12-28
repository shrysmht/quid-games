// Shared pieces for the six stand-alone games: text helpers, controls, scoring. No DOM access here,
// so the games can be run and tested without a browser.
const Games = {};
const Kit = (() => {
  const { clamp, clone, mean } = Engine;
  const money = x => { const a = Math.abs(x), s = x < 0 ? '-$' : '$'; return a >= 999.5e3 ? s + (a / 1e6).toFixed(2) + 'M' : a >= 1e3 ? s + Math.round(a / 1e3) + 'K' : s + Math.round(a); };
  const pct = x => Math.round(x * 100) + '%';
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const FMT = { money, pct, off: v => +v ? v + '% off' : 'None', usd: v => '$' + v, w: v => (v > 0 ? '+' : '') + v };
  // Sliders and options write straight to the draft at path k, for example "mix.search".
  const slider = (k, name, hint, min, max, step, val, fmt) => { const id = 's-' + k.replace(/\./g, '-'); return `<label class="sl" for="${id}"><span>${name}${hint ? `<br><small>${hint}</small>` : ''}</span><output id="${id}-o">${FMT[fmt](val)}</output><input type="range" id="${id}" data-k="${k}" data-f="${fmt}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`; };
  const opts = (k, list, cur) => `<div class="op">${list.map(([v, t, off]) => `<button data-x="set" data-k="${k}" data-v="${v}" aria-pressed="${String(v) === String(cur)}" ${off ? 'disabled' : ''}>${t}</button>`).join('')}</div>`;
  const act = (name, t, v = '', off = false, cls = 'b') => `<button class="${cls}" data-x="do" data-n="${name}" data-v="${v}" ${off ? 'disabled' : ''}>${t}</button>`;
  const go = (t, off) => `<div class="row acts"><button class="go" data-x="step" ${off ? 'disabled' : ''}>${t}</button></div>`;
  const bars = (rows, fmt = money) => { const m = Math.max(...rows.map(r => Math.abs(r[1])), 1e-9); return rows.map(r => `<div class="bar"><span>${r[0]}</span><i class="${r[1] < 0 || r[2] ? 'neg' : ''}" style="width:${Math.abs(r[1]) / m * 100}%"></i><b>${r[3] || fmt(r[1])}</b></div>`).join(''); };
  const call = (inner, note = 'Accuracy is 40% of your score.') => `<div class="call"><p style="margin:0 0 4px"><b>Call it first.</b> ${note}</p>${inner}</div>`;
  const table = (head, rows) => `<div class="scroll"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const two = (a, b) => `<div class="two"><div>${a}</div><div>${b}</div></div>`;
  const head = (t, p) => `<h2>${t}</h2><p style="margin-top:10px">${p}</p>`;
  const news = t => t ? `<p class="news">${t}</p>` : '';
  const trend = (xs, name, fmt = money) => { if (xs.length < 2) return ''; const m = Math.max(...xs, 1e-9); return `<div class="gap"><h3>${name}</h3><div class="hist" role="img" aria-label="${name}: ${xs.map(x => fmt(x)).join(', ')}">${xs.map(x => `<div style="height:${Math.max(0, x) / m * 100}%" title="${fmt(x)}"></div>`).join('')}</div><p class="note row" style="justify-content:space-between"><span>Start: ${fmt(xs[0])}</span><span>Now: ${fmt(xs[xs.length - 1])}</span></p></div>`; };
  // Won or lost, never by color alone.
  const mark = (won, word = won ? 'Won' : 'Lost') => `<span class="mk ${won ? 'yes' : 'no'}"><svg viewBox="0 0 20 20" role="img" aria-label="${word}"><path d="${won ? 'M3.500 10.500 8 15 16.500 5' : 'M5 5l10 10M15 5 5 15'}"/></svg></span>`;
  // 50 is what the common habit scores, so reaching it is surviving. Winning the final deal also counts.
  const verdict = (score, won) => `Player ${Kit.player || '001'}: ${won || score >= 50 ? 'you survived' : 'eliminated'}`;
  const say = (p, line) => `<div class="say">${Art.face(p.name)}<div><b>${p.name}</b> <span class="note">${p.job}</span><p>${line}</p></div></div>`;

  // ---------- running a game without a player ----------
  function autoplay(G, seed, bot) { const s = G.init(seed); let n = 0; while (s.t < G.turns && n++ < 99) G.bots[bot](s); return s; }
  // 50 = the common habit, 100 = the strong strategy, both played in this same market.
  function ladder(mine, usual, strong, floor) { return Math.round(clamp(50 + 50 * (mine - usual) / Math.max(strong - usual, floor), 0, 100)); }
  function finish(G, s) {
    const bots = Object.fromEntries(Object.keys(G.bots).map(b => [b, G.worth(autoplay(G, s.seed, b))]));
    const mine = G.worth(s), outcome = G.outcome ? G.outcome(s) : ladder(mine, bots[G.usual], bots[G.strong], G.floor);
    const calls = Math.round(mean(s.calls));
    s.score = { mine, bots, outcome, calls, total: Math.round(outcome * 0.6 + calls * 0.4) };
  }
  // The same strategies across many markets: does the lesson hold, or was it this market?
  function sweep(G, runs = 100) {
    const names = Object.keys(G.bots), sum = names.map(() => 0), best = names.map(() => 0);
    for (let k = 0; k < runs; k++) { const v = names.map(n => G.worth(autoplay(G, 5000 + k * 13, n))), top = Math.max(...v); v.forEach((x, i) => { sum[i] += x / runs; if (x === top) best[i]++; }); }
    return names.map((n, i) => ({ name: n, mean: sum[i], best: best[i] / runs }));
  }
  return { ...Engine, money, pct, esc, FMT, slider, opts, act, go, bars, call, table, two, head, news, trend, mark, verdict, say, autoplay, ladder, finish, sweep };
})();
