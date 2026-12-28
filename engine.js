// Runway market engine. Pure functions over a plain-JSON game state, no DOM.
// Same seed + same decisions = same result, so a replay isolates the decision.
const Engine = (() => {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const clone = o => JSON.parse(JSON.stringify(o));

  // ---------- seeded randomness ----------
  function rng(seed, tag) {
    let h = 2166136261 ^ seed;
    for (const c of String(tag)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => {
      h = (h + 0x6d2b79f5) | 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const between = (r, a, b) => a + (b - a) * r();
  const bell = r => (r() + r() + r() + r() - 2) / 0.577; // roughly normal, sd 1
  const shuffle = (r, xs) => {
    const a = xs.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  // ---------- assumptions the player can change ----------
  const DEFAULTS = {
    retLow: 0.32,  // annual net revenue retention under $50/month (ChartMogul)
    retMid: 0.61,  // $50-249/month (ChartMogul)
    retHigh: 0.85, // over $250/month (ChartMogul)
    margin: 0.53,  // AI product gross margin (ICONIQ projection for 2026)
    cac: 1,        // multiplier on acquisition cost; 1 aims near $2 per $1 (Benchmarkit)
    noise: 0.12    // invented
  };

  function newGame(seed, A) {
    return {
      v: 1, seed, A: { ...DEFAULTS, ...A },
      cash: 3e6, arr: 3e5, rep: 50, vis: 0, price: 39, margin: (A && A.margin) || DEFAULTS.margin,
      bridges: 0, leg: 0, done: [], hist: [{ t: 'Start', arr: 3e5, cash: 3e6 }], L: null
    };
  }

  // Annual net retention by monthly price, joined on a log scale.
  function retention(A, price) {
    const pts = [[25, A.retLow], [120, A.retMid], [320, A.retHigh], [2500, Math.min(1.01, A.retHigh + 0.16)]];
    if (price <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (price <= pts[i][0]) {
      const [p0, r0] = pts[i - 1], [p1, r1] = pts[i];
      return r0 + (r1 - r0) * Math.log(price / p0) / Math.log(p1 / p0);
    }
    return pts[3][1];
  }

  const teamCost = s => 140e3 + s.arr * 0.09;
  const worth = s => 3 * s.arr + s.cash - 1.5e6 * s.bridges; // a rescue costs more than it brings
  // After a take-back the first call's points stand, since the player has seen the result.
  const score = (s, pts) => s.L.calls.push(s.L.fixed && s.L.fixed.length ? s.L.fixed.shift() : pts);
  const burn = s => teamCost(s) - s.arr / 4 * s.margin;
  const runwayMonths = (s, spend = 0) => { const b = burn(s) + spend; return b <= 0 ? 60 : clamp(s.cash / b * 3, 0, 60); };

  // One quarter of running the company.
  function quarter(s, { spend = 0, add = 0, addPrice = s.price, addMargin = s.margin, churnCut = 0, label = '' }) {
    const lost = s.arr * (1 - Math.pow(retention(s.A, s.price), 0.25)) * (1 - churnCut);
    const gross = s.arr / 4 * s.margin, team = teamCost(s), before = s.arr;
    const kept = s.arr - lost;
    s.arr = kept + add;
    if (s.arr > 0 && add > 0) {
      s.price = Math.exp((kept * Math.log(s.price) + add * Math.log(addPrice)) / s.arr);
      s.margin = (kept * s.margin + add * addMargin) / s.arr;
    }
    s.cash += gross - team - spend;
    let bridge = 0;
    while (s.cash < 0) { s.cash += 1e6; bridge += 1e6; s.bridges++; s.rep = clamp(s.rep - 12, 0, 100); }
    s.hist.push({ t: label, arr: s.arr, cash: s.cash });
    return { before, lost, add, after: s.arr, spend, gross, team, bridge };
  }

  // ---------- leg plumbing ----------
  const callPoints = (guess, actual, tol = 0.2) => Math.round(100 * clamp(1 - Math.abs(guess - actual) / (Math.max(Math.abs(actual), 1) * tol), 0, 1));
  const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
  function versus(mine, bot) { return Math.round(clamp(50 + 320 * (mine - bot) / Math.max(bot, 1e6), 0, 100)); }

  function begin(s, leg) {
    s.leg = leg;
    s.L = null;
    const from = clone(s);
    s.L = { phase: 'play', q: 0, calls: [], log: [], from };
    if (leg === 1) s.L.rivals = { thrift: 29, abbey: 299 };
    if (leg === 2) s.L.intel = {};
    if (leg === 3) s.L.open = [];
    if (leg === 4) { s.L.peeks = {}; s.L.results = []; }
    if (leg === 5) startCommittee(s);
    return s;
  }
  function restart(s) { const first = s.done[s.leg], f = begin(clone(s.L.from), s.leg); if (first != null) f.L.first = first; return f; }

  function finish(s, outcome, bot) {
    const call = Math.round(mean(s.L.calls)), total = Math.round(outcome * 0.6 + call * 0.4);
    s.L.phase = 'debrief';
    s.L.score = { outcome, call, total, bot };
    s.done[s.leg] = s.L.first ?? total;
    s.L.raise = Math.round(clamp(s.arr * 0.4 + s.rep * 8e3, 0.5e6, 2.5e6) / 1e5) * 1e5;
  }
  function nextLeg(s) {
    if (s.leg >= 5) return s;
    s.cash += s.L.raise;
    s.hist.push({ t: 'Raise', arr: s.arr, cash: s.cash });
    return begin(s, s.leg + 1);
  }
  // Typical company for someone who jumps straight to a leg.
  function jump(seed, A, leg) {
    const s = newGame(seed, A);
    const t = [[3e6, 3e5, 50, 0, 39], [3e6, 5.5e5, 55, 2.5e5, 39], [3.4e6, 9e5, 58, 2.5e5, 110], [4e6, 1.7e6, 62, 2.5e5, 260], [4.5e6, 2.6e6, 65, 2.5e5, 320], [5e6, 3.3e6, 68, 2.5e5, 380]][leg];
    [s.cash, s.arr, s.rep, s.vis, s.price] = t;
    s.hist = [{ t: 'Start', arr: s.arr, cash: s.cash }];
    return begin(s, leg);
  }
  function runBot(s, bot) { const b = begin(clone(s.L.from), s.leg); bot(b); return worth(b); }

  // ---------- leg 1: budget ----------
  const CHANNELS = ['search', 'social', 'content', 'events', 'onboard'];
  const NEWS = [
    { id: 'auction', text: 'A big rival floods the LinkedIn ad auction. Paid social works 35% less well this quarter.' },
    { id: 'cited', text: 'AI assistants start citing your category. Content works 40% better this quarter.' },
    { id: 'bug', text: 'A model update breaks a popular feature. More customers leave this quarter.' },
    { id: 'expo', text: 'Your industry conference is this quarter. Events work 60% better.' }
  ];
  function world1(seed) {
    const r = rng(seed, 'budget'), eff = {};
    for (const c of ['search', 'social', 'content', 'events']) eff[c] = between(r, 0.6, 1.4);
    const ev = shuffle(r, NEWS).slice(0, 3);
    return { eff, news: [null, ev[0], null, ev[1], ev[2]] };
  }
  const CURVE = { search: [100e3, 90e3], social: [120e3, 150e3], content: [190e3, 290e3], events: [70e3, 90e3] };
  function channelYield(s, w, c, x) {
    const [max, half] = CURVE[c], y = x / s.A.cac;
    return max * w.eff[c] * y / (y + half);
  }
  function step1(s, d) {
    const w = world1(s.seed), q = s.L.q, n = w.news[q], r = rng(s.seed, 'b' + q);
    s.vis = s.vis * 0.7 + d.content;
    const boost = 0.75 + s.rep / 200, by = {};
    for (const c of ['search', 'social', 'content', 'events']) {
      let v = channelYield(s, w, c, c === 'content' ? s.vis : d[c]) * boost * Math.exp(bell(r) * s.A.noise);
      if (n && n.id === 'auction' && c === 'social') v *= 0.65;
      if (n && n.id === 'cited' && c === 'content') v *= 1.4;
      if (n && n.id === 'expo' && c === 'events') v *= 1.6;
      by[c] = v;
    }
    let cut = 0.45 * d.onboard / (d.onboard + 70e3);
    if (n && n.id === 'bug') cut -= 0.35;
    const spend = CHANNELS.reduce((a, c) => a + d[c], 0);
    const add = by.search + by.social + by.content + by.events;
    s.rep = clamp(s.rep + d.events / 60e3 + d.onboard / 50e3 - 1.5, 0, 100);
    const res = quarter(s, { spend, add, churnCut: cut, label: 'Q' + (q + 1) });
    if (d.call != null) score(s, callPoints(d.call, s.arr));
    s.L.log.push({ ...res, by, d: { ...d }, call: d.call, news: n && n.text });
    s.L.q++;
    if (s.L.q === 5 && !s.L.bot) finish(s, versus(worth(s), runBot(s, b => { b.L.bot = 1; playMix(b, MIXES.even); })), 'an even split');
    return res;
  }
  const MIXES = {
    even: { search: 60e3, social: 60e3, content: 60e3, events: 60e3, onboard: 60e3 },
    ads: { search: 150e3, social: 150e3, content: 0, events: 0, onboard: 0 },
    content: { search: 40e3, social: 0, content: 200e3, events: 0, onboard: 60e3 },
    keep: { search: 80e3, social: 0, content: 80e3, events: 0, onboard: 140e3 }
  };
  function playMix(s, m) { for (let i = 0; i < 5; i++) step1(s, m); }

  // ---------- leg 2: pricing ----------
  const MODELS = { flat: { use: 1.5, pull: 0.2 }, usage: { use: 1, pull: -0.05 }, hybrid: { use: 1.2, pull: 0.1 }, outcome: { use: 1.25, pull: 0.35 } };
  function world2(seed) {
    const r = rng(seed, 'price'), taste = {};
    for (const m in MODELS) taste[m] = between(r, -0.4, 0.4);
    return { taste, sens: between(r, 1.05, 1.75) };
  }
  function unit2(s, d) {
    const cost = 39 * (1 - s.A.margin) / 1.5 * MODELS[d.model].use * (d.premium ? 2 : 1) * Math.pow(d.price / 39, 0.72);
    const paid = d.model === 'outcome' ? d.price * (d.premium ? 0.95 : 0.75) : d.price;
    return { cost, paid, margin: clamp(1 - cost / paid, -0.5, 0.95) };
  }
  function share2(s, d, w) {
    const pull = (q, p) => Math.exp(1.5 * q - w.sens * Math.log(p / 40));
    const me = pull(d.premium ? 1.1 : 1, d.price) * Math.exp(MODELS[d.model].pull + w.taste[d.model] + (s.rep - 50) / 80);
    const thrift = pull(0.8, s.L.rivals.thrift), abbey = pull(1.75, s.L.rivals.abbey), none = 6;
    const all = me + thrift + abbey + none;
    return { me: me / all, thrift: thrift / all, abbey: abbey / all, none: none / all };
  }
  function step2(s, d) {
    const w = world2(s.seed), q = s.L.q, r = rng(s.seed, 'p' + q), u = unit2(s, d), sh = share2(s, d, w);
    const pool = 900 / s.A.cac * (0.8 + s.vis / 12e5) * (1 + q * 0.06) * Math.exp(bell(r) * s.A.noise);
    const buyers = pool * sh.me, add = buyers * u.paid * 12;
    const shown = { ...s.L.rivals };
    const res = quarter(s, { spend: 200e3, add, addPrice: u.paid, addMargin: u.margin, label: 'Price Q' + (q + 1) });
    s.L.rivals.thrift = Math.round(clamp(d.price * 0.72, 15, 90));
    s.L.rivals.abbey = Math.round(clamp(s.L.rivals.abbey * (sh.abbey < 0.16 ? 0.86 : 1.04), 140, 480));
    if (d.call != null) score(s, callPoints(d.call, s.arr));
    s.L.log.push({ ...res, d: { ...d }, share: sh, buyers, unit: u, call: d.call, rivals: shown });
    s.L.q++;
    if (s.L.q === 4 && !s.L.bot) finish(s, versus(worth(s), runBot(s, b => { b.L.bot = 1; playPrice(b, 39, 'flat'); })), 'staying at $39 flat');
    return res;
  }
  function playPrice(s, price, model = 'hybrid') { for (let i = 0; i < 4; i++) step2(s, { price, model, premium: false }); }

  // ---------- leg 3: launch ----------
  const SEGMENTS = ['Online shops', 'Law firms', 'Clinics', 'Software makers'];
  const MESSAGES = ['Cuts support cost', 'Answers in seconds', 'Every answer is auditable', 'Fits your current tools'];
  const WIDTH = [1, 0.62, 0.34]; // strength per segment when aiming at 1, 2 or all 4
  function world3(seed) {
    const r = rng(seed, 'launch'), best = shuffle(r, [0, 1, 2, 3]), fits = shuffle(r, [0.9, 0.62, 0.45, 0.28]);
    return SEGMENTS.map((_, i) => ({ size: between(r, 0.9e6, 1.5e6), fit: clamp(fits[i] + between(r, -0.06, 0.06), 0.1, 1), best: best[i], budget: Math.round(between(r, 180, 900) / 10) * 10 }));
  }
  function interview(s, i) {
    const w = world3(s.seed)[i], r = rng(s.seed, 'iv' + i);
    s.cash -= 70e3;
    s.L.intel[i] = { pain: clamp(Math.round(w.fit * 10 + bell(r) * 0.9), 1, 10), best: r() < 0.8 ? w.best : Math.floor(r() * 4), budget: Math.round(w.budget * between(r, 0.9, 1.1) / 10) * 10 };
  }
  function targets(d) { return d.width === 0 ? [d.seg] : d.width === 1 ? [d.seg, d.seg2] : [0, 1, 2, 3]; }
  function step3(s, d) {
    const w = world3(s.seed), q = s.L.q, r = rng(s.seed, 'l' + q);
    const polishNow = d.polish && !s.L.polished;
    if (polishNow) { quarter(s, { label: 'Polish' }); s.L.polished = true; }
    const ready = s.L.polished ? 1 : 0.72, by = [];
    for (const i of targets(d)) {
      const g = w[i], msg = g.best === d.msg ? 1 : 0.5, afford = 1 / (1 + Math.pow(d.price / (g.budget * 1.3), 3));
      const again = s.L.log.some(l => l.by.some(b => b.i === i)) ? 0.6 : 1;
      by.push({ i, add: g.size * g.fit * msg * afford * 1.25 * ready * WIDTH[d.width] * again * (0.7 + s.rep / 170) / s.A.cac * Math.exp(bell(r) * s.A.noise), msgOk: msg === 1, afford });
    }
    const add = by.reduce((a, b) => a + b.add, 0);
    const res = quarter(s, { spend: 450e3, add, addPrice: d.price, addMargin: clamp(s.margin + 0.06, 0, 0.75), label: 'Launch ' + (q + 1) });
    s.rep = clamp(s.rep + (polishNow ? 4 : s.L.polished ? 0 : -3) + (add > 4e5 ? 4 : 0), 0, 100);
    if (d.call != null) score(s, callPoints(d.call, add, 0.6));
    s.L.log.push({ ...res, d: { ...d }, by, call: d.call });
    s.L.q++;
    if (s.L.q === 2 && !s.L.bot) finish(s, versus(worth(s), runBot(s, b => { b.L.bot = 1; playLaunch(b, 2); })), 'launching to everyone');
    return res;
  }
  // Bot: interviews everyone, then launches at the best-looking segments.
  function playLaunch(s, width) {
    if (width < 2) for (let i = 0; i < 4; i++) interview(s, i);
    for (let k = 0; k < 2; k++) {
      if (width === 2) { step3(s, { width, seg: 0, msg: k, price: 300, polish: false }); continue; }
      const order = [0, 1, 2, 3].sort((a, b) => s.L.intel[b].pain - s.L.intel[a].pain), a = order[width === 0 ? k : k * 2];
      step3(s, { width, seg: a, seg2: order[width === 0 ? 3 : k * 2 + 1], msg: s.L.intel[a].best, price: s.L.intel[a].budget, polish: false });
    }
  }

  // ---------- leg 4: territories ----------
  const CITIES = [['Port Calder', 12, 30], ['Ashmere', 27, 62], ['Dunlow', 40, 24], ['Vista Roja', 22, 84], ['Kestrel Bay', 88, 34], ['Millgate', 56, 44], ['Orrin Falls', 63, 16], ['Saltmarsh', 78, 72], ['Tamber', 46, 74], ['Northwick', 30, 12], ['Juniper Flats', 68, 60], ['Halden', 90, 14]];
  const SIGNALS = ['Target firms', 'AI job ads', 'Free sign-ups', 'Rival presence', 'Event buzz'];
  function world4(seed) {
    const r = rng(seed, 'cities'), pos = shuffle(r, [0.56, 0.3, 0.14]), weight = [pos[0], pos[1], pos[2], -between(r, 0.1, 0.3), 0];
    const cities = CITIES.map(([name, x, y], i) => {
      const sig = SIGNALS.map(() => Math.round(between(r, 1, 10)));
      const pull = sig.reduce((a, v, k) => a + v * weight[k], 0);
      const rev = Math.round(clamp((pull - 1.6) * 135e3 * Math.exp(bell(r) * 0.1), 20e3, 11e5) / 1e3) * 1e3;
      return { i, name, x, y, sig, rev, past: i > 7 };
    });
    return { weight, cities };
  }
  function step4(s, picks) { // picks: [{i, call}]
    const w = world4(s.seed), q = s.L.q;
    const by = picks.map(p => ({ i: p.i, call: p.call, rev: w.cities[p.i].rev / s.A.cac }));
    const add = by.reduce((a, b) => a + b.rev, 0);
    const res = quarter(s, { spend: 500e3, add, addPrice: 350, label: 'Cities ' + (q + 1) });
    for (const b of by) { s.L.open.push(b); if (b.call != null) score(s, callPoints(b.call, b.rev, 0.6)); }
    s.L.log.push({ ...res, by });
    s.L.q++;
    if (s.L.q === 2 && !s.L.bot) finish(s, versus(worth(s), runBot(s, b => { b.L.bot = 1; playCities(b, 4); })), 'chasing event buzz');
    return res;
  }
  function playCities(s, signal) {
    const c = world4(s.seed).cities.filter(c => !c.past).sort((a, b) => b.sig[signal] - a.sig[signal]);
    for (let k = 0; k < 2; k++) step4(s, [{ i: c[k * 2].i }, { i: c[k * 2 + 1].i }]);
  }

  // ---------- leg 5: pipeline ----------
  const FIRMS = ['Brightwater Foods', 'Corvus Freight', 'Linden Mutual', 'Tallgrass Energy', 'Pike & Rowan', 'Oslo Street Bank', 'Meridian Tiles', 'Fernhill Schools', 'Quarry Hotels', 'Atlas Dental'];
  const NOTES = [
    ['The budget holder asked legal for the contract template.', 1.5], ['Their team built a workflow on the trial without asking you.', 1.2],
    ['Your contact says the decision is "basically done". Nobody else has replied.', -1.0], ['A hiring freeze was announced on Friday.', -1.5],
    ['They asked for a security review date.', 1.0], ['The rival is already installed in one department.', -1.1]
  ];
  const sig = x => 1 / (1 + Math.exp(-x));
  function world5(seed) {
    const r = rng(seed, 'deals'), names = shuffle(r, FIRMS);
    return names.map((name, i) => {
      const contacts = 1 + Math.floor(r() * 6), silent = Math.floor(between(r, 1, 40)), trial = Math.floor(between(r, 0, 100)), opens = Math.floor(between(r, 2, 40)), size = Math.round(between(r, 60, 260)) * 1e3;
      const note = Math.floor(r() * NOTES.length);
      const logit = -0.9 + (contacts - 3.2) * 0.42 - (silent - 16) * 0.055 + (trial - 45) * 0.022 + NOTES[note][1];
      const bot = clamp(sig((opens - 20) * 0.09 + (size - 150e3) / 15e4), 0.08, 0.92);
      return { i, name, contacts, silent, trial, opens, size, note: NOTES[note][0], logit, bot, roll: r() };
    });
  }
  function step5(s, picks) { // picks: [{i, p, help}] for five deals
    const w = world5(s.seed), q = s.L.q;
    const by = picks.map(k => {
      const d = w[k.i], p = sig(d.logit + (k.help ? 0.9 : 0)), won = d.roll < p;
      return { i: k.i, call: k.p, help: !!k.help, p, won, size: d.size, bot: d.bot };
    });
    const add = by.reduce((a, b) => a + (b.won ? b.size : 0), 0);
    const res = quarter(s, { spend: 300e3, add, addPrice: 900, label: 'Hand ' + (q + 1) });
    s.L.results.push(...by);
    s.L.log.push({ ...res, by });
    s.L.q++;
    if (s.L.q === 2) {
      const brier = k => mean(s.L.results.map(b => (b[k] - (b.won ? 1 : 0)) ** 2));
      const mine = brier('call'), bot = brier('bot');
      s.L.brier = { mine, bot };
      s.L.calls = [Math.round(100 * clamp(1 - mine / 0.4, 0, 1))];
      const possible = s.L.results.reduce((a, b) => a + b.size * b.p, 0);
      const base = w.reduce((a, d) => a + d.size * sig(d.logit), 0);
      const lift = w.map(d => d.size * (sig(d.logit + 0.9) - sig(d.logit)));
      const top = h => lift.slice(h * 5, h * 5 + 5).sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0);
      finish(s, Math.round(100 * clamp((possible - base) / (top(0) + top(1)), 0, 1)), 'the lead-scoring bot');
    }
    return res;
  }

  // ---------- leg 6: committee ----------
  const NEEDS = ['Payback', 'Security', 'Ease of use', 'Integration', 'Proof'];
  const PEOPLE = [
    { name: 'Noor', role: 'Head of support', need: 2, w: 2, start: 58, champion: 1 }, { name: 'Bertrand', role: 'Finance chief', need: 0, w: 3, start: 34, veto: 1 },
    { name: 'Ines', role: 'Security lead', need: 1, w: 2, start: 26, veto: 1 }, { name: 'Tomasz', role: 'IT architect', need: 3, w: 2, start: 38 },
    { name: 'Priya', role: 'Operations chief', need: 0, w: 3, start: 42, ai: 1 }, { name: 'Calder', role: 'Procurement', need: 4, w: 1, start: 36, ai: 1 }, { name: 'Lucia', role: 'Support agent', need: 2, w: 1, start: 50, ai: 1 }
  ];
  const DEAL = 9e5, TURNS = 5, ACTIONS = 3;
  function world6(seed) {
    const r = rng(seed, 'room');
    return { need: PEOPLE.map(p => r() < 0.6 ? p.need : Math.floor(r() * 5)), leaves: r() < 0.5 ? 2 + Math.floor(r() * 2) : -1 };
  }
  function startCommittee(s) {
    const r = rng(s.seed, 'mood'), help = 18 * s.vis / (s.vis + 2e5);
    Object.assign(s.L, { left: ACTIONS, known: {}, touched: {}, notes: [], support: PEOPLE.map(p => clamp(p.start + between(r, -6, 6) + (s.rep - 50) / 5 + (p.ai ? help : 0), 5, 90)) });
  }
  function act6(s, a) { // {type:'ask'|'pitch'|'room', i, need}
    const L = s.L, w = world6(s.seed), cost = a.type === 'room' ? 2 : 1;
    if (L.left < cost || L.q >= TURNS) return null;
    L.left -= cost;
    let text;
    if (a.type === 'ask') { L.known[a.i] = w.need[a.i]; L.support[a.i] += 3; L.touched[a.i] = L.q; text = `${PEOPLE[a.i].name} cares most about ${NEEDS[w.need[a.i]].toLowerCase()}.`; }
    if (a.type === 'pitch') {
      const ok = w.need[a.i] === a.need, luck = between(rng(s.seed, 'say' + L.q + a.i + L.left), 0.6, 1.3), d = ok ? 17 * luck * (1 - L.support[a.i] / 160) : -4;
      L.support[a.i] += d; L.touched[a.i] = L.q;
      text = ok ? `${NEEDS[a.need]} landed with ${PEOPLE[a.i].name}. Support up ${Math.round(d)}.` : `${PEOPLE[a.i].name} does not care about ${NEEDS[a.need].toLowerCase()}. Support down 4.`;
    }
    if (a.type === 'room') { const up = [4, 2, 1][L.rooms || 0] || 0; L.rooms = (L.rooms || 0) + 1; L.support = L.support.map(v => v + up); text = `Group workshop done. Everyone up ${up}. ${up > 1 ? 'The next one will do less.' : 'They have seen the slides by now.'}`; }
    L.support = L.support.map(v => clamp(v, 0, 100));
    L.notes.push(text);
    return text;
  }
  const weighted = L => PEOPLE.reduce((a, p, i) => a + p.w * L.support[i], 0) / PEOPLE.reduce((a, p) => a + p.w, 0);
  function week6(s) {
    const L = s.L, w = world6(s.seed), avg = weighted(L), out = [];
    L.support = L.support.map((v, i) => clamp(v + (avg - v) * 0.08 + (i && L.support[0] > 72 ? 2 : 0) - ((L.touched[i] ?? -1) < L.q - 1 ? 4 : 0), 0, 100));
    if (w.leaves === L.q) { L.support[0] = 38; delete L.known[0]; L.gone = true; out.push('Your champion Noor took a job elsewhere. The replacement, Emeka, barely knows you.'); }
    const cold = PEOPLE.filter((_, i) => (L.touched[i] ?? -1) < L.q - 1).length;
    if (cold) out.push(`${cold} ${cold === 1 ? 'person has' : 'people have'} not heard from you lately and drifted to the rival.`);
    L.notes.push(...out);
    L.q++; L.left = ACTIONS;
    if (L.q === TURNS) L.phase = 'vote';
    return out;
  }
  function vote6(s, call) {
    const L = s.L, r = rng(s.seed, 'eve');
    L.support = L.support.map(v => clamp(v + between(r, -9, 9), 0, 100)); // minds move overnight
    const support = weighted(L), blocked = PEOPLE.map((p, i) => p.veto && L.support[i] < 45 ? i : -1).filter(i => i >= 0);
    const result = support >= 61 && !blocked.length ? 'win' : support >= 52 ? 'pilot' : 'loss';
    const add = result === 'win' ? DEAL : result === 'pilot' ? DEAL * 0.25 : 0;
    const res = quarter(s, { spend: 250e3, add, addPrice: 2500, label: 'The vote' });
    if (call != null) L.calls.push(Math.round(100 * clamp(1 - 2 * (call - (result === 'win' ? 1 : 0)) ** 2, 0, 1)));
    L.result = { result, support, blocked, add };
    L.log.push(res);
    finish(s, result === 'win' ? Math.round(clamp(70 + (support - 61) * 5, 70, 100)) : result === 'pilot' ? 45 : 10, null);
    return res;
  }
  function playRoom(s, who) {
    while (s.L.phase === 'play') {
      let guard = 0;
      while (s.L.left > 0 && guard++ < 9) {
        const L = s.L, order = who.slice().sort((a, b) => L.support[a] / PEOPLE[a].w - L.support[b] / PEOPLE[b].w);
        const i = order[0];
        act6(s, L.known[i] == null ? { type: 'ask', i } : { type: 'pitch', i, need: L.known[i] });
      }
      week6(s);
    }
    vote6(s, 0.5);
  }

  // ---------- lab: many markets, same policy ----------
  const THEORIES = {
    budget: { leg: 0, ask: 'Which budget mix grows ARR most?', unit: 'ARR after five quarters', arms: { 'Even split': s => playMix(s, MIXES.even), 'All ads': s => playMix(s, MIXES.ads), 'Content first': s => playMix(s, MIXES.content), 'Retention first': s => playMix(s, MIXES.keep) } },
    price: { leg: 1, ask: 'Does a higher price beat more customers?', unit: 'ARR after four quarters', arms: { '$25 a month': s => playPrice(s, 25), '$75 a month': s => playPrice(s, 75), '$199 a month': s => playPrice(s, 199), '$449 a month': s => playPrice(s, 449) } },
    focus: { leg: 2, ask: 'Does a narrow launch beat a broad one?', unit: 'ARR after two launches', arms: { 'One segment': s => playLaunch(s, 0), 'Two segments': s => playLaunch(s, 1), 'Everyone': s => playLaunch(s, 2) } },
    signal: { leg: 3, ask: 'Which single signal picks the best cities?', unit: 'ARR after two rounds', arms: Object.fromEntries(['Target firms', 'AI job ads', 'Free sign-ups', 'Event buzz'].map(n => [n, s => playCities(s, SIGNALS.indexOf(n))])) },
    room: { leg: 5, ask: 'Is one champion enough to win a committee?', unit: 'deals won', arms: { 'Champion only': s => playRoom(s, [0]), 'Champion and finance': s => playRoom(s, [0, 1]), 'Finance and security': s => playRoom(s, [1, 2]), 'Whole committee': s => playRoom(s, [0, 1, 2, 3, 4, 5, 6]) } }
  };
  function experiment(key, A, runs = 200, seed0 = 1000) {
    const T = THEORIES[key];
    return Object.entries(T.arms).map(([name, play]) => {
      const xs = [];
      for (let k = 0; k < runs; k++) {
        const s = jump(seed0 + k * 7, A, T.leg);
        s.L.bot = 1; play(s);
        xs.push(key === 'room' ? (s.L.result.result === 'win' ? 1 : 0) : s.arr);
      }
      const o = xs.slice().sort((a, b) => a - b), at = f => o[Math.floor(f * (o.length - 1))];
      return { name, mean: mean(xs), lo: at(0.1), mid: at(0.5), hi: at(0.9) };
    });
  }

  return { rng, between, bell, shuffle, mean, sig, callPoints, DEFAULTS, CHANNELS, MIXES, MODELS, SEGMENTS, MESSAGES, SIGNALS, NEEDS, PEOPLE, DEAL, TURNS, ACTIONS, THEORIES, CURVE,
    clamp, clone, newGame, begin, restart, nextLeg, jump, retention, worth, teamCost, runwayMonths, channelYield,
    world1, world2, world3, world4, world5, world6, unit2, step1, step2, step3, interview, targets, step4, step5, act6, week6, vote6, weighted, experiment,
    playMix, playPrice, playLaunch, playCities, playRoom };
})();
if (typeof module !== 'undefined') module.exports = Engine;
