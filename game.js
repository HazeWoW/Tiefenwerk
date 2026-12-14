'use strict';
/* =====================================================================
   TIEFENWERK – Spiel-Logik (ohne Oberfläche)
   ===================================================================== */

/* ========== HIER ANPASSEN ==========
   Standardwerte. Alles hier lässt sich auch in der App unter
   ⚙ Verwaltung ändern – die Werte dort haben Vorrang. */
const DEFAULTS = {
  tempo: 1,          // Spieltempo (2 = alles doppelt so schnell)
  epFaktor: 1,       // EP pro Aktion
  epBedarf: 1,       // EP-Bedarf pro Stufe (2 = Stufen dauern doppelt so lang)
  preisFaktor: 1,    // Verkaufspreise beim Händler
  kostenFaktor: 1,   // Preise für Verbesserungen
  fundFaktor: 1,     // Chance auf Edelsteine & Fossilien
  offlineBasisH: 4,  // Offline-Grenze ohne Verbesserung (Stunden)
  gehilfenEP: 0.25,  // Anteil EP, den Gehilfen bringen (0.25 = 25 %)
};
/* ========== ENDE HIER ANPASSEN ========== */

const G = (() => {
  const VERSION = '1.0.0';
  const SAVE_KEY = 'tiefenwerk_save_v1';

  const SKILLS = [
    { id: 'bergbau',   n: 'Bergbau',   icon: '⛏️' },
    { id: 'schuerfen', n: 'Schürfen',  icon: '💎' },
    { id: 'schmelzen', n: 'Schmelzen', icon: '🔥' },
    { id: 'schmieden', n: 'Schmieden', icon: '⚒️' },
    { id: 'handeln',   n: 'Handeln',   icon: '💰' },
  ];

  /* ---------- EP-Tabelle ---------- */
  const XP_TABLE = (() => {
    const t = [0, 0]; let p = 0;
    for (let l = 1; l < 99; l++) { p += Math.floor(l + 300 * Math.pow(2, l / 7)); t[l + 1] = Math.floor(p / 4); }
    return t;
  })();
  const MASTER_BASE = 1500000, MASTER_GROW = 1.05;

  /* ---------- Erze ---------- */
  const ORE_BASE = [
    { n: 'Kupfer',     lvl: 1,  xp: 5,  t: 6,   v: 1,   c: '#c8743a', ware: 'Kupfernieten' },
    { n: 'Zinn',       lvl: 5,  xp: 7,  t: 6.5, v: 2,   c: '#aeb7bc', ware: 'Zinnbecher' },
    { n: 'Eisen',      lvl: 15, xp: 10, t: 7,   v: 5,   c: '#8f6b5c', ware: 'Eisenbeschläge' },
    { n: 'Kohle',      lvl: 25, xp: 13, t: 7,   v: 8,   c: '#3a3a3a', noBar: true },
    { n: 'Silber',     lvl: 35, xp: 16, t: 7.5, v: 14,  c: '#dfe6ea', fuel: 1, ware: 'Silberkelch' },
    { n: 'Gold',       lvl: 45, xp: 20, t: 8,   v: 25,  c: '#f2c230', fuel: 1, ware: 'Goldring' },
    { n: 'Mithril',    lvl: 55, xp: 25, t: 8.5, v: 45,  c: '#5b7bd6', fuel: 2, ware: 'Mithrilkette' },
    { n: 'Adamant',    lvl: 67, xp: 31, t: 9,   v: 80,  c: '#3c9a5f', fuel: 2, ware: 'Adamantschild' },
    { n: 'Runit',      lvl: 80, xp: 38, t: 9.5, v: 140, c: '#44b6c9', fuel: 3, ware: 'Runenaxt' },
    { n: 'Sternenerz', lvl: 92, xp: 46, t: 10,  v: 250, c: '#c48bff', fuel: 3, ware: 'Sternenkrone' },
  ];
  const DEEP_NAMES = ['Glutstein', 'Schattenerz', 'Ätherit', 'Frostit', 'Magmit', 'Sturmerz', 'Nebelerz',
    'Blutstein', 'Mondsilber', 'Sonnenerz', 'Drachenerz', 'Kristallit', 'Leerenerz', 'Urgestein', 'Weltenerz'];
  const COAL = 3;
  const _ore = {};
  function ore(i) {
    if (_ore[i]) return _ore[i];
    let o;
    if (i < ORE_BASE.length) { o = Object.assign({ m: 0, fuel: 0 }, ORE_BASE[i]); }
    else {
      const k = i - ORE_BASE.length + 1;
      const nm = DEEP_NAMES[k - 1] || ('Urerz Kreis ' + (k - DEEP_NAMES.length));
      o = { n: nm, lvl: 99, m: 4 * k, xp: Math.round(46 * Math.pow(1.15, k)), t: Math.min(14, 10 + 0.3 * k),
        v: Math.round(250 * Math.pow(1.3, k)), c: `hsl(${(k * 47) % 360} 70% 58%)`, fuel: 3 + Math.floor(k / 3), deep: true };
      o.ware = nm + '-Artefakt';
    }
    o.i = i;
    o.lamp = Math.floor(i / 2);
    if (!o.noBar) {
      if (o.n.includes(' ')) o.bar = o.n + '-Barren';
      else o.bar = (o.n.endsWith('erz') ? o.n.slice(0, -3) : o.n) + 'barren';
    }
    _ore[i] = o; return o;
  }
  function layerName(i) { return (i + 1) + '. Sohle'; }

  /* ---------- Funde ---------- */
  const FINDS = [
    { id: 'g0', n: 'Quarz', lvl: 1, v: 15, kind: 'gem', c: '#f4f1ea' },
    { id: 'f0', n: 'Ammonit', lvl: 1, v: 20, kind: 'fossil' },
    { id: 'g1', n: 'Amethyst', lvl: 10, v: 40, kind: 'gem', c: '#9b59d0' },
    { id: 'f1', n: 'Trilobit', lvl: 15, v: 60, kind: 'fossil' },
    { id: 'g2', n: 'Topas', lvl: 20, v: 90, kind: 'gem', c: '#f0a53a' },
    { id: 'f2', n: 'Farnabdruck', lvl: 25, v: 120, kind: 'fossil' },
    { id: 'g3', n: 'Granat', lvl: 30, v: 180, kind: 'gem', c: '#a8283a' },
    { id: 'g4', n: 'Saphir', lvl: 40, v: 350, kind: 'gem', c: '#2f5fd0' },
    { id: 'f3', n: 'Urzeitzahn', lvl: 45, v: 500, kind: 'fossil' },
    { id: 'g5', n: 'Smaragd', lvl: 50, v: 700, kind: 'gem', c: '#25a35a' },
    { id: 'g6', n: 'Rubin', lvl: 60, v: 1200, kind: 'gem', c: '#e0233f' },
    { id: 'f4', n: 'Drachenknochen', lvl: 70, v: 2500, kind: 'fossil' },
    { id: 'g7', n: 'Diamant', lvl: 75, v: 4000, kind: 'gem', c: '#cfefff' },
    { id: 'g8', n: 'Drachenauge', lvl: 90, v: 9000, kind: 'gem', c: '#ff7a1a' },
    { id: 'f5', n: 'Urwurm-Fossil', lvl: 99, m: 3, v: 20000, kind: 'fossil' },
    { id: 'g9', n: 'Herz des Berges', lvl: 99, m: 10, v: 60000, kind: 'gem', c: '#ff3d6e' },
  ];
  const FIND_BY = {}; FINDS.forEach(f => FIND_BY[f.id] = f);

  /* ---------- Verbesserungen ---------- */
  const PICKS = [
    ['Holzhacke', 1, 0, null], ['Steinhacke', 1, 60, null], ['Bronzehacke', 5, 600, ['b1', 6]],
    ['Eisenhacke', 15, 4000, ['b2', 10]], ['Stahlhacke', 30, 25000, ['b2', 30]], ['Mithrilhacke', 55, 180000, ['b6', 12]],
    ['Adamanthacke', 67, 9e5, ['b7', 15]], ['Runenhacke', 80, 5e6, ['b8', 18]], ['Sternenhacke', 92, 3e7, ['b9', 20]],
  ];
  const SACK_CAP = [20, 30, 45, 65, 90, 125, 170, 230, 300, 400];
  const SACK_P = [0, 80, 300, 900, 2500, 7000, 18000, 45000, 110000, 260000];
  const SACK_N = ['Stoffbeutel', 'Lederbeutel', 'Kleiner Rucksack', 'Rucksack', 'Großer Rucksack', 'Kiepe',
    'Große Kiepe', 'Zwergenkiepe', 'Meisterkiepe', 'Bodenlose Kiepe'];
  const LAMP_N = ['Kerzenstummel', 'Talglicht', 'Öllampe', 'Grubenlampe', 'Karbidlampe', 'Runenlaterne',
    'Kristalllicht', 'Sternenlicht', 'Drachenfeuer-Laterne', 'Urlicht'];
  const LAMP_P = [0, 150, 1500, 15000, 150000, 1.5e6];
  const TRANS = [null, ['Lore', 600, 15, 300], ['Esel', 300, 30, 2500], ['Zwei Esel', 180, 50, 12000],
    ['Grubenbahn', 90, 100, 60000], ['Dampflore', 45, 200, 3e5]];
  const HELPER_N = ['Borin', 'Hilda', 'Grimli', 'Thrain', 'Gunda', 'Brokk'];
  const HELPER_P = [1500, 15000, 120000, 8e5, 5e6, 3e7];
  const HELPER_L = [10, 25, 40, 55, 70, 85];
  const NIGHT_H = [0, 2, 4, 8, 12, 16, 20];
  const NIGHT_P = [0, 2000, 10000, 40000, 150000, 5e5, 1.5e6];

  let S = null;
  let rev = 1;
  let REC = null;
  const hooks = { levelUp() {}, find() {}, gain() {}, sold() {}, order() {} };

  /* ---------- Hilfen ---------- */
  const set = k => (S && S.settings[k] != null && S.settings[k] !== '' ? +S.settings[k] : DEFAULTS[k]);
  const bump = () => { rev++; };
  function todayStr(d = new Date()) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function rng(seed) {
    let a = 0; for (let i = 0; i < seed.length; i++) a = (Math.imul(31, a) + seed.charCodeAt(i)) | 0;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /* ---------- Stufen ---------- */
  function levelOf(xp) {
    const f = set('epBedarf');
    const x = xp / f;
    let lo = 1, hi = 99;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (XP_TABLE[mid] <= x) lo = mid; else hi = mid - 1; }
    if (lo < 99) {
      const cur = XP_TABLE[lo] * f, next = XP_TABLE[lo + 1] * f;
      return { lvl: lo, m: 0, cur, next, into: xp - cur, need: next - cur, pct: (xp - cur) / (next - cur) };
    }
    let extra = x - XP_TABLE[99], m = 0, need = MASTER_BASE;
    while (extra >= need && m < 100000) { extra -= need; m++; need = MASTER_BASE * Math.pow(MASTER_GROW, m); }
    return { lvl: 99, m, cur: 0, next: 0, into: extra * f, need: need * f, pct: extra / need };
  }
  const sk = id => levelOf(S.xp[id]);
  function reqMet(skill, lvl, m) {
    const L = sk(skill);
    if (L.lvl < lvl) return false;
    if (m && (L.lvl < 99 || L.m < m)) return false;
    return true;
  }
  function reqText(skill, lvl, m) {
    const s = SKILLS.find(x => x.id === skill).n;
    return m ? `${s} 99 + Meister ${m}` : `${s} ${lvl}`;
  }
  const bonus = id => { const L = sk(id); return 1 + 0.004 * L.lvl + 0.01 * L.m; };

  /* ---------- Gegenstände ---------- */
  function item(id) {
    const k = id[0], i = +id.slice(1);
    if (k === 'g' || k === 'f') { const f = FIND_BY[id]; return { id, name: f.n, v: f.v, kind: f.kind, c: f.c || '#d9c7a3' }; }
    const o = ore(i);
    if (k === 'o') return { id, name: o.n, v: o.v, kind: 'ore', skill: 'bergbau', xp: o.xp, c: o.c, i, lvl: o.lvl, m: o.m };
    if (k === 'b') {
      const inp = {}; inp['o' + i] = 2; if (o.fuel) inp['o' + COAL] = o.fuel;
      return { id, name: o.bar, v: o.v * 3 + o.fuel * 8, kind: 'bar', skill: 'schmelzen', xp: o.xp * 2, c: o.c, i, lvl: o.lvl, m: o.m, t: 5, inp };
    }
    const inp = {}; inp['b' + i] = 2;
    const bv = o.v * 3 + o.fuel * 8;
    return { id, name: o.ware, v: Math.round(bv * 3), kind: 'ware', skill: 'schmieden', xp: o.xp * 4, c: o.c, i, lvl: o.lvl, m: o.m, t: 7, inp };
  }
  const priceMult = () => bonus('handeln') * set('preisFaktor');
  const sellPrice = id => item(id).v * priceMult();
  const invCount = () => { let n = 0; for (const k in S.inv) n += S.inv[k]; return n; };
  function addItem(id, n) {
    if (!S.inv[id]) { S.inv[id] = 0; bump(); }
    S.inv[id] += n;
    if (!S.seen[id]) { S.seen[id] = 0; bump(); }
    S.seen[id] += n;
  }
  function remItem(id, n) { S.inv[id] -= n; if (S.inv[id] <= 0) { delete S.inv[id]; bump(); } }

  /* ---------- Werte der Verbesserungen ---------- */
  const cost = p => Math.round(p * set('kostenFaktor'));
  function pick(t) {
    if (t < PICKS.length) { const p = PICKS[t]; return { n: p[0], lvl: p[1], m: 0, p: cost(p[2]), smith: p[3], mult: Math.pow(1.12, t) }; }
    const k = t - PICKS.length + 1;
    return { n: 'Tiefenhacke +' + k, lvl: 99, m: 4 * k, p: cost(3e7 * Math.pow(4, k)), smith: ['b' + (9 + k), 20 + 2 * k], mult: Math.pow(1.12, t) };
  }
  function sack(t) {
    const cap = t < SACK_CAP.length ? SACK_CAP[t] : Math.round(400 * Math.pow(1.3, t - 9));
    const p = t < SACK_P.length ? SACK_P[t] : 260000 * Math.pow(2.6, t - 9);
    return { n: t < SACK_N.length ? SACK_N[t] : 'Bodenlose Kiepe +' + (t - 9), cap, p: cost(p) };
  }
  function lamp(t) {
    const p = t < LAMP_P.length ? LAMP_P[t] : 1.5e6 * Math.pow(8, t - 5);
    const o = ore(2 * t);
    return { n: t < LAMP_N.length ? LAMP_N[t] : 'Urlicht +' + (t - 9), p: cost(p), lvl: o.lvl, m: o.m, opens: [2 * t, 2 * t + 1] };
  }
  function trans(t) {
    if (t === 0) return null;
    if (t < TRANS.length) { const x = TRANS[t]; return { n: x[0], iv: x[1], amt: x[2], p: cost(x[3]) }; }
    const k = t - TRANS.length + 1;
    return { n: 'Dampflore Mk ' + (k + 1), iv: 45, amt: Math.round(200 * Math.pow(1.5, k)), p: cost(3e5 * Math.pow(5, k)) };
  }
  const ofen = t => ({ n: 'Schmelzofen Stufe ' + (t + 1), mult: Math.pow(1.15, t), p: cost(400 * Math.pow(3.5, t - 1)), lvl: Math.min(99, 10 * t) });
  const amboss = t => ({ n: 'Amboss Stufe ' + (t + 1), mult: Math.pow(1.15, t), p: cost(500 * Math.pow(3.5, t - 1)), lvl: Math.min(99, 10 * t) });
  const capacity = () => sack(S.up.rucksack).cap;
  const offlineCapH = () => set('offlineBasisH') + NIGHT_H[Math.min(S.up.offline, NIGHT_H.length - 1)];

  /* ---------- Tätigkeiten ---------- */
  function lampOk(i) { return S.up.lampe >= ore(i).lamp; }
  function actReq(act) {
    if (act.type === 'mine') {
      const o = ore(act.i);
      if (!reqMet('bergbau', o.lvl, o.m)) return 'Braucht ' + reqText('bergbau', o.lvl, o.m);
      if (!lampOk(act.i)) return 'Braucht bessere Lampe';
      return '';
    }
    const it = item((act.type === 'smelt' ? 'b' : 'w') + act.i);
    if (!lampOk(act.i)) return 'Braucht bessere Lampe';
    if (!reqMet(it.skill, it.lvl, it.m)) return 'Braucht ' + reqText(it.skill, it.lvl, it.m);
    return '';
  }
  function duration(act) {
    const tempo = set('tempo');
    if (act.type === 'mine') return ore(act.i).t / (pick(S.up.hacke).mult * bonus('bergbau') * tempo);
    if (act.type === 'smelt') return 5 / (ofen(S.up.ofen).mult * bonus('schmelzen') * tempo);
    return 7 / (amboss(S.up.amboss).mult * bonus('schmieden') * tempo);
  }
  function bestOre() {
    let b = 0;
    for (let i = 0; i < 500; i++) { if (actReq({ type: 'mine', i })) break; b = i; }
    return b;
  }
  const doubleChance = () => { const L = sk('bergbau'); return Math.min(0.5, 0.003 * L.lvl + 0.005 * L.m); };
  const findChance = () => { const L = sk('schuerfen'); return (0.008 + 0.0002 * L.lvl + 0.0005 * L.m) * set('fundFaktor'); };

  function addXp(skill, amt) {
    amt *= set('epFaktor');
    const before = sk(skill);
    S.xp[skill] += amt;
    if (REC) REC.xp[skill] = (REC.xp[skill] || 0) + amt;
    const after = sk(skill);
    if (after.lvl !== before.lvl || after.m !== before.m) {
      bump();
      if (REC) { const r = REC.lv[skill] || (REC.lv[skill] = { from: before }); r.to = after; }
      else hooks.levelUp(skill, after, before);
    }
  }

  function rollFind(force) {
    if (!force && Math.random() >= findChance()) return null;
    const L = sk('schuerfen');
    const pool = FINDS.filter(f => L.lvl >= f.lvl && (!f.m || (L.lvl >= 99 && L.m >= f.m)));
    let tot = 0; const w = pool.map(f => { const x = 1 / Math.sqrt(f.v); tot += x; return x; });
    let r = Math.random() * tot, f = pool[0];
    for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) { f = pool[i]; break; } }
    if (!S.truhe[f.id]) { S.truhe[f.id] = 0; bump(); }
    S.truhe[f.id]++;
    if (!S.seen[f.id]) { S.seen[f.id] = 0; bump(); }
    S.seen[f.id]++;
    S.stats.finds++;
    addXp('schuerfen', f.v * 0.6);
    if (REC) REC.finds[f.id] = (REC.finds[f.id] || 0) + 1; else hooks.find(f);
    return f;
  }

  function complete(sl, idx) {
    const a = sl.act;
    const xpm = idx === 0 ? 1 : set('gehilfenEP');
    if (a.type === 'mine') {
      const space = capacity() - invCount();
      if (space <= 0) return 'Rucksack voll';
      const o = ore(a.i);
      let n = 1 + (Math.random() < doubleChance() ? 1 : 0);
      n = Math.min(n, space);
      addItem('o' + a.i, n);
      S.stats.mined += n;
      if (REC) REC.items['o' + a.i] = (REC.items['o' + a.i] || 0) + n; else hooks.gain(idx, 'o' + a.i, n);
      addXp('bergbau', o.xp * xpm);
      addXp('schuerfen', o.xp * 0.4 * xpm);
      rollFind();
      return '';
    }
    const id = (a.type === 'smelt' ? 'b' : 'w') + a.i;
    const it = item(id);
    for (const k in it.inp) if ((S.inv[k] || 0) < it.inp[k]) return 'Braucht ' + it.inp[k] + '× ' + item(k).name;
    for (const k in it.inp) remItem(k, it.inp[k]);
    addItem(id, 1);
    if (REC) REC.items[id] = (REC.items[id] || 0) + 1; else hooks.gain(idx, id, 1);
    addXp(it.skill, it.xp * xpm);
    return '';
  }

  function tickSlot(sl, idx, dt) {
    if (!sl.act) { sl.block = 'Keine Aufgabe'; return; }
    const r = actReq(sl.act);
    if (r) { sl.block = r; return; }
    const d = duration(sl.act);
    sl.prog += dt;
    let g = 0;
    while (sl.prog >= d && g++ < 2000) {
      const res = complete(sl, idx);
      if (res) { sl.block = res; sl.prog = d; return; }
      sl.prog -= d;
    }
    sl.block = '';
  }

  function sell(id, n, auto) {
    n = Math.min(n, S.inv[id] || 0);
    if (n <= 0) return 0;
    const g = sellPrice(id) * n;
    remItem(id, n);
    S.gold += g; S.stats.gold += g; S.stats.sold += n;
    addXp('handeln', g * 0.25);
    if (REC) REC.gold += g; else if (!auto) hooks.sold(g);
    return g;
  }
  function sellFind(id, n) {
    n = Math.min(n, S.truhe[id] || 0);
    if (n <= 0) return 0;
    const g = FIND_BY[id].v * priceMult() * n;
    S.truhe[id] -= n; if (S.truhe[id] <= 0) { delete S.truhe[id]; bump(); }
    S.gold += g; S.stats.gold += g;
    addXp('handeln', g * 0.25);
    hooks.sold(g);
    return g;
  }
  function sellAll() {
    let g = 0;
    for (const id of Object.keys(S.inv)) if (!S.keep[id]) g += sell(id, S.inv[id], true);
    if (g > 0) hooks.sold(g);
    return g;
  }
  function autoSell(amt) {
    const ids = Object.keys(S.inv).filter(id => !S.keep[id]).sort((a, b) => item(a).v - item(b).v);
    let left = amt, g = 0;
    for (const id of ids) { if (left <= 0) break; const n = Math.min(left, S.inv[id]); g += sell(id, n, true); left -= n; }
    return g;
  }

  function vorarbeiter() {
    if (!S.up.vorarbeiter || !S.autoBest) return;
    const b = bestOre();
    S.slots.forEach(sl => {
      if (sl.act && sl.act.type === 'mine' && sl.follow && sl.act.i < b) { sl.act.i = b; sl.prog = 0; bump(); }
    });
  }

  function tick(dt) {
    S.stats.played += dt;
    vorarbeiter();
    S.slots.forEach((sl, i) => tickSlot(sl, i, dt));
    const tr = trans(S.up.transport);
    if (tr) {
      S.tT += dt * set('tempo');
      while (S.tT >= tr.iv) { S.tT -= tr.iv; autoSell(tr.amt); }
    }
  }

  function allStuck() { return S.slots.every(sl => sl.block); }

  function simulate(sec) {
    REC = { xp: {}, lv: {}, items: {}, finds: {}, gold: 0, sec, stuckAt: null, gold0: S.gold };
    let t = 0;
    while (t < sec) {
      const d = Math.min(1, sec - t);
      tick(d); t += d;
      if (allStuck()) {
        if (REC.stuckAt == null) REC.stuckAt = t;
        if (!S.up.transport) break;
      } else REC.stuckAt = null;
    }
    const r = REC; REC = null; bump();
    return r;
  }

  /* ---------- Aufträge ---------- */
  function genOrders(date) {
    const r = rng(date + 'zwergenkoenig');
    const b = bestOre();
    const ores = [], bars = [], wares = [];
    for (let i = 0; i <= b; i++) {
      ores.push('o' + i);
      const o = ore(i);
      if (!o.noBar) {
        if (!actReq({ type: 'smelt', i })) bars.push('b' + i);
        if (!actReq({ type: 'smith', i })) wares.push('w' + i);
      }
    }
    const top = (arr) => arr.slice(-3);
    const cats = [top(ores)];
    if (bars.length) cats.push(top(bars));
    if (wares.length) cats.push(top(wares));
    while (cats.length < 3) cats.push(top(ores));
    const used = {}, list = [];
    cats.forEach((c, k) => {
      let id = c[Math.floor(r() * c.length)];
      if (used[id]) id = c.find(x => !used[x]) || id;
      used[id] = 1;
      const it = item(id);
      const base = 15 + Math.floor(r() * 25);
      const lim = Math.max(3, Math.floor(capacity() * 0.75));
      const n0 = it.kind === 'ore' ? base : it.kind === 'bar' ? Math.max(4, Math.round(base / 2.5)) : Math.max(3, Math.round(base / 5));
      const n = Math.min(n0, lim);
      list.push({ id, n, gold: Math.round(it.v * n * 2.5 * set('preisFaktor')), xp: Math.round(it.xp * n * 0.8), skill: it.skill, done: false, k });
    });
    return { date, list, bonus: false };
  }
  function checkOrders() {
    const t = todayStr();
    if (!S.orders || S.orders.date !== t) { S.orders = genOrders(t); bump(); }
  }
  function deliver(k) {
    const o = S.orders.list[k];
    if (!o || o.done || (S.inv[o.id] || 0) < o.n) return false;
    remItem(o.id, o.n);
    S.gold += o.gold; S.stats.gold += o.gold;
    addXp(o.skill, o.xp);
    o.done = true; bump();
    let extra = null;
    if (S.orders.list.every(x => x.done) && !S.orders.bonus) {
      S.orders.bonus = true;
      const g = Math.round(S.orders.list.reduce((a, x) => a + x.gold, 0) * 0.5);
      S.gold += g; S.stats.gold += g;
      const f = rollFind(true);
      extra = { gold: g, find: f };
    }
    hooks.order(o, extra);
    return true;
  }

  /* ---------- Kaufen ---------- */
  function shopList() {
    const u = S.up, out = [];
    const p = pick(u.hacke + 1);
    out.push({ key: 'hacke', title: 'Spitzhacke', cur: pick(u.hacke).n + ' (Tempo ×' + pick(u.hacke).mult.toFixed(2).replace('.', ',') + ')',
      next: p.n, eff: 'Tempo ×' + p.mult.toFixed(2).replace('.', ','), price: p.p, req: reqMet('bergbau', p.lvl, p.m) ? '' : reqText('bergbau', p.lvl, p.m),
      smith: p.smith ? { id: p.smith[0], n: p.smith[1], req: reqMet('schmieden', p.lvl, p.m) ? '' : reqText('schmieden', p.lvl, p.m) } : null });
    const s = sack(u.rucksack + 1);
    out.push({ key: 'rucksack', title: 'Rucksack', cur: sack(u.rucksack).n + ' (' + sack(u.rucksack).cap + ' Plätze)', next: s.n, eff: s.cap + ' Plätze', price: s.p, req: '' });
    const l = lamp(u.lampe + 1);
    out.push({ key: 'lampe', title: 'Lampe', cur: lamp(u.lampe).n, next: l.n, eff: 'Öffnet ' + layerName(l.opens[0]) + ' & ' + layerName(l.opens[1]) + ' (' + ore(l.opens[0]).n + ', ' + ore(l.opens[1]).n + ')',
      price: l.p, req: reqMet('bergbau', l.lvl, l.m) ? '' : reqText('bergbau', l.lvl, l.m) });
    const tc = trans(u.transport), tn = trans(u.transport + 1);
    out.push({ key: 'transport', title: 'Transport zum Händler', cur: tc ? tc.n + ' (' + tc.amt + ' Stück alle ' + fmtTime(tc.iv) + ')' : 'keiner – du verkaufst selbst',
      next: tn.n, eff: 'verkauft ' + tn.amt + ' Stück alle ' + fmtTime(tn.iv), price: tn.p, req: '' });
    if (u.gehilfen < HELPER_N.length) {
      out.push({ key: 'gehilfen', title: 'Zwergengehilfe', cur: u.gehilfen + ' von ' + HELPER_N.length, next: HELPER_N[u.gehilfen],
        eff: 'eigener Arbeitsplatz (' + Math.round(set('gehilfenEP') * 100) + ' % EP)', price: cost(HELPER_P[u.gehilfen]),
        req: reqMet('bergbau', HELPER_L[u.gehilfen]) ? '' : reqText('bergbau', HELPER_L[u.gehilfen]) });
    }
    if (!u.vorarbeiter) out.push({ key: 'vorarbeiter', title: 'Vorarbeiter', cur: 'keiner', next: 'Vorarbeiter Durin', eff: 'wechselt automatisch zum besten Erz',
      price: cost(6000), req: reqMet('bergbau', 20) ? '' : reqText('bergbau', 20) });
    if (u.offline < NIGHT_H.length - 1) out.push({ key: 'offline', title: 'Nachtschicht', cur: 'Offline-Grenze ' + offlineCapH() + ' Std', next: 'Stufe ' + (u.offline + 1),
      eff: 'Offline-Grenze ' + (set('offlineBasisH') + NIGHT_H[u.offline + 1]) + ' Std', price: cost(NIGHT_P[u.offline + 1]), req: '' });
    const of = ofen(u.ofen + 1);
    out.push({ key: 'ofen', title: 'Schmelzofen', cur: ofen(u.ofen).n, next: of.n, eff: 'Schmelzen ×' + of.mult.toFixed(2).replace('.', ','), price: of.p, req: reqMet('schmelzen', of.lvl) ? '' : reqText('schmelzen', of.lvl) });
    const am = amboss(u.amboss + 1);
    out.push({ key: 'amboss', title: 'Amboss', cur: amboss(u.amboss).n, next: am.n, eff: 'Schmieden ×' + am.mult.toFixed(2).replace('.', ','), price: am.p, req: reqMet('schmieden', am.lvl) ? '' : reqText('schmieden', am.lvl) });
    return out;
  }
  function buy(key, viaSmith) {
    const e = shopList().find(x => x.key === key);
    if (!e) return 'Nicht verfügbar';
    if (viaSmith) {
      if (!e.smith) return 'Kann nicht geschmiedet werden';
      if (e.smith.req) return 'Braucht ' + e.smith.req;
      if ((S.inv[e.smith.id] || 0) < e.smith.n) return 'Braucht ' + e.smith.n + '× ' + item(e.smith.id).name;
      remItem(e.smith.id, e.smith.n);
      addXp('schmieden', item(e.smith.id).xp * e.smith.n * 1.5);
    } else {
      if (e.req) return 'Braucht ' + e.req;
      if (S.gold < e.price) return 'Nicht genug Gold';
      S.gold -= e.price;
    }
    if (key === 'vorarbeiter') S.up.vorarbeiter = 1;
    else S.up[key]++;
    if (key === 'gehilfen') S.slots.push({ name: HELPER_N[S.up.gehilfen - 1], act: { type: 'mine', i: bestOre() }, prog: 0, block: '', follow: true });
    bump();
    return '';
  }
  function assign(idx, act) {
    const sl = S.slots[idx]; if (!sl) return;
    sl.act = act; sl.prog = 0; sl.block = '';
    sl.follow = act && act.type === 'mine' && act.i === bestOre();
    bump();
  }

  /* ---------- Speichern ---------- */
  function fresh() {
    return { v: 1, gold: 0, xp: { bergbau: 0, schuerfen: 0, schmelzen: 0, schmieden: 0, handeln: 0 }, inv: {}, keep: {}, truhe: {}, seen: {},
      up: { hacke: 0, rucksack: 0, lampe: 0, transport: 0, offline: 0, ofen: 0, amboss: 0, gehilfen: 0, vorarbeiter: 0 },
      slots: [{ name: 'Du', act: { type: 'mine', i: 0 }, prog: 0, block: '', follow: true }], tT: 0, orders: null, settings: {},
      last: Date.now(), stats: { start: Date.now(), mined: 0, gold: 0, finds: 0, sold: 0, played: 0 }, autoBest: true, intro: false };
  }
  function merge(base, x) {
    for (const k in base) {
      if (x[k] === undefined) x[k] = base[k];
      else if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && typeof x[k] === 'object') merge(base[k], x[k]);
    }
    return x;
  }
  function load() {
    try { const raw = localStorage.getItem(SAVE_KEY); if (raw) { S = merge(fresh(), JSON.parse(raw)); return true; } } catch (e) {}
    S = fresh(); return false;
  }
  function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }
  function exportCode() { return btoa(unescape(encodeURIComponent(JSON.stringify(S)))); }
  function importCode(code) {
    const txt = code.trim().startsWith('{') ? code : decodeURIComponent(escape(atob(code.trim())));
    const x = JSON.parse(txt);
    if (!x || !x.xp || !x.up) throw new Error('Kein gültiger Spielstand');
    S = merge(fresh(), x); S.last = Date.now(); save(); bump();
  }
  function reset() { S = fresh(); save(); bump(); }

  /* ---------- Hauptschleife ---------- */
  function update(now = Date.now()) {
    let dt = (now - S.last) / 1000;
    S.last = now;
    checkOrders();
    if (dt <= 0) return null;
    if (dt > 15) {
      const capS = offlineCapH() * 3600;
      const r = simulate(Math.min(dt, capS));
      r.elapsed = dt; r.capped = dt > capS;
      return r;
    }
    tick(dt);
    return null;
  }

  function fmtTime(s) {
    s = Math.round(s);
    if (s < 60) return s + ' s';
    if (s < 3600) return Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + (s % 60) + ' s' : '');
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    if (h < 48) return h + ' Std' + (m ? ' ' + m + ' min' : '');
    return Math.floor(h / 24) + ' Tage ' + (h % 24) + ' Std';
  }

  function init() { load(); S.last = S.last || Date.now(); checkOrders(); }

  return {
    VERSION, DEFAULTS, SKILLS, FINDS, FIND_BY, XP_TABLE, HELPER_N,
    init, update, save, load, reset, exportCode, importCode, tick, simulate,
    get S() { return S; }, get rev() { return rev; }, bump, hooks, set,
    levelOf, sk, ore, item, layerName, bestOre, actReq, duration, assign, invCount, capacity, sellPrice, priceMult,
    sell, sellAll, sellFind, shopList, buy, deliver, checkOrders, trans, pick, sack, lamp, offlineCapH,
    doubleChance, findChance, bonus, fmtTime, reqText, todayStr,
  };
})();

if (typeof module !== 'undefined') module.exports = { G, DEFAULTS };
