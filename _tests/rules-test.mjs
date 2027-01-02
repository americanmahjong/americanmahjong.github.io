// Tests the game rules without any design code. Run: node _tests/rules-test.mjs 1000
import * as E from '../assets/js/rules.js';
import { CARD } from '../assets/js/card.js';
import assert from 'node:assert/strict';
const K = n => E.KIND_NAMES.indexOf(n);
const take = (...names) => { const used = new Set(); return names.map(n => { const t = E.TILES.find(x => x.kind === K(n) && !used.has(x.id)); assert(t, n); used.add(t.id); return t.id; }); };
const rep = (n, c) => Array(c).fill(n);
// tile set
assert.equal(E.TILES.length, 152); assert.equal(E.TILES.filter(t => t.kind === E.JOKER).length, 8); assert.equal(E.TILES.filter(t => t.kind === E.FLOWER).length, 8);
assert.equal(E.HANDS.length, 43); assert(CARD.every(c => c.hands.length));
for (const t of E.TARGETS) assert.equal(t.groups.reduce((a, g) => a + g.n, 0), 14);
// wins and joker limits
const like = [...rep('Flower', 2), ...rep('3 Crak', 4), ...rep('3 Bam', 4), ...rep('3 Dot', 4)];
assert(E.findWin(take(...like), [])); assert.equal(E.findWin(take(...like).slice(1), []), null, '13 tiles never win');
assert(E.findWin(take(...rep('Flower', 2), ...rep('3 Crak', 3), 'Joker', ...rep('3 Bam', 4), ...rep('3 Dot', 4)), []), 'joker in a kong');
assert.equal(E.findWin(take('Flower', 'Joker', ...rep('3 Crak', 4), ...rep('3 Bam', 4), ...rep('3 Dot', 4)), []), null, 'no joker in a pair');
// concealed hands cannot use exposed sets; exposures must fit the card
const ids = take(...rep('5 Crak', 3)); assert(E.TARGETS.filter(t => t.hand.concealed).every(t => E.remaining(t, [{ kind: K('5 Crak'), tiles: ids }]) === null));
// calling: the called tile plus two others, jokers allowed, never a pair, never a joker
const P = h => ({ hand: take(...h), melds: [] });
assert.equal(E.exposureOptions(P(['3 Bam']), K('3 Bam')).length, 0); assert(E.exposureOptions(P(['3 Bam', 'Joker']), K('3 Bam')).some(o => o.size === 3)); assert.equal(E.exposureOptions(P(rep('Joker', 3)), E.JOKER).length, 0);
// scoring
const t25 = E.TARGETS.find(t => t.hand.points === 25), sp = E.TARGETS.find(t => t.hand.singles);
assert.deepEqual(E.score(t25, { jokerless: false, selfPick: false, winner: 0, discarder: 2 }).pay, [100, -25, -50, -25]);
assert.deepEqual(E.score(t25, { jokerless: true, selfPick: true, winner: 1, discarder: -1 }).pay, [-100, 300, -100, -100]);
assert.equal(E.score(sp, { jokerless: true, selfPick: false, winner: 0, discarder: 1 }).jokerlessBonus, false);
// numbered deals repeat exactly
assert.deepEqual(E.numberedDeal(4821), E.numberedDeal(4821)); assert.notDeepEqual(E.numberedDeal(4821).wall, E.numberedDeal(4822).wall);

// automatic games
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
export function play(no, levels, { charleston = 2, st } = {}) {
  const g = E.numberedDeal(no), f = E.seeded(no + 99), pl = g.players, dist = () => pl.map(p => E.rankHands(p.hand.slice(0, 14), [], null)[0].d);
  const d0 = st?.detail && dist(); let d1;
  for (const [i, d] of [1, 2, 3, 3, 2, 1].slice(0, charleston * 3).entries()) {
    const out = pl.map((p, s) => E.botPass(p.hand, 3, levels[s], f)); assert(out.flat().every(x => E.kindOf(x) !== E.JOKER));
    out.forEach((t, s) => { pl[s].hand = pl[s].hand.filter(x => !t.includes(x)); }); out.forEach((t, s) => pl[(s + d) % 4].hand.push(...t)); if (i === 2 && st?.detail) d1 = dist();
  }
  if (st?.detail) { st.d0.push(...d0); if (d1) st.d1.push(...d1); st.d2.push(...dist()); }
  let s = g.east, draw = false, turns = 0;
  const end = (seat, from, t) => { const p = pl[seat], jl = E.isJokerless(p), r = E.score(t, { jokerless: jl, selfPick: from < 0, winner: seat, discarder: from }); assert.equal(r.pay.reduce((a, b) => a + b), 0); st.win[seat]++; st.byLevel[levels[seat]] = (st.byLevel[levels[seat]] || 0) + 1; if (from < 0) st.self++; if (jl) st.jokerless++; if (seat === g.east) st.east++; st.turns.push(turns); const k = t.hand.cat; st.cat[k] = (st.cat[k] || 0) + 1; const h = k + ' ' + t.hand.no; st.hand[h] = (st.hand[h] || 0) + 1; if (!p.melds.length) st.noexp++; };
  for (;;) {
    const all = [...g.wall, ...g.discards.map(d => d.id), ...pl.flatMap(p => [...p.hand, ...p.melds.flatMap(m => m.tiles)])]; assert.equal(new Set(all).size, 152); assert.equal(all.length, 152);
    if (draw) { if (!g.wall.length) { st.walls++; return; } pl[s].hand.push(g.wall.shift()); }
    for (let w; (w = E.jokerSwaps(g, s)[0]);) { E.doSwap(g, s, w); st.swaps++; }
    assert.equal(pl[s].hand.length + pl[s].melds.reduce((a, m) => a + m.tiles.length, 0), 14);
    let t = E.findWin(pl[s].hand, pl[s].melds); if (t) return end(s, -1, t);
    const id = E.botDiscard(g, s, levels[s], f); pl[s].hand.splice(pl[s].hand.indexOf(id), 1); turns++; let claimed = false;
    if (E.kindOf(id) !== E.JOKER) {
      for (let i = 1; i < 4; i++) { const q = (s + i) % 4; t = E.findWin([...pl[q].hand, id], pl[q].melds); if (t) { pl[q].hand.push(id); return end(q, s, t); } }
      for (let i = 1; i < 4; i++) { const q = (s + i) % 4, o = E.botCall(g, q, id, levels[q], f); if (o) { pl[q].hand = pl[q].hand.filter(x => !o.tiles.includes(x)); pl[q].melds.push({ kind: E.kindOf(id), tiles: [...o.tiles, id] }); s = q; draw = false; claimed = true; st.calls++; break; } }
    }
    if (!claimed) { g.discards.push({ id, by: s }); s = (s + 1) % 4; draw = true; }
  }
}
export const newSt = detail => ({ detail, win: [0, 0, 0, 0], walls: 0, self: 0, jokerless: 0, east: 0, noexp: 0, swaps: 0, calls: 0, turns: [], d0: [], d1: [], d2: [], cat: {}, hand: {}, byLevel: {} });
const N = +process.argv[2] || 200;
const show = (n, st) => { const w = N - st.walls, p = x => (100 * x / w).toFixed(1) + '%'; console.log(`\n${n}: ${N} games`); console.log(' wall games', (100 * st.walls / N).toFixed(1) + '%', '| self-picked', p(st.self), '| jokerless', p(st.jokerless), '| dealer wins', p(st.east), '| won with nothing exposed', p(st.noexp)); console.log(' discards per won game', avg(st.turns).toFixed(1), '| calls per game', (st.calls / N).toFixed(2), '| joker swaps per game', (st.swaps / N).toFixed(2), '| wins by level', JSON.stringify(st.byLevel)); if (st.detail) console.log(' tiles away: dealt', avg(st.d0).toFixed(2), 'after first Charleston', st.d1.length ? avg(st.d1).toFixed(2) : '-', 'after second', avg(st.d2).toFixed(2)); console.log(' sections', Object.entries(st.cat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${p(v)}`).join(', ')); console.log(' top hands', Object.entries(st.hand).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${p(v)}`).join(', '), '| never won:', E.HANDS.filter(h => !st.hand[h.cat + ' ' + h.no]).map(h => h.cat + ' ' + h.no).join(', ') || 'none'); };
for (const [n, lv, o] of [['Full Charleston, four strong players', ['hard', 'hard', 'hard', 'hard'], { charleston: 2 }], ['No Charleston (quick mode)', ['hard', 'hard', 'hard', 'hard'], { charleston: 0 }], ['Mixed levels', ['hard', 'medium', 'easy', 'medium'], { charleston: 2 }]]) { const st = newSt(true); for (let i = 1; i <= N; i++) play(i, lv, { ...o, st }); show(n, st); }
console.log('\nAll rule checks passed.');
