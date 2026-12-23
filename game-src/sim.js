/* Chart Runner: inti simulasi (tanpa DOM)
 * Satu sumber kebenaran untuk game di browser DAN verifikasi skor di server.
 * Setiap langkah = 1/60 detik. Semua keacakan berasal dari seedKey. */
(function (root) {
  'use strict';

  var VERSION = 1;
  var STEP = 6;          // lebar satu kolom chart (satuan dunia)
  var H = 600;           // tinggi arena (satuan dunia)
  var PREFILL_W = 1300;  // lebar chart yang dibuat di awal
  var SPAWN_X = 1320;    // posisi muncul koin dan power-up
  var BALL_X = 200;
  var MAX_FRAMES = 216000; // batas verifikasi: 1 jam permainan

  var ASSET_PARAMS = {
    IHSG:   { vol: 0.7,  speed: 2.6, band: 0.27 },
    BBCA:   { vol: 1.0,  speed: 3.0, band: 0.24 },
    TLKM:   { vol: 0.85, speed: 2.8, band: 0.25 },
    GOTO:   { vol: 1.5,  speed: 3.3, band: 0.21 },
    USDIDR: { vol: 0.55, speed: 2.4, band: 0.29 },
    XAU:    { vol: 0.8,  speed: 2.8, band: 0.25 },
    BTC:    { vol: 1.7,  speed: 3.5, band: 0.2 }
  };
  var DIFF_PARAMS = {
    mudah:  { speed: 0.85, band: 1.25, vol: 0.8,  reward: 0.8 },
    normal: { speed: 1,    band: 1,    vol: 1,    reward: 1 },
    sulit:  { speed: 1.18, band: 0.8,  vol: 1.25, reward: 1.35 }
  };

  var EVC = { spike: '#facc15', narrow: '#ef4444', bonus: '#22c55e', calm: '#38bdf8', coinrain: '#a3e635' };
  function EV(type, txt) { return { type: type, txt: txt, col: EVC[type] }; }
  var EVENTS_GEN = [
    EV('spike', '⚡ Berita mengejutkan! Volatilitas naik'),
    EV('narrow', '🔴 Sentimen negatif, jalur menyempit'),
    EV('bonus', '🟢 Rally! Profit berjalan lebih cepat')
  ];
  var EVENTS_BY = {
    IHSG: [EV('calm', '🏦 BI menahan suku bunga: pasar tenang'), EV('spike', '📉 Asing jual bersih: volatilitas naik'), EV('bonus', '📊 Window dressing: indeks rally')],
    BBCA: [EV('bonus', '💹 Laba kuartalan naik: rally'), EV('narrow', '🔴 Rights issue: jalur menyempit'), EV('coinrain', '💰 Dividen interim: hujan dividen!')],
    TLKM: [EV('coinrain', '💰 Dividen jumbo: hujan dividen!'), EV('spike', '⚡ Isu spin-off: volatilitas naik'), EV('calm', '😌 Pasar defensif: jalur lebih lebar')],
    GOTO: [EV('spike', '🚀 Isu merger! Volatilitas naik'), EV('bonus', '🟢 Rally saham gocap: profit lebih cepat'), EV('narrow', '🔴 Rugi membengkak: jalur menyempit')],
    USDIDR: [EV('spike', '🇺🇸 The Fed hawkish: rupiah bergejolak'), EV('calm', '🏦 BI intervensi: kurs tenang'), EV('narrow', '🔴 Arus modal asing keluar: jalur menyempit')],
    XAU: [EV('bonus', '🌍 Ketegangan global: emas rally'), EV('calm', '😌 Pasar tenang: jalur lebih lebar'), EV('spike', '💵 Dolar menguat: emas bergejolak')],
    BTC: [EV('spike', '🐋 Whale bergerak: volatilitas naik'), EV('bonus', '🔔 Efek halving: rally'), EV('narrow', '🔴 Regulasi ketat: jalur menyempit')]
  };

  function hashStr(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // opts: { assetId, diffId, seedKey }  (seedKey kosong = acak biasa, tidak bisa diverifikasi)
  function create(opts) {
    var ap = ASSET_PARAMS[opts.assetId], dp = DIFF_PARAMS[opts.diffId];
    if (!ap || !dp) throw new Error('aset atau level tidak dikenal');
    var rng = opts.seedKey ? mulberry(hashStr(opts.seedKey)) : Math.random;

    var s = {
      cols: [], coins: [], ball: null, gen: { y: H / 2, v: 0 },
      scrollX: 0, dist: 0, profit: 0, divs: 0, t: 0, evt: null, nextEvt: 9, coinGap: 260,
      shield: false, slowLeft: 0, magnetLeft: 0, inv: 0, frame: 0, over: false, sp: 0, events: []
    };

    function bandHalf() {
      var d = Math.min(s.profit / 0.6, 1);
      var e = s.evt;
      return H * ap.band * dp.band * (1 - 0.3 * d) * (e && e.type === 'narrow' ? 0.82 : e && e.type === 'calm' ? 1.12 : 1);
    }
    function volNow() {
      var e = s.evt;
      return ap.vol * dp.vol * (1 + Math.min(s.profit, 1.2)) * (e && e.type === 'spike' ? 1.9 : e && e.type === 'calm' ? 0.55 : 1);
    }
    function nextCol() {
      var g = s.gen, bh = bandHalf(), mid = H / 2, lo = bh + 16, hi = H - bh - 16;
      g.v = g.v * 0.93 + (rng() - 0.5) * volNow() * 3.1 + (mid - g.y) * 0.0025;
      g.y += g.v;
      if (g.y < lo) { g.y = lo; g.v = Math.abs(g.v) * 0.4; }
      if (g.y > hi) { g.y = hi; g.v = -Math.abs(g.v) * 0.4; }
      return { y: g.y, bh: bh };
    }
    function colAt(x) {
      var cols = s.cols, f = x / STEP, i = Math.floor(f);
      var a = cols[i] || cols[cols.length - 1], b2 = cols[i + 1] || a, u = f - i;
      return { y: a.y + (b2.y - a.y) * u, bh: a.bh + (b2.bh - a.bh) * u };
    }
    s.colAt = colAt;

    var n = Math.ceil(PREFILL_W / STEP) + 3;
    for (var i = 0; i < n; i++) s.cols.push(nextCol());
    s.ball = { x: BALL_X, y: H / 2, vy: 0, r: 16 };
    s.ball.y = colAt(s.ball.x).y;

    // Maju satu langkah (1/60 detik). flap = true bila pemain melompat di langkah ini.
    s.step = function (flap) {
      s.events = [];
      if (s.over) return;
      var ball = s.ball;
      if (flap) ball.vy = -6.8;

      s.t += 1 / 60;
      s.slowLeft = Math.max(0, s.slowLeft - 1 / 60);
      s.magnetLeft = Math.max(0, s.magnetLeft - 1 / 60);
      s.inv = Math.max(0, s.inv - 1 / 60);

      var sp = ap.speed * dp.speed * (s.slowLeft > 0 ? 0.6 : 1) * (1 + Math.min(s.profit, 1) * 0.35);
      s.sp = sp;
      s.scrollX += sp; s.dist += sp;
      while (s.scrollX >= STEP) { s.scrollX -= STEP; s.cols.shift(); s.cols.push(nextCol()); }

      var rate = 0.0000105 * dp.reward * (s.evt && s.evt.type === 'bonus' ? 2.2 : 1);
      s.profit += sp * rate * (1 + s.profit * 0.2);

      // berita pasar
      if (s.evt) {
        s.evt.left -= 1 / 60;
        if (s.evt.left <= 0) s.evt = null;
      } else if (s.t > s.nextEvt) {
        var L = EVENTS_BY[opts.assetId] || EVENTS_GEN;
        var idx = Math.floor(rng() * L.length), ne = L[idx];
        s.evt = { type: ne.type, left: 5 };
        s.events.push({ type: 'news', news: ne });
        s.nextEvt = s.t + 10 + rng() * 8;
      }

      // bola
      ball.vy = Math.min(ball.vy + 0.4, 9);
      ball.y += ball.vy;

      // dividen dan power-up
      s.coinGap -= sp;
      if (s.coinGap <= 0) {
        var c = s.cols[s.cols.length - 1];
        var rain = s.evt && s.evt.type === 'coinrain';
        var pk = (!rain && rng() < 0.24) ? ['shield', 'slow', 'magnet'][Math.floor(rng() * 3)] : null;
        s.coins.push({ x: SPAWN_X, y: c.y + (rng() - 0.5) * c.bh * 1.1, r: pk ? 11 : 9, kind: pk || 'div' });
        s.coinGap = rain ? 90 + rng() * 80 : 240 + rng() * 320;
      }
      for (var j = s.coins.length - 1; j >= 0; j--) {
        var k = s.coins[j]; k.x -= sp;
        var dx = k.x - ball.x, dy = k.y - ball.y;
        if (s.magnetLeft > 0 && k.kind === 'div' && dx * dx + dy * dy < 22500) {
          k.x -= dx * 0.08; k.y -= dy * 0.08; dx = k.x - ball.x; dy = k.y - ball.y;
        }
        if (dx * dx + dy * dy < (k.r + ball.r + 4) * (k.r + ball.r + 4)) {
          s.coins.splice(j, 1);
          s.events.push({ type: 'pickup', kind: k.kind });
          if (k.kind === 'div') { s.divs++; s.profit += 0.004; }
          else if (k.kind === 'shield') s.shield = true;
          else if (k.kind === 'slow') s.slowLeft = 5;
          else s.magnetLeft = 7;
          continue;
        }
        if (k.x < -30) s.coins.splice(j, 1);
      }

      // keluar jalur?
      var c2 = colAt(ball.x);
      if (s.inv <= 0 && Math.abs(ball.y - c2.y) > c2.bh - ball.r * 0.35) {
        if (s.shield) {
          s.shield = false; s.inv = 1.2; ball.y = c2.y; ball.vy = 0;
          s.events.push({ type: 'shieldsave' });
        } else {
          s.over = true;
          s.events.push({ type: 'crash' });
        }
      }
      s.frame++;
    };

    return s;
  }

  // Putar ulang permainan dari rekaman lompatan (selisih nomor frame).
  function replay(opts, deltas, maxFrames) {
    var flaps = {}, f = 0, last = -1;
    for (var i = 0; i < deltas.length; i++) {
      var d = deltas[i];
      if (!Number.isInteger(d) || d < 0) throw new Error('rekaman tidak valid');
      if (i > 0 && d < 1) throw new Error('rekaman tidak valid');
      f += d; flaps[f] = true; last = f;
    }
    var sim = create(opts);
    var limit = Math.min(maxFrames || MAX_FRAMES, MAX_FRAMES);
    while (!sim.over && sim.frame < limit) sim.step(!!flaps[sim.frame]);
    sim.lastFlap = last;
    return sim;
  }

  // claim: { assetId, diffId, seedKey, deltas, frames, profit, dist, divs }
  function verify(claim) {
    try {
      if (!claim.seedKey) return { ok: false, reason: 'seed tidak ada' };
      if (!Array.isArray(claim.deltas)) return { ok: false, reason: 'rekaman tidak ada' };
      if (!Number.isInteger(claim.frames) || claim.frames < 1 || claim.frames > MAX_FRAMES) {
        return { ok: false, reason: 'jumlah frame tidak valid' };
      }
      var sim = replay({ assetId: claim.assetId, diffId: claim.diffId, seedKey: claim.seedKey }, claim.deltas, claim.frames + 1);
      if (!sim.over) return { ok: false, reason: 'rekaman tidak berakhir di margin call' };
      if (sim.frame !== claim.frames) return { ok: false, reason: 'jumlah frame tidak cocok' };
      if (sim.lastFlap >= sim.frame) return { ok: false, reason: 'ada lompatan setelah game berakhir' };
      if (sim.divs !== claim.divs) return { ok: false, reason: 'dividen tidak cocok' };
      if (Math.round(sim.dist / 10) !== claim.dist) return { ok: false, reason: 'jarak tidak cocok' };
      if (!(Math.abs(sim.profit - claim.profit) < 1e-9)) return { ok: false, reason: 'profit tidak cocok' };
      return { ok: true, profit: sim.profit, dist: Math.round(sim.dist / 10), divs: sim.divs, frames: sim.frame };
    } catch (e) {
      return { ok: false, reason: e && e.message ? e.message : 'gagal memverifikasi' };
    }
  }

  root.ChartSim = {
    VERSION: VERSION, STEP: STEP, H: H, BALL_X: BALL_X, MAX_FRAMES: MAX_FRAMES,
    ASSET_PARAMS: ASSET_PARAMS, DIFF_PARAMS: DIFF_PARAMS, EVENTS_BY: EVENTS_BY, EVENTS_GEN: EVENTS_GEN,
    hashStr: hashStr, mulberry: mulberry, create: create, replay: replay, verify: verify
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
