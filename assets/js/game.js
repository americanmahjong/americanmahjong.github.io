import * as E from './rules.js';
import { CARD } from './card.js';
import { sfx, setSound, speak } from './sound.js';

const root = document.getElementById('game');
const ATLAS = root.dataset.atlas;
const NAMES = ['You', 'Bea', 'Walt', 'Rosa'];
const DIR = ['', 'right', 'across', 'left'];
const SET = { 3: 'Pung', 4: 'Kong', 5: 'Quint', 6: 'Sextet' };
const SPEED = { slow: 1500, normal: 850, fast: 320, turbo: 12 };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('amj.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { v === null ? localStorage.removeItem('amj.' + k) : localStorage.setItem('amj.' + k, JSON.stringify(v)); } catch {} } };
const opt = Object.assign({ level: 'medium', speed: 'normal', sound: true, voice: false, coach: true, timer: true, mat: 'peacock', view: 'auto' }, store.get('opt', {}));
let totals = store.get('totals', [0, 0, 0, 0]);
const newStats = () => ({ games: 0, wins: 0, walls: 0, best: 0, streak: 0, bestStreak: 0, fastest: 0, time: 0, hands: {}, lv: { easy: [0, 0], medium: [0, 0], hard: [0, 0] } });
const stats = Object.assign(newStats(), store.get('stats', {}));
const MODES = { classic: 'Classic', quick: 'Quick', daily: 'Daily deal', charleston: 'Charleston practice' };
let mode = root.dataset.mode || 'classic';
const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const dayName = n => new Date(Math.floor(n / 10000), Math.floor(n / 100) % 100 - 1, n % 100).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const $ = (s, r = root) => r.querySelector(s), $$ = (s, r = root) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const name = id => E.KIND_NAMES[E.kindOf(id)];
const artStyle = a => `--x:${(a % 8) / 7 * 100}%;--y:${Math.floor(a / 8) / 5 * 100}%`;
const faceOf = id => artStyle(E.TILES[id].art);
const faceKind = k => artStyle(k === 35 ? 42 : k);
const mini = (k, cls = '') => `<i class="mt ${cls}" style="${faceKind(k)}"></i>`;
setSound(opt.sound); root.style.setProperty('--atlas', `url(${ATLAS})`);

// ---------- card notation ----------
function line(h) {
  const show = t => 'pqrst'.includes(t.s) ? String('pqrst'.indexOf(t.s) + 1).repeat(t.n) : t.s.repeat(t.n);
  const parts = []; let prev = null;
  for (const t of h.toks) {
    const cls = t.suit >= 0 ? 'su' + 'abc'[t.suit] : 'su0', s = `<b class="${cls}">${show(t)}</b>`;
    const one = t.n === 1;
    if (one && prev && prev.one && (prev.suit === t.suit || t.suit < 0 || prev.suit < 0)) parts[parts.length - 1] += s; else parts.push(s);
    prev = { one, suit: t.suit >= 0 ? t.suit : prev?.one ? prev.suit : -1 };
  }
  return parts.map(p => `<span>${p}</span>`).join(' ');
}

// ---------- markup ----------
root.innerHTML = `
<div class="g-bar">
  <button class="gb" data-a="new">New game</button>
  <div class="g-info"><span id="gDeal"></span><span id="gTime"></span><span id="gWall"></span><span id="gScore"></span></div>
  <div class="g-tools">
    <button class="gb" data-a="card" id="gCardBtn">Card</button>
    <button class="gb" data-a="help">Help</button>
    <button class="gb" data-a="stats">Stats</button>
    <button class="gb" data-a="settings">Settings</button>
    <button class="gb g-full" data-a="full">Full screen</button>
  </div>
</div>
<div class="g-main">
  <div class="g-play">
    <div class="g-stage" id="gStage">
      <div class="seat" id="seat1"></div><div class="seat" id="seat2"></div><div class="seat" id="seat3"></div>
      <div class="g-toast" id="gToast" role="status" aria-live="polite"></div>
      <div class="g-prompt" id="gPrompt" hidden></div>
    </div>
    <div class="g-rackwrap">
      <div class="g-melds" id="gMelds"></div>
      <div class="g-rack" id="gRack" role="group" aria-label="Your tiles"></div>
      <div class="g-act"><p id="gMsg"></p><div class="g-btns" id="gBtns"></div></div>
    </div>
  </div>
  <aside class="g-card" id="gCard" aria-label="Scorecard">
    <div class="g-cardhead"><h2>House Card</h2><button class="gb g-close" data-a="card">Close</button></div>
    <div id="gFits"></div><div id="gAll"></div>
  </aside>
</div>
<div class="g-modal" id="gModal" hidden></div>`;

$('#gAll').innerHTML = CARD.map(c => `<section><h3>${c.name}</h3><p>${c.blurb}</p>` + E.HANDS.filter(h => h.cat === c.name).map(h =>
  `<button class="hl" data-h="${h.idx}"><span class="ln">${line(h)}</span><span class="pt">${h.concealed ? 'C' : 'X'} ${h.points}</span><small>${h.note}</small><em></em></button>`).join('') + '</section>').join('');

// ---------- table view ----------
let table = null;
class FlatTable {
  constructor(el) { this.el = document.createElement('div'); this.el.className = 'flat'; el.prepend(this.el); }
  sync(st, { reveal } = {}) {
    const t = id => `<i class="ft${id === st.lastDiscard ? ' last' : ''}" style="${faceOf(id)}" role="img" aria-label="${name(id)}" title="${name(id)}"></i>`;
    const meld = p => p.melds.map(m => `<span>${m.tiles.map(t).join('')}</span>`).join('') + (reveal ? `<span>${p.hand.map(t).join('')}</span>` : '');
    this.el.innerHTML = [2, 3, 1].map(s => `<div class="fm fm${s}"><b>${NAMES[s]}</b>${meld(st.players[s]) || '<small>no exposed sets</small>'}</div>`).join('') + `<div class="fd">${st.discards.map(d => t(d.id)).join('')}</div>`;
  }
  setMat(m) { root.dataset.mat = m; } anchor() { return null; } destroy() { this.el.remove(); }
}
// 'auto' picks the 3D table when the device has real graphics hardware, and the flat table when it does not.
function canDo3D() { try { const c = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); if (!c) return false; const i = c.getExtension('WEBGL_debug_renderer_info'), n = i ? c.getParameter(i.UNMASKED_RENDERER_WEBGL) : ''; c.getExtension('WEBGL_lose_context')?.loseContext(); return !/swiftshader|llvmpipe|software/i.test(n); } catch { return false; } }
async function makeTable() {
  table?.destroy(); table = null; const v = opt.view === 'auto' ? (canDo3D() ? '3d' : 'flat') : opt.view; root.dataset.mat = opt.mat; root.dataset.view = v;
  if (v === '3d') {
    try {
      const { Table3D } = await import('./table3d.js');
      table = new Table3D($('#gStage'), ATLAS, { mat: opt.mat });
      table.onlayout = labels; table.onlost = () => { opt.view = 'flat'; makeTable(); };
    } catch (e) { table = null; }
  }
  if (!table) { root.dataset.view = 'flat'; table = new FlatTable($('#gStage')); }
  if (G) { table.sync(G, { instant: true, reveal: revealed }); labels(); }
}

// ---------- game state ----------
let G = null, run = 0, revealed = null, sel = new Set(), phase = 'idle', waiter = null, drawn = null, hintId = null, pin = null, sortBy = 'suit', order = [], jokerWarn = false, hist = [];
const rnd = () => { G.rs = G.rs * 16807 % 2147483647; return G.rs / 2147483647; };
class Stop extends Error {}
const guard = r => { if (r !== run) throw new Stop(); };
const sleep = (ms, r) => new Promise((ok, no) => setTimeout(() => r === run ? ok() : no(new Stop()), ms));
const pace = () => SPEED[opt.speed];
const wait = (kind, r) => new Promise((ok, no) => { waiter = { kind, ok: v => { waiter = null; r === run ? ok(v) : no(new Stop()); } }; render(); });
const me = () => G.players[0];

function toast(t, ms = 2200) { const el = $('#gToast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), ms); }
function msg(t) { $('#gMsg').textContent = t; }
function sync(o = {}) { table?.sync(G, { reveal: revealed, ...o }); labels(); }
function labels() {
  for (const s of [1, 2, 3]) {
    const el = $('#seat' + s), a = table?.anchor(s);
    el.hidden = !G || !a; if (el.hidden) continue;
    el.classList.toggle('turn', G.turn === s && phase !== 'over');     el.innerHTML = `<b>${NAMES[s]}</b><span>${G.players[s].hand.length} tiles${G.east === s ? ', East' : ''}</span>`;
    const W = table.w, w = el.offsetWidth, h = el.offsetHeight, x = s === 1 ? a.x + 8 : s === 3 ? a.x - w - 8 : a.x; el.style.left = Math.max(4, Math.min(W - w - 4, x)) + 'px'; el.style.top = Math.max(4, a.y - h / 2) + 'px';
  }
  $('#gWall').textContent = G ? `Wall ${G.wall.length}` : ''; $('#gScore').textContent = `Score ${totals[0] > 0 ? '+' : ''}${totals[0]}`;
  $('#gDeal').textContent = G ? (mode === 'daily' ? 'Daily deal' : `Deal ${G.no}`) : ''; tick0();
}
const tick0 = () => { $('#gTime').textContent = G && opt.timer ? clock(G.time) : ''; };
setInterval(() => { if (G && phase !== 'over' && !document.hidden && $('#gModal').hidden) { G.time++; tick0(); } }, 1000);
const RANKSUIT = k => k === 34 ? -2 : k === 35 ? 99 : k;
function arrange() {
  const h = me().hand, body = h.filter(i => i !== drawn);
  if (sortBy === 'fit' && best()) { const u = E.tilesUsed(h, best().groups); body.sort((a, b) => (u.has(b) - u.has(a)) || RANKSUIT(E.kindOf(a)) - RANKSUIT(E.kindOf(b)) || a - b); }
  else body.sort((a, b) => RANKSUIT(E.kindOf(a)) - RANKSUIT(E.kindOf(b)) || a - b);
  if (drawn !== null && h.includes(drawn)) body.push(drawn); return body;
}
let ranked = [];
function rerank() { ranked = G ? E.rankHands(me().hand, me().melds, E.goneFor(G, 0)) : []; if (pin !== null && !ranked.some(r => r.t.hand.idx === pin)) pin = null; }
const best = () => pin !== null ? ranked.find(r => r.t.hand.idx === pin) : ranked[0];

function render() {
  if (!G) return;
  rerank(); order = arrange();
  const active = ['discard', 'pass', 'courtesy'].includes(waiter?.kind), b = best();
  const used = opt.coach && b && phase !== 'over' ? E.tilesUsed(me().hand, b.groups) : new Set();
  const had = document.activeElement?.dataset?.id;
  $('#gRack').innerHTML = order.map(id => `<button class="tile${sel.has(id) ? ' sel' : ''}${used.has(id) ? ' useful' : ''}${id === drawn ? ' drawn' : ''}${id === hintId ? ' hint' : ''}" data-id="${id}" style="${faceOf(id)}" aria-pressed="${sel.has(id)}" ${active ? '' : 'aria-disabled="true"'} aria-label="${name(id)}${id === drawn ? ', just drawn' : ''}"></button>`).join('');
  if (had) ($(`.tile[data-id="${had}"]`) || $('#gRack .tile'))?.focus({ preventScroll: true });
  $('#gMelds').innerHTML = me().melds.map(m => `<span>${m.tiles.map(id => `<i class="ft" style="${faceOf(id)}"></i>`).join('')}</span>`).join('');
  fits(); buttons(); labels();
}
function strip(r) {
  const c = E.countKinds(me().hand); let j = c[35]; const hard = r.groups.filter(g => g.n < 3), soft = r.groups.filter(g => g.n >= 3), have = new Map();
  for (const g of [...hard, ...soft]) { const n = Math.min(c[g.k], g.n); c[g.k] -= n; have.set(g, n); }
  const jk = new Map(); for (const g of soft) { const n = Math.min(j, g.n - have.get(g)); j -= n; jk.set(g, n); }
  return me().melds.map(m => `<span>${m.tiles.map(t => mini(E.kindOf(t))).join('')}</span>`).join('') + r.groups.map(g => `<span>${Array.from({ length: g.n }, (_, i) => i < have.get(g) ? mini(g.k) : i < have.get(g) + (jk.get(g) || 0) ? mini(35) : mini(g.k, 'miss')).join('')}</span>`).join('');
}
// what is missing from this hand, and how many copies nobody has shown yet
function need(r) {
  const c = E.countKinds(me().hand), gone = E.goneFor(G, 0), want = {}; for (const x of r.groups) want[x.k] = (want[x.k] || 0) + x.n;
  return Object.keys(want).map(Number).filter(k => want[k] > c[k]).map(k => `${E.KIND_NAMES[k]} ×${E.copiesOf(k) - gone[k] - c[k]}`).join(', ');
}
function fits() {
  const away = d => d === 0 ? 'Complete' : d === 1 ? '1 tile away' : d + ' tiles away';
  const by = new Map(); for (const r of ranked) if (!by.has(r.t.hand.idx)) by.set(r.t.hand.idx, r);
  const top = [...by.values()].slice(0, 3); if (pin !== null && !top.some(r => r.t.hand.idx === pin)) top.unshift(by.get(pin));
  $('#gFits').innerHTML = !opt.coach || phase === 'over' ? '' : `<h3>Closest to your tiles</h3>` + (top.length ? top.map(r => `<button class="fit${pin === r.t.hand.idx ? ' pin' : ''}" data-h="${r.t.hand.idx}" aria-pressed="${pin === r.t.hand.idx}"><span class="ln">${line(r.t.hand)}</span><span class="pt">${r.t.hand.points}</span><span class="st">${strip(r)}</span><em>${away(r.d)}${r.t.hand.concealed ? ', concealed' : ''}${r.d ? `<br>Tiles left: ${need(r)}` : ''}</em></button>`).join('') : '<p>No hand on the card still fits. Play safe tiles and aim for a wall game.</p>');
  $$('#gAll .hl').forEach(el => { const r = by.get(+el.dataset.h); el.classList.toggle('pin', pin === +el.dataset.h); el.classList.toggle('dead', !r); $('em', el).textContent = phase === 'over' ? '' : r ? (opt.coach ? r.d + ' away' : '') : 'Out'; });
}
function buttons() {
  const k = waiter?.kind, b = []; const add = (a, t, c = '') => b.push(`<button class="ab ${c}" data-a="${a}">${t}</button>`);
  if (k === 'discard') {
    if (E.findWin(me().hand, me().melds)) add('mahj', 'Mah Jongg!', 'win');
    if (E.jokerSwaps(G, 0).length) add('swap', 'Swap for joker', 'gold');
    if (hist.length > 1) add('undo', 'Undo');
    add('discard', sel.size ? `Discard ${name([...sel][0])}` : 'Discard', 'go' + (sel.size ? '' : ' off'));
  }
  if (k === 'pass') add('pass', waiter.blind && sel.size < 3 ? `Pass ${sel.size}, take ${3 - sel.size} blind` : `Pass 3 ${waiter.dir}`, 'go' + (sel.size === 3 || waiter.blind ? '' : ' off'));
  if (k === 'courtesy') add('pass', sel.size ? `Offer ${sel.size}` : 'Skip courtesy pass', 'go');
  if (['discard', 'pass', 'courtesy'].includes(k)) { add('hint', 'Hint'); add('sort', sortBy === 'suit' ? 'Sort by hand' : 'Sort by suit'); }
  if (phase === 'over') { add('next', 'Next game', 'go'); add('replay', 'Same deal again'); add('result', 'Result'); }
  $('#gBtns').innerHTML = b.join('');
}

// ---------- flow ----------
const saveKey = () => 'save.' + mode;
function saveGame() { const s = JSON.stringify({ G, drawn }); hist.push(s); store.set(saveKey(), JSON.parse(s)); }
const freshNo = () => 1 + Math.floor(Math.random() * 999999);
async function newGame({ resume = null, no = null, undo = false } = {}) {
  const r = ++run; waiter = null; sel.clear(); pin = null; hintId = null; revealed = null; hidePrompt(); closeModal(); if (!undo) hist = [];
  try {
    if (resume) { ({ G, drawn } = resume); phase = 'play'; sync(); render(); await turns(r, true); return; }
    G = E.numberedDeal(no ?? (mode === 'daily' ? today() : freshNo())); Object.assign(G, { time: 0, log: [], undos: 0, level: mode === 'daily' ? 'medium' : opt.level });
    drawn = null; phase = 'deal'; store.set(saveKey(), null); start0 = E.rankHands(me().hand.slice(0, 13), [], null)[0].d;
    sfx.deal(); sync({ dur: 620, stagger: 4 }); render(); msg(`${NAMES[G.east]} ${G.east ? 'is' : 'are'} East. Dealing.`); await sleep(Math.min(700, pace()), r);
    if (mode !== 'quick') await charleston(r);
    if (mode === 'charleston') return practiceResult();
    phase = 'play'; await turns(r, false);
  } catch (e) { if (!(e instanceof Stop)) throw e; }
}
let start0 = 0;
// What a strong computer player would have reached with the same deal.
function coachPass() {
  const g = E.numberedDeal(G.no), P = g.players, f = E.seeded(G.no + 7);
  for (const d of [1, 2, 3, 3, 2, 1]) { const o = P.map((p, i) => E.botPass(p.hand, 3, i ? G.level : 'hard', f)); o.forEach((t, i) => { P[i].hand = P[i].hand.filter(x => !t.includes(x)); }); o.forEach((t, i) => P[(i + d) % 4].hand.push(...t)); }
  return E.rankHands(P[0].hand, [], null)[0].d;
}
function practiceResult() {
  phase = 'over'; revealed = null; waiter = null; rerank(); const b = ranked[0], c = coachPass(), st = Object.assign({ n: 0, from: 0, to: 0 }, store.get('practice', {})); st.n++; st.from += start0; st.to += b.d; store.set('practice', st);
  lastResult = `<h2>Charleston finished</h2><p>You started <b>${start0} tiles</b> from your closest hand and finished <b>${b.d} tiles</b> away. The computer coach, given the same deal, finished ${c} away.</p><p>${b.d < c ? 'You beat the coach.' : b.d === c ? 'You matched the coach.' : 'Try the same deal again and keep more pairs.'}</p>
  <p class="rline">Your closest hand now: <span class="ln">${line(b.t.hand)}</span></p><p>Your average over ${st.n} ${st.n === 1 ? 'deal' : 'deals'}: from ${(st.from / st.n).toFixed(1)} to ${(st.to / st.n).toFixed(1)} tiles away.</p>`;
  sync(); render(); msg('Charleston finished.'); sfx.call(); result();
}
async function onePass(r, d, label, blind) {
  phase = 'charleston'; sel.clear(); hintId = null;
  msg(`${label}: choose 3 tiles to pass ${DIR[d]}${d === 2 ? '' : ' (to ' + NAMES[d] + ')'}.${blind ? ' Short of tiles to give? Choose fewer and pass the rest blind.' : ''} Jokers stay with you.`);
  const w = wait('pass', r); waiter.dir = DIR[d]; waiter.blind = blind; render(); const mine = await w;
  const out = G.players.map((p, i) => i ? E.botPass(p.hand, 3, G.level, rnd) : mine);
  out.forEach((t, i) => { G.players[i].hand = G.players[i].hand.filter(x => !t.includes(x)); });
  const from = (4 - d) % 4;
  if (mine.length < 3) { const n = 3 - mine.length, bl = E.shuffle(out[from].slice(), rnd).slice(0, n); out[from] = out[from].filter(x => !bl.includes(x)); out[0] = [...mine, ...bl]; }
  out.forEach((t, i) => G.players[(i + d) % 4].hand.push(...t));
  const got = out[from]; sel.clear(); sfx.pass(); sync({ dur: 500 }); render();
  got.forEach(id => $(`.tile[data-id="${id}"]`)?.classList.add('fresh'));
  msg(`From ${NAMES[from]}: ${got.map(name).join(', ') || 'nothing, your blind tiles went on'}.`); await sleep(pace() + 500, r);
}
async function charleston(r) {
  await onePass(r, 1, 'First Charleston, pass 1 of 3', false); await onePass(r, 2, 'First Charleston, pass 2 of 3', false); await onePass(r, 3, 'First Charleston, pass 3 of 3', true);
  {
    const stopper = [1, 2, 3].find(s => { const k = E.rankHands(G.players[s].hand, [], null)[0]; return k && k.d <= 4; });
    if (stopper && mode !== 'charleston') { toast(`${NAMES[stopper]} stops the Charleston.`); await sleep(pace() + 500, r); }
    else {
      prompt(`<p><b>Do a second Charleston?</b> Three more passes: left, across, right. Everyone else agrees.</p>`, [['yes', 'Yes, keep passing', 'go'], ['no', 'No, stop here', '']]);
      if (await wait('choice', r) === 'yes') { hidePrompt(); await onePass(r, 3, 'Second Charleston, pass 1 of 3', false); await onePass(r, 2, 'Second Charleston, pass 2 of 3', false); await onePass(r, 1, 'Second Charleston, pass 3 of 3', true); }
      hidePrompt();
    }
  }
  sel.clear(); msg(`Courtesy pass: offer ${NAMES[2]} up to 3 tiles, or skip.`);
  const mine = await wait('courtesy', r), want = E.courtesyWant(G.players[2].hand), n = Math.min(mine.length, want);
  if (mine.length) {
    const a = mine.slice(0, n), b = E.botPass(G.players[2].hand, n, G.level, rnd);
    me().hand = me().hand.filter(x => !a.includes(x)).concat(b); G.players[2].hand = G.players[2].hand.filter(x => !b.includes(x)).concat(a);
    sel.clear(); sync(); render(); b.forEach(id => $(`.tile[data-id="${id}"]`)?.classList.add('fresh'));
    msg(n ? `You and ${NAMES[2]} swap ${n}. You get ${b.map(name).join(', ')}.` : `${NAMES[2]} wants no tiles, so nothing is swapped.`); sfx.pass(); await sleep(pace() + 500, r);
  }
  sel.clear();
}
async function turns(r, resumed) {
  let draw = false, skip = resumed;
  for (;;) {
    const s = G.turn, p = G.players[s]; labels();
    if (!skip && draw) {
      if (!G.wall.length) return wallGame(r);
      const id = G.wall.shift(); p.hand.push(id); if (s === 0) { drawn = id; sfx.draw(); } sync(); if (s) await sleep(pace() * 0.55, r);
    }
    let id;
    if (s === 0) id = await humanTurn(r, skip, draw); else id = await botTurn(s, r);
    skip = false; if (id === 'win') return;
    p.hand.splice(p.hand.indexOf(id), 1); drawn = null; sel.clear(); hintId = null;
    G.discards.push({ id, by: s }); G.lastDiscard = id; sfx.discard(); if (opt.voice && s) speak(name(id));
    sync(); render(); toast(`${NAMES[s]}: ${name(id)}`); await sleep(s === 0 ? pace() * 0.6 : pace(), r);
    const c = await claims(s, id, r); if (c === 'win') return;
    if (c) { G.turn = c.seat; draw = false; } else { G.turn = (s + 1) % 4; draw = true; }
  }
}
async function humanTurn(r, resumed, draw) {
  for (;;) {
    saveGame(); render();
    const w = E.findWin(me().hand, me().melds);
    msg(w ? 'You have Mah Jongg! Declare it, or keep playing.' : drawn !== null ? `You drew ${name(drawn)}. Choose a tile to discard.` : 'Your turn. Choose a tile to discard.');
    const a = await wait('discard', r);
    if (a.t === 'mahj') { finish(0, -1, E.findWin(me().hand, me().melds)); return 'win'; }
    if (a.t === 'swap') { const sw = E.jokerSwaps(G, 0)[0]; E.doSwap(G, 0, sw); drawn = sw.take; sel.clear(); sfx.call(); toast(`You swap ${E.KIND_NAMES[sw.kind]} for ${sw.owner ? NAMES[sw.owner] + "'s" : 'your'} joker.`); sync(); continue; }
    const tip = coachDiscard(), after = E.rankHands(me().hand.filter(x => x !== a.id), me().melds, E.goneFor(G, 0))[0]; G.log.push([E.kindOf(a.id), E.kindOf(tip), after ? after.d : -1]);
    return a.id;
  }
}
async function botTurn(s, r) {
  const p = G.players[s]; render(); msg(`${NAMES[s]} is playing.`); await sleep(pace() * 0.5, r);
  for (let sw; (sw = E.jokerSwaps(G, s)[0]);) { E.doSwap(G, s, sw); sfx.call(); toast(`${NAMES[s]} takes ${sw.owner === 0 ? 'your' : sw.owner === s ? 'back a' : NAMES[sw.owner] + "'s"} joker for ${E.KIND_NAMES[sw.kind]}.`); sync(); render(); await sleep(pace(), r); }
  const w = E.findWin(p.hand, p.melds); if (w) { finish(s, -1, w); return 'win'; }
  return E.botDiscard(G, s, G.level, rnd);
}
async function claims(from, id, r) {
  const k = E.kindOf(id); if (k === E.JOKER) return null;
  const q = [1, 2, 3].map(i => (from + i) % 4), win = {};
  for (const s of q) { const w = E.findWin([...G.players[s].hand, id], G.players[s].melds); if (w) win[s] = w; }
  const botWin = q.find(s => s && win[s]), meWin = win[0] && (botWin === undefined || q.indexOf(0) < q.indexOf(botWin));
  const botCalls = {}; for (const s of q) if (s) { const o = E.botCall(G, s, id, G.level, rnd); if (o) { botCalls[s] = o; break; } }
  const first = q.find(s => botCalls[s]);
  let opts = [];
  if (from !== 0 && botWin === undefined && (first === undefined || q.indexOf(0) < q.indexOf(first))) {
    const d0 = ranked[0]?.d ?? 99, gone = E.goneFor(G, 0);
    opts = E.exposureOptions(me(), k).filter(o => { const x = E.rankHands(me().hand.filter(t => !o.tiles.includes(t)), [...me().melds, { kind: k, tiles: [...o.tiles, id] }], gone)[0]; return x && x.d <= Math.max(d0 + 1, 2); });
  }
  if (meWin || opts.length) {
    const adv = meWin || !opts.length ? null : E.botCall(G, 0, id, 'hard', () => 0.5), pickSize = adv && opts.some(o => o.size === adv.size) ? adv.size : 0;
    const tip = !opt.coach || meWin || !opts.length ? '' : pickSize ? `The coach would call this for a ${SET[pickSize].toLowerCase()}.` : 'The coach would pass.';
    prompt(`<i class="big" style="${faceOf(id)}"></i><p><b>${NAMES[from]} discards ${name(id)}</b>${tip ? `<span>${tip}</span>` : ''}</p>`,
      [...(meWin ? [['mahj', 'Mah Jongg!', 'win']] : []), ...opts.map((o, i) => ['c' + i, `${SET[o.size]} (${o.size})`, 'gold' + (opt.coach && o.size === pickSize ? ' adv' : '')]), ['no', 'Pass', '']]);
    sfx.call(); const a = await wait('choice', r); hidePrompt();
    if (a === 'mahj') { take(0, id); me().hand.push(id); finish(0, from, win[0], id); return 'win'; }
    if (a[0] === 'c') { expose(0, id, opts[+a[1]]); toast(`You call ${SET[opts[+a[1]].size]}.`); await sleep(350, r); return { seat: 0 }; }
  }
  if (botWin !== undefined) { take(botWin, id); G.players[botWin].hand.push(id); finish(botWin, from, win[botWin], id); return 'win'; }
  if (first !== undefined) { expose(first, id, botCalls[first]); toast(`${NAMES[first]} calls ${name(id)} for a ${SET[botCalls[first].size].toLowerCase()}.`); await sleep(pace() * 1.2, r); return { seat: first }; }
  return null;
}
function take(s, id) { G.discards.pop(); G.lastDiscard = null; }
function expose(s, id, o) { take(s, id); const p = G.players[s]; p.hand = p.hand.filter(x => !o.tiles.includes(x)); p.melds.push({ kind: E.kindOf(id), tiles: [id, ...o.tiles] }); G.turn = s; if (s === 0) drawn = null; sfx.call(); sync(); render(); }

let lastResult = '';
function endCommon(s) {
  phase = 'over'; store.set(saveKey(), null); revealed = true; waiter = null; sel.clear();
  stats.games++; stats.time += G.time; const lv = stats.lv[G.level]; lv[0]++;
  if (s === 0) { stats.wins++; lv[1]++; stats.streak++; stats.bestStreak = Math.max(stats.bestStreak, stats.streak); if (!stats.fastest || G.time < stats.fastest) stats.fastest = G.time; } else stats.streak = 0;
}
// saved results for the daily deal: only the first finish of a day counts
function dailyEnd(pts) { if (mode !== 'daily') return ''; const d = store.get('daily', {}), k = G.no, first = !(k in d); if (first) { d[k] = pts; store.set('daily', d); } return `<p>Daily deal for ${dayName(k)}. ${first ? 'Your result is saved' : `Your first result was ${d[k] > 0 ? '+' : ''}${d[k]}`}. Days played: ${Object.keys(d).length}.</p>`; }
function review() {
  const n = G.log.length; if (!n) return ''; const diff = G.log.map((x, i) => [i + 1, ...x]).filter(x => x[1] !== x[2]), same = n - diff.length;
  return `<details class="rev"><summary>Review your discards</summary><p>You and the coach agreed on ${same} of ${n} discards.${G.undos ? ` You used undo ${G.undos} ${G.undos === 1 ? 'time' : 'times'}.` : ''}</p>${diff.length ? `<table><thead><tr><th scope="col">Turn</th><th scope="col">You threw</th><th scope="col">Coach</th><th scope="col">Left you</th></tr></thead><tbody>${diff.map(x => `<tr><td>${x[0]}</td><td>${E.KIND_NAMES[x[1]]}</td><td>${E.KIND_NAMES[x[2]]}</td><td>${x[3] < 0 ? 'No hand' : x[3] + ' away'}</td></tr>`).join('')}</tbody></table>` : ''}</details>`;
}
function finish(s, from, target, called) {
  const p = G.players[s], jl = E.isJokerless(p), res = E.score(target, { jokerless: jl, selfPick: from < 0, winner: s, discarder: from });
  endCommon(s); totals = totals.map((t, i) => t + res.pay[i]); store.set('totals', totals);
  if (s === 0) { stats.best = Math.max(stats.best, res.pay[0]); stats.hands[target.hand.idx] = (stats.hands[target.hand.idx] || 0) + 1; } store.set('stats', stats);
  const melds = p.melds.map(m => m.tiles), hand = p.hand.slice().sort((a, b) => RANKSUIT(E.kindOf(a)) - RANKSUIT(E.kindOf(b)));
  const th = target.hand, why = [from < 0 ? 'Self-picked, so everyone pays double.' : `${NAMES[from]} discarded the winning tile and ${from ? 'pays' : 'pay'} double.`, res.jokerlessBonus ? 'No jokers, so the hand counts double.' : ''].join(' ');
  lastResult = `<h2>${s ? NAMES[s] + ' has Mah Jongg' : 'Mah Jongg! You win'}</h2><p class="rline"><span class="ln">${line(th)}</span> ${th.cat}, hand ${th.no}, ${th.points} points</p>
  <div class="rt">${[...melds, hand].map(g => `<span>${g.map(id => `<i class="ft" style="${faceOf(id)}"></i>`).join('')}</span>`).join('')}</div><p>${why}</p>${dailyEnd(res.pay[0])}${scoreTable(res.pay)}${review()}`;
  sync({ dur: 600, stagger: 3 }); render(); (s ? sfx.lose : sfx.win)(); msg(s ? `${NAMES[s]} wins this one.` : 'You win!'); const r = run; setTimeout(() => r === run && result(), 1100);
}
function wallGame() {
  endCommon(-1); stats.walls++; store.set('stats', stats);
  const b = ranked[0]; lastResult = `<h2>Wall game</h2><p>The wall ran out before anyone had Mah Jongg, so nobody pays.</p>${b ? `<p class="rline">You finished ${b.d} away from <span class="ln">${line(b.t.hand)}</span></p>` : ''}${dailyEnd(0)}${scoreTable([0, 0, 0, 0])}${review()}`;
  sync({ dur: 600, stagger: 3 }); render(); msg('Wall game. Nobody wins.'); result();
}
const scoreTable = pay => `<table><thead><tr><th scope="col">Player</th><th scope="col">This game</th><th scope="col">Total</th></tr></thead><tbody>${NAMES.map((n, i) => `<tr><th scope="row">${n}</th><td>${pay[i] > 0 ? '+' : ''}${pay[i]}</td><td>${totals[i]}</td></tr>`).join('')}</tbody></table>`;

// ---------- prompts and dialogs ----------
function prompt(html, btns) { const el = $('#gPrompt'); el.innerHTML = html + `<div>${btns.map(b => `<button class="ab ${b[2]}" data-c="${b[0]}">${b[1]}</button>`).join('')}</div>`; el.hidden = false; el.querySelector('.ab').focus({ preventScroll: true }); }
function hidePrompt() { $('#gPrompt').hidden = true; }
let back = null;
function modal(html, cls = '', quiet = false) { const m = $('#gModal'); if (m.hidden) back = document.activeElement; m.className = 'g-modal ' + cls; m.innerHTML = `<div class="g-dlg" role="dialog" aria-modal="true" aria-label="Game dialog">${html}</div>`; m.hidden = false; if (!quiet) (m.querySelector('.go') || m.querySelector('button,input'))?.focus({ preventScroll: true }); }
function closeModal() { const m = $('#gModal'); if (m.hidden) return; m.hidden = true; back?.isConnected && back.focus({ preventScroll: true }); }
const result = () => modal(`${lastResult}<div class="row"><button class="ab go" data-a="next">${mode === 'charleston' ? 'Next deal' : mode === 'daily' ? 'Play a classic game' : 'Next game'}</button><button class="ab" data-a="replay">Same deal again</button><button class="ab" data-a="close">See the table</button></div>`);
const radio = (k, label, list) => `<fieldset><legend>${label}</legend>${list.map(([v, t]) => `<label><input type="radio" name="${k}" value="${v}" ${opt[k] === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>`;
const check = (k, label) => `<label class="ck"><input type="checkbox" name="${k}" ${opt[k] ? 'checked' : ''}><span>${label}</span></label>`;
const LEVELS = () => radio('level', 'Computer players', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]);
function newDialog() {
  modal(`<h2>New game</h2><fieldset><legend>Mode</legend>${Object.entries(MODES).map(([v, t]) => `<label><input type="radio" name="mode" value="${v}" ${mode === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>${LEVELS()}
  <p class="note">Quick skips the Charleston. The daily deal is the same for everyone each day and is always played on Medium. Charleston practice stops after the passes and scores them.</p>
  <label class="num" for="dealNo">Deal number <input id="dealNo" type="text" inputmode="numeric" maxlength="6" placeholder="Random" autocomplete="off"></label><p class="note">The same number always gives the same tiles. Share it with a friend, or try a deal again.</p>
  <div class="row"><button class="ab go" data-a="deal">Deal the tiles</button>${phase === 'over' ? '' : '<button class="ab" data-a="close">Keep playing</button>'}</div>`);
}
function settings() {
  modal(`<h2>Settings</h2>${LEVELS()}<p class="note">A new level starts with the next game.</p>${radio('speed', 'Game speed', [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']])}${radio('mat', 'Table mat', [['peacock', 'Peacock'], ['plum', 'Plum'], ['navy', 'Navy'], ['jade', 'Jade']])}${radio('view', 'Table view', [['auto', 'Automatic'], ['3d', '3D table'], ['flat', 'Flat table']])}
  ${check('coach', 'Show closest hands and mark useful tiles')}${check('timer', 'Show the timer')}${check('sound', 'Tile sounds')}${check('voice', 'Say discards out loud')}
  <div class="row"><button class="ab go" data-a="close">Done</button></div>`);
}
function statsBox() {
  const p = stats.games ? Math.round(100 * stats.wins / stats.games) : 0, won = Object.keys(stats.hands).length, row = (a, b) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`;
  modal(`<h2>Your statistics</h2><table>${row('Games played', stats.games)}${row('Wins', `${stats.wins} (${p}%)`)}${row('Wall games', stats.walls)}${row('Winning streak', `${stats.streak} now, ${stats.bestStreak} best`)}${row('Best win', `${stats.best} points`)}${row('Fastest win', stats.fastest ? clock(stats.fastest) : 'None yet')}${row('Time played', clock(stats.time))}${['easy', 'medium', 'hard'].map(l => row(`Wins on ${l}`, `${stats.lv[l][1]} of ${stats.lv[l][0]}`)).join('')}${row('Hands won on the card', `${won} of ${E.HANDS.length}`)}</table><p class="note">Saved in this browser only.</p>
  <div class="row"><button class="ab go" data-a="close">Done</button><button class="ab" data-a="reset">Reset</button></div>`);
}
function help() {
  modal(`<h2>How to play</h2><ol>
  <li><b>Goal.</b> Collect 14 tiles that match one line on the card exactly. The three colors on a line mean three different suits, not fixed ones.</li>
  <li><b>Charleston.</b> Before play, pass three tiles you don't need right, across, then left. Jokers can't be passed.</li>
  <li><b>Your turn.</b> You draw a tile, then discard one. Tap a tile to pick it, then tap Discard.</li>
  <li><b>Calling.</b> When someone discards a tile you need for a set of three or more, you can call it and show the set. For a single or a pair you can only call the tile that wins.</li>
  <li><b>Jokers.</b> A joker fills in for any tile in a set of three or more, never in a single or a pair. On your turn, swap the real tile for a joker in any exposed set.</li>
  <li><b>X and C.</b> X hands may use called sets. C hands stay concealed until the winning tile.</li></ol>
  <p>Tiles with a gold mark belong to your closest hand. Tap a hand on the card to aim for it instead.</p>
  <p>Keyboard: arrow keys move along your tiles, Enter picks and then discards, H gives a hint and U takes back your last turn.</p>
  <div class="row"><button class="ab go" data-a="close">Got it</button></div>`);
}

// ---------- input ----------
function pickTile(id) {
  const k = waiter?.kind; if (!['discard', 'pass', 'courtesy'].includes(k)) return;
  if (k === 'discard') { if (sel.has(id)) return doDiscard(); sel.clear(); sel.add(id); jokerWarn = false; }
  else { if (sel.has(id)) sel.delete(id); else { if (E.kindOf(id) === E.JOKER) return toast("Jokers can't be passed."); if (sel.size >= 3) return toast('Three tiles at most. Tap one to put it back.'); sel.add(id); } }
  sfx.select(); render();
}
function doDiscard() {
  const id = [...sel][0]; if (id === undefined) return toast('Choose a tile first.');
  if (E.kindOf(id) === E.JOKER && !jokerWarn) { jokerWarn = true; return toast('That is a joker, and nobody can call it. Discard it again if you are sure.', 3500); }
  jokerWarn = false; waiter.ok({ t: 'discard', id });
}
// the coach's choice: the tile that helps the closest hands least
function coachDiscard() {
  const src = pin !== null ? ranked.filter(r => r.t.hand.idx === pin) : ranked, v = E.keepValues(src, E.countKinds(me().hand), 1.2);
  const t = me().hand.filter(i => E.kindOf(i) !== 35); if (!t.length) return me().hand[0];
  return src.length ? t.sort((a, z) => v[E.kindOf(a)] - v[E.kindOf(z)])[0] : E.botDiscard(G, 0, 'hard', () => 0.5);
}
function hint() {
  const k = waiter?.kind, c = E.countKinds(me().hand), b = best();
  if (k === 'discard') {
    if (E.findWin(me().hand, me().melds)) return toast('You already have Mah Jongg. Declare it!');
    const id = coachDiscard();
    sel.clear(); sel.add(id); hintId = id; render(); toast(`Discard ${name(id)}. It helps your closest hands the least.`, 3500);
  } else { const v = E.keepValues(pin !== null ? ranked.filter(r => r.t.hand.idx === pin) : ranked, c, 1.1, 120), n = k === 'pass' ? 3 : 3;
    const t = me().hand.filter(i => E.kindOf(i) !== 35).sort((a, z) => v[E.kindOf(a)] - v[E.kindOf(z)]).slice(0, n); sel = new Set(t); render(); toast(`Pass ${t.map(name).join(', ')}.`, 3500); }
}
const ACT = {
  new: () => newDialog(),
  deal: () => { const m = $('#gModal [name=mode]:checked')?.value, raw = $('#dealNo')?.value.trim(); if (m) mode = m; const no = raw && mode !== 'daily' ? parseInt(raw.replace(/\D/g, ''), 10) : null; newGame({ no: no > 0 ? no : null }); },
  next: () => { if (mode === 'daily') mode = 'classic'; newGame(); }, replay: () => newGame({ no: G.no }),
  undo: () => { if (hist.length < 2) return; hist.pop(); const s = JSON.parse(hist.pop()); s.G.undos = G.undos + 1; s.G.time = G.time; newGame({ resume: s, undo: true }); toast('Last turn taken back.'); },
  close: closeModal, help, settings, stats: statsBox, result,
  card: () => root.classList.toggle('cardopen'),
  full: () => document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.().catch(() => {}),
  reset: () => { totals = [0, 0, 0, 0]; store.set('totals', totals); Object.assign(stats, newStats()); store.set('stats', stats); labels(); statsBox(); },
  discard: doDiscard, mahj: () => waiter?.kind === 'discard' && waiter.ok({ t: 'mahj' }), swap: () => waiter?.ok({ t: 'swap' }), hint,
  pass: () => { if (waiter.kind === 'pass' && sel.size !== 3 && !waiter.blind) return toast('Choose 3 tiles to pass.'); waiter.ok([...sel]); },
  sort: () => { sortBy = sortBy === 'suit' ? 'fit' : 'suit'; render(); },
};
root.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.c) return waiter?.kind === 'choice' && waiter.ok(b.dataset.c);
  if (b.dataset.id) return pickTile(+b.dataset.id);
  if (b.dataset.h) { if (!G || phase === 'over') return; const h = +b.dataset.h; if (!ranked.some(r => r.t.hand.idx === h)) return toast('That hand is no longer possible.'); pin = pin === h ? null : h; render(); return; }
  if (b.dataset.a) ACT[b.dataset.a]?.();
});
root.addEventListener('change', e => {
  const t = e.target; if (!(t.name in opt)) return; opt[t.name] = t.type === 'checkbox' ? t.checked : t.value; store.set('opt', opt);
  if (t.name === 'sound') setSound(opt.sound); if (t.name === 'mat') { root.dataset.mat = opt.mat; table?.setMat(opt.mat); } if (t.name === 'view') makeTable(); if (t.name === 'coach' && G) render();
});
document.addEventListener('keydown', e => {
  const t = e.target; if (t !== document.body && !root.contains(t)) return;
  if (!$('#gModal').hidden) {
    if (e.key === 'Escape') ACT.close();
    if (e.key === 'Tab') { const f = $$('#gModal button,#gModal input'); const a = f[0], z = f.at(-1); if (e.shiftKey && t === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && t === z) { e.preventDefault(); a.focus(); } } return;
  }
  if (t.dataset?.id && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { const b = $$('#gRack .tile'); b[(b.indexOf(t) + (e.key === 'ArrowRight' ? 1 : -1) + b.length) % b.length]?.focus(); e.preventDefault(); }
  if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey && ['discard', 'pass', 'courtesy'].includes(waiter?.kind)) hint();
  if (e.key.toLowerCase() === 'u' && !e.ctrlKey && !e.metaKey && waiter?.kind === 'discard') ACT.undo();
});
if (!root.requestFullscreen) $('.g-full').hidden = true;
// Start straight away: continue a saved game, or deal a new one. The 3D table loads once the page has settled.
const saved = store.get('save.' + mode, null);
if (saved?.G?.log && (mode !== 'daily' || saved.G.no === today())) { newGame({ resume: saved }); toast('Welcome back. Your game continues.', 3000); } else newGame();
const go = () => (window.requestIdleCallback || setTimeout)(makeTable); document.readyState === 'complete' ? go() : addEventListener('load', go);
if (location.hash === '#test') window.__amj = { get G() { return G; }, get w() { return waiter; }, get phase() { return phase; }, E, hint, opt, get mode() { return mode; } };
