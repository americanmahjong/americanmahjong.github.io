// American mahjong rules engine. No DOM here, so it also runs in Node for testing.
import { CARD } from './card.js';

export const JOKER = 35, FLOWER = 34, WHITE = 33;
export const SUITS = ['Crak', 'Bam', 'Dot'];
// kinds: 0-8 Crak 1-9, 9-17 Bam, 18-26 Dot, 27-30 N E W S, 31 red 32 green 33 white(soap), 34 flower, 35 joker
export const KIND_NAMES = [];
for (const s of SUITS) for (let n = 1; n <= 9; n++) KIND_NAMES.push(`${n} ${s}`);
KIND_NAMES.push('North', 'East', 'West', 'South', 'Red Dragon', 'Green Dragon', 'Soap', 'Flower', 'Joker');

export const TILES = []; // id -> {id, kind, art}
for (let k = 0; k < 36; k++) {
  const copies = k === FLOWER || k === JOKER ? 8 : 4;
  for (let i = 0; i < copies; i++) {
    TILES.push({ id: TILES.length, kind: k, art: k === FLOWER ? 34 + i : k === JOKER ? 42 : k });
  }
}
export const kindOf = id => TILES[id].kind;
export const copiesOf = k => (k >= 34 ? 8 : 4);

// ---------- expand the card into concrete 14-tile targets ----------
const PERMS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
const RUN = 'pqrst';
function tok(t) {
  const m = /^(([0-9FNEWSDpqrst])\2*)([abc])?$/.exec(t);
  if (!m) throw new Error('bad token ' + t);
  return { n: m[1].length, s: m[2], suit: m[3] ? 'abc'.indexOf(m[3]) : -1 };
}
export const HANDS = [];
export const TARGETS = [];
CARD.forEach(cat => cat.hands.forEach((h, i) => {
  const toks = h.p.split(' ').map(tok);
  const total = toks.reduce((a, t) => a + t.n, 0);
  if (total !== 14) throw new Error(`${cat.name} ${i + 1}: ${total} tiles`);
  const hand = { idx: HANDS.length, cat: cat.name, no: i + 1, toks, points: h.v, concealed: !!h.c, singles: !!cat.singles, note: h.n || '' };
  HANDS.push(hand);
  const maxRun = Math.max(-1, ...toks.map(t => RUN.indexOf(t.s)));
  const bases = maxRun < 0 ? [0] : Array.from({ length: 9 - maxRun }, (_, x) => x + 1);
  const seen = new Set();
  for (const base of bases) for (const perm of PERMS) {
    const groups = toks.map(t => {
      let k;
      const su = t.suit >= 0 ? perm[t.suit] : -1;
      if (t.s === 'F') k = FLOWER;
      else if (t.s === '0') k = WHITE;
      else if ('NEWS'.includes(t.s)) k = 27 + 'NEWS'.indexOf(t.s);
      else if (t.s === 'D') k = 31 + su;
      else if (RUN.includes(t.s)) k = su * 9 + base + RUN.indexOf(t.s) - 1;
      else k = su * 9 + (+t.s) - 1;
      return { k, n: t.n };
    });
    const key = groups.map(g => g.k + 'x' + g.n).sort().join();
    if (seen.has(key)) continue;
    seen.add(key);
    TARGETS.push({ hand, groups, key });
  }
}));

// Remove exposed melds from a target. Returns the groups still to build, or null if it does not fit.
export function remaining(target, melds) {
  if (!melds.length) return target.groups;
  if (target.hand.concealed) return null;
  const left = target.groups.slice();
  for (const m of melds) {
    const i = left.findIndex(g => g.k === m.kind && g.n === m.tiles.length);
    if (i < 0) return null;
    left.splice(i, 1);
  }
  return left;
}

export function countKinds(ids) {
  const c = new Array(36).fill(0);
  for (const id of ids) c[kindOf(id)]++;
  return c;
}

const _hard = new Int8Array(36), _soft = new Int8Array(36);
// How many tiles away is this hand? gone[k] = copies of k visible elsewhere (discarded or exposed).
function distance(groups, c, gone) {
  let hardMiss = 0, softMiss = 0, need = 0, scarce = 0;
  for (const g of groups) { if (g.n < 3) _hard[g.k] += g.n; else _soft[g.k] += g.n; }
  for (const g of groups) {
    const k = g.k, h = _hard[k], s = _soft[k];
    if (!h && !s) continue;
    _hard[k] = 0; _soft[k] = 0;
    const have = c[k], uh = Math.min(have, h), us = Math.min(have - uh, s);
    hardMiss += h - uh; softMiss += s - us; need += h + s;
    if (gone) {
      const live = copiesOf(k) - gone[k] - have;
      if (h - uh > live) { scarce = 99; continue; }
      if (h - uh > 0) scarce += (h - uh) * (live <= 1 ? 0.9 : live === 2 ? 0.55 : 0.35);
      if (s - us > 0) scarce += Math.max(0, (s - us) - (live - (h - uh))) * 0.5 + (live === 0 ? 0.25 : 0);
    }
  }
  const j = c[JOKER];
  return { d: hardMiss + Math.max(0, softMiss - j), scarce, hardMiss, softMiss };
}

// Rank every hand on the card for one player.
export function rankHands(concealed, melds, gone, limit = 99) {
  const c = countKinds(concealed), out = [];
  for (const t of TARGETS) {
    const g = remaining(t, melds);
    if (!g) continue;
    const r = distance(g, c, gone);
    if (r.scarce >= 99) continue;
    if (r.d > limit) continue;
    out.push({ t, groups: g, d: r.d, e: r.d + r.scarce - t.hand.points / 400 });
  }
  return out.sort((a, b) => a.e - b.e);
}

export function findWin(concealed, melds) {
  const size = concealed.length + melds.reduce((a, m) => a + m.tiles.length, 0);
  if (size !== 14) return null;
  const c = countKinds(concealed);
  let best = null;
  for (const t of TARGETS) {
    const g = remaining(t, melds);
    if (!g) continue;
    if (distance(g, c, null).d === 0 && (!best || t.hand.points > best.hand.points)) best = t;
  }
  return best;
}

// Value of each kind in hand, given ranked targets.
export function keepValues(ranked, c, sharp = 1.5, top = 60) {
  const v = new Array(36).fill(0);
  if (!ranked.length) return v;
  const e0 = ranked[0].e;
  for (let i = 0; i < Math.min(top, ranked.length); i++) {
    const r = ranked[i], w = Math.exp(-sharp * (r.e - e0));
    const need = {};
    for (const g of r.groups) need[g.k] = (need[g.k] || 0) + g.n;
    for (const k in need) if (c[k]) v[k] += w * Math.min(1, need[k] / c[k]) * (1 + 0.05 * need[k]);
  }
  v[JOKER] = 1e6;
  return v;
}

// Which tiles in the hand does this target use? (for highlighting)
export function tilesUsed(concealed, groups) {
  const need = {}; let soft = 0;
  for (const g of groups) need[g.k] = (need[g.k] || 0) + g.n;
  const used = new Set();
  for (const id of concealed) { const k = kindOf(id); if (need[k] > 0) { need[k]--; used.add(id); } }
  const c = countKinds(concealed);
  for (const g of groups) if (g.n >= 3) soft += g.n;
  let missing = Object.values(need).reduce((a, b) => a + b, 0);
  if (soft && missing) for (const id of concealed) if (kindOf(id) === JOKER) used.add(id);
  return used;
}

export function shuffle(a, rnd = Math.random) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// A repeatable random source: the same seed always gives the same numbers.
export function seeded(n) { let s = (n * 48271 + 12345) % 2147483646 + 1; const f = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 8; i++) f(); f.state = () => s; return f; }
// Deal number n always produces the same wall, hands and dealer.
export function numberedDeal(n) { const f = seeded(n), g = newDeal(n % 4, f); g.brk = Math.floor(f() * 76); g.no = n; g.rs = f.state(); return g; }

export function newDeal(east = 0, rnd = Math.random) {
  const wall = shuffle(TILES.map(t => t.id), rnd);
  const players = [0, 1, 2, 3].map(seat => ({ seat, hand: [], melds: [] }));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) players[(east + i) % 4].hand.push(...wall.splice(0, 4));
  for (let i = 0; i < 4; i++) players[(east + i) % 4].hand.push(wall.shift());
  players[east].hand.push(wall.shift());
  return { wall, players, discards: [], east, turn: east, lastDiscard: null };
}

export function goneFor(state, seat) {
  const g = new Array(36).fill(0);
  for (const d of state.discards) g[kindOf(d.id)]++;
  for (const p of state.players) for (const m of p.melds) for (const id of m.tiles) g[kindOf(id)]++;
  return g;
}

// Legal exposures a player can make with a discard. Sizes 3-6. At least the called tile is natural.
export function exposureOptions(player, kind) {
  if (kind === JOKER) return [];
  const nat = player.hand.filter(id => kindOf(id) === kind), jok = player.hand.filter(id => kindOf(id) === JOKER);
  const out = [];
  for (let size = 3; size <= 6; size++) {
    if (nat.length + jok.length < size - 1) break;
    const useN = Math.min(nat.length, size - 1);
    const tiles = [...nat.slice(0, useN), ...jok.slice(0, size - 1 - useN)];
    const melds = [...player.melds, { kind, tiles: [...tiles, -1] }];
    if (TARGETS.some(t => remaining(t, melds))) out.push({ size, tiles });
  }
  return out;
}

export function jokerSwaps(state, seat) {
  const hand = state.players[seat].hand, out = [];
  for (const p of state.players) p.melds.forEach((m, mi) => {
    const ji = m.tiles.findIndex(id => kindOf(id) === JOKER);
    if (ji < 0) return;
    const mine = hand.find(id => kindOf(id) === m.kind);
    if (mine !== undefined) out.push({ owner: p.seat, mi, ji, give: mine, take: m.tiles[ji], kind: m.kind });
  });
  return out;
}
export function doSwap(state, seat, s) {
  const p = state.players[seat];
  p.hand.splice(p.hand.indexOf(s.give), 1);
  p.hand.push(s.take);
  state.players[s.owner].melds[s.mi].tiles[s.ji] = s.give;
}

export function isJokerless(player, extra = []) {
  return ![...player.hand, ...extra, ...player.melds.flatMap(m => m.tiles)].some(id => kindOf(id) === JOKER);
}

export function score(target, { jokerless, selfPick, winner, discarder }) {
  let base = target.hand.points;
  const jl = jokerless && !target.hand.singles;
  if (jl) base *= 2;
  const pay = [0, 0, 0, 0];
  for (let s = 0; s < 4; s++) if (s !== winner) {
    const amt = base * (selfPick || s === discarder ? 2 : 1);
    pay[s] -= amt; pay[winner] += amt;
  }
  return { pay, base: target.hand.points, jokerlessBonus: jl };
}

// ---------- computer players ----------
export const LEVELS = {
  easy: { sharp: 0.7, noise: 0.7, callMax: 2, defend: 0, swap: 0.5 },
  medium: { sharp: 1.1, noise: 0.42, callMax: 3, defend: 0, swap: 1 },
  hard: { sharp: 1.15, noise: 0, callMax: 5, defend: 0.6, swap: 1 },
};

export function botPass(hand, n, level, rnd = Math.random) {
  const L = LEVELS[level], c = countKinds(hand), r = rankHands(hand, [], null), v = keepValues(r, c, L.sharp, 120);
  return hand.filter(id => kindOf(id) !== JOKER).map(id => ({ id, v: v[kindOf(id)] + rnd() * (0.02 + L.noise) }))
    .sort((a, b) => a.v - b.v).slice(0, n).map(x => x.id);
}

function danger(state, seat, kind, gone) {
  if (kind === JOKER) return 0;
  let risk = 0;
  for (const p of state.players) {
    if (p.seat === seat || !p.melds.length) continue;
    const shown = p.melds.reduce((a, m) => a + m.tiles.length, 0);
    let fit = 0, hit = 0;
    for (const t of TARGETS) {
      const g = remaining(t, p.melds);
      if (!g) continue;
      fit++;
      if (g.some(x => x.k === kind)) hit++;
    }
    if (fit) risk = Math.max(risk, (hit / fit) * Math.min(1, shown / 10));
  }
  if (gone[kind] >= copiesOf(kind) - 1) risk *= 0.4;
  return risk;
}

export function botDiscard(state, seat, level, rnd = Math.random) {
  const L = LEVELS[level], p = state.players[seat], gone = goneFor(state, seat), c = countKinds(p.hand);
  const r = rankHands(p.hand, p.melds, gone);
  const v = keepValues(r, c, L.sharp);
  const d0 = r.length ? r[0].d : 9;
  const late = state.wall.length < 40 ? 1 : state.wall.length < 65 ? 0.5 : 0.15;
  let best = null, bs = Infinity; const memo = {};
  for (const id of p.hand) {
    const k = kindOf(id);
    if (k === JOKER) continue;
    if (!(k in memo)) memo[k] = L.defend ? danger(state, seat, k, gone) * L.defend * late * (d0 >= 3 ? 3 : 1) : 0;
    const s = v[k] + memo[k] + rnd() * (0.01 + L.noise);
    if (s < bs) { bs = s; best = id; }
  }
  return best ?? p.hand[0];
}

export function botCall(state, seat, id, level, rnd = Math.random) {
  const L = LEVELS[level], p = state.players[seat], kind = kindOf(id);
  const opts = exposureOptions(p, kind);
  if (!opts.length) return null;
  const gone = goneFor(state, seat);
  const before = rankHands(p.hand, p.melds, gone);
  const b0 = before.length ? before[0].e : 99, bd = before.length ? before[0].d : 99;
  let pick = null, pe = Infinity;
  for (const o of opts) {
    const hand = p.hand.filter(x => !o.tiles.includes(x));
    const r = rankHands(hand, [...p.melds, { kind, tiles: [...o.tiles, id] }], gone);
    if (!r.length) continue;
    if (r[0].d < bd && r[0].d <= L.callMax && r[0].e < b0 - 0.3 && r[0].e < pe) { pe = r[0].e; pick = o; }
  }
  if (pick && level === 'easy' && rnd() < 0.4) return null;
  return pick;
}

export function courtesyWant(hand, level) {
  const r = rankHands(hand, [], null);
  const c = countKinds(hand), v = keepValues(r, c, 1.3, 80);
  return Math.min(3, hand.filter(id => kindOf(id) !== JOKER && v[kindOf(id)] < 0.25).length);
}
