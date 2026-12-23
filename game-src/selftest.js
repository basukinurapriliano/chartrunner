// Uji cepat inti simulasi:  node game-src/selftest.js
require('./sim.js');
const S = globalThis.ChartSim;
const key = '2026-01-01:BBCA';
// mainkan: lompat tiap 34 frame sampai margin call, lalu rekam
const sim = S.create({ assetId: 'BBCA', diffId: 'normal', seedKey: key });
const deltas = []; let last = 0;
while (!sim.over) {
  const f = sim.frame > 0 && sim.frame % 34 === 0;
  if (f) { deltas.push(sim.frame - last); last = sim.frame; }
  sim.step(f);
}
const claim = { assetId: 'BBCA', diffId: 'normal', seedKey: key, deltas, frames: sim.frame,
  profit: sim.profit, dist: Math.round(sim.dist / 10), divs: sim.divs };
const ok = S.verify(claim);
const bad = S.verify({ ...claim, profit: claim.profit + 0.5 });
const wrongSeed = S.verify({ ...claim, seedKey: '2026-01-02:BBCA' });
console.log('asli      :', ok.ok);
console.log('profit palsu:', bad.ok, bad.reason);
console.log('seed salah :', wrongSeed.ok, wrongSeed.reason);
process.exit(ok.ok && !bad.ok && !wrongSeed.ok ? 0 : 1);
