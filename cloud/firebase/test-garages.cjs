// Garage merge rules of cloud.js (mergeGarages). Run: node cloud/firebase/test-garages.cjs
const s = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../cloud.js'), 'utf8');
const cut = (a, b) => s.slice(s.indexOf(a), s.indexOf(b));
const merge = new Function(cut('  const byT', '  // Garage parts') + cut('  function mergeGarages', '  function mergeDistricts') + ';return mergeGarages')();
const A = require('node:assert/strict');
const G = (id, t, o) => ({ id, t, ...o }), S = (list, o) => ({ v: 1, list, ...o }), ids = (r) => r.list.map((g) => g.id), home = (r) => r.list.filter((g) => g.home).map((g) => g.id);
// both ways round, and merging the result again changes nothing
function both(a, b, check) { for (const [x, y] of [[a, b], [b, a]]) { const r = merge(x, y); check(r); A.deepEqual(merge(r, y), r); A.deepEqual(merge(r, x), r); A.deepEqual(merge(r, r), r); } }
const X = G('x', 1, { home: true }), Y = G('y', 2), Z = G('z', 3);
both(S([X]), S([Y]), (r) => { A.deepEqual(ids(r), ['x', 'y']); A.ok(!('rm' in r) && !('mv' in r)); });
// removed on one device: stays away, also when the other device still has it (or an old version put it back)
both(S([X, Z], { rm: { y: 9 }, mv: 9 }), S([X, Y, Z]), (r) => { A.deepEqual(ids(r), ['x', 'z']); A.equal(r.mv, 9); A.deepEqual(r.rm, { y: 9 }); });
// removed here, moved there later: removed wins
both(S([X], { rm: { y: 9 }, mv: 9 }), S([X, G('y', 20, { c: 2 })], { mv: 20 }), (r) => { A.deepEqual(ids(r), ['x']); A.equal(r.mv, 20); });
// moved: newer place, same order as built
both(S([X, G('y', 50, { c: 2, lat: 7 }), Z]), S([X, Y, Z]), (r) => { A.deepEqual(ids(r), ['x', 'y', 'z']); A.equal(r.list[1].lat, 7); });
// home garage removed: the next one is home everywhere
both(S([G('y', 9, { c: 2, home: true, hs: 9 })], { rm: { x: 9 }, mv: 9 }), S([X, Y]), (r) => { A.deepEqual(ids(r), ['y']); A.deepEqual(home(r), ['y']); });
// another home chosen, while the other device moved the old home later: chosen home wins, nothing is lost
both(S([G('y', 9, { c: 2, home: true, hs: 9 }), G('x', 9, { c: 1 })]), S([G('x', 30, { c: 1, home: true, lat: 5 }), Y]), (r) => { A.deepEqual(ids(r), ['y', 'x']); A.deepEqual(home(r), ['y']); A.equal(r.list[1].lat, 5); });
// two devices chose different homes: the later choice
both(S([G('y', 9, { c: 2, home: true, hs: 9 }), G('x', 9, { c: 1 }), Z]), S([G('z', 12, { c: 3, home: true, hs: 12 }), G('x', 12, { c: 1 }), Y]), (r) => { A.deepEqual(ids(r), ['z', 'x', 'y']); A.deepEqual(home(r), ['z']); });
// first start before signing in: that second home is dropped, the original (or the chosen one) stays
both(S([X, Y]), S([G('w', 90, { home: true })]), (r) => { A.deepEqual(ids(r), ['x', 'y']); A.deepEqual(home(r), ['x']); });
// each device removed the one the other kept: never without a garage
both(S([Y], { rm: { x: 9 } }), S([X], { rm: { y: 11 } }), (r) => { A.deepEqual(ids(r), ['y']); A.deepEqual(home(r), ['y']); A.deepEqual(r.rm, { x: 9 }); });
A.deepEqual(merge(null, S([X])).list, [X]); A.deepEqual(ids(merge(S([]), S([]))), []);
console.log('garage merge ok');
