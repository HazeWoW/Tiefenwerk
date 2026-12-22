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
  gehilfenEP: 1,     // Gehilfen-EP-Faktor: wie schnell Gehilfen ihre eigenen Stufen steigern
  wegHaendler: 180,  // Gang zum Händler und zurück, 1. Sohle (Sekunden)
  wegKoenig: 240,    // Gang zum König und zurück
  wegHalle: 300,     // Gang zur Zwergenhalle (Bauplatz) und zurück
  wegLager: 120,     // Gang zum Lagerhaus und zurück
  wegProSohle: 30,
  schleifZeit: 80,       // Schleifen: Sekunden für den ersten Stein (Quarz)
  schleifAnstieg: 1.28,  // Schleifen: Faktor je höherem Stein
  schleifEPBedarf: 0.05, // Schleifen braucht nur diesen Anteil der EP (Rohsteine sind selten); Gehilfen bekommen beim Schleifen entsprechend mehr eigene EP
  holzTempo: 1,        // Holzfäller: Tempo-Faktor
  fischTempo: 1,       // Fischer: Tempo-Faktor
  gebBonus: 0.05,      // Holzhütte/Fischerei: Tempo je Gebäudestufe
  provBonus: 0.10,     // Proviant: Bonus (Tempo oder Gehilfen-EP)
  provUmschaltH: 24,   // Proviant: so viele Stunden zwischen zwei Umschaltungen
  fasJe: 0.10,        // Fassung: Bonus auf den Grundwert je passendem Sockel
  fasKomplett: 0.10,  // Fassung: zusätzlicher Bonus, wenn alle Sockel passen
  amGleich: 1,         // Auftragsmeister: so viele Tagesaufträge/Großauftrag-Posten gleichzeitig in Arbeit
  transMin: 2,         // Transport: jede Fahrt dauert mindestens so viele Sekunden (dafür mehr Stück pro Fahrt)
  prestigeStufe: 90,   // Ahnenerbe: ab dieser Bergbau-Stufe möglich (1 Siegel)
  prestigeSchritt: 10, // (alt, nicht mehr benutzt)
  prestigeEP: 1,       // Ahnenerbe: jedes weitere Siegel kostet so viele EP wie der Weg bis zur Prestige-Stufe × diesem Faktor
  umschulVerlust: 0.25, // Umschulung: dieser Anteil der Siegel geht verloren
  wochenStunden: 15, // Großauftrag: so viele Stunden Produktion (nach gemessener Leistung)
  tagMinMin: 20, tagMinMax: 30, // Tagesauftrag: Minuten Produktion
  tagEPMin: 5, tagEPMax: 10,    // Tagesauftrag: EP-Faktor (zufällig dazwischen)   // zusätzliche Sekunden pro tieferer Sohle (Lagerhaus: zwei Drittel davon)
  meisterEP: 1,      // Faktor für Meisterschafts-EP
  nachfuell: 0.75,   // Lagerverwalter produziert erst wieder, wenn ein Vorrat unter diesen Anteil des Ziels fällt
};
/* ========== ENDE HIER ANPASSEN ========== */

const G = (() => {
  const VERSION = '1.8.6';
  const SAVE_KEY = 'tiefenwerk_save_v1';

  const SKILLS = [
    { id: 'bergbau',   n: 'Bergbau',   icon: '⛏️' },
    { id: 'schuerfen', n: 'Schürfen',  icon: '💎' },
    { id: 'schmelzen', n: 'Schmelzen', icon: '🔥' },
    { id: 'schmieden', n: 'Schmieden', icon: '⚒️' },
    { id: 'handeln',   n: 'Handeln',   icon: '💰' },
    { id: 'schleifen', n: 'Schleifen', icon: '💍' },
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
  // Dauer steigt mit der Stufe: Basis × Faktor^Stufe, ab den Tiefenerzen +8 % pro Kreis
  function tierTime(base, f, i) {
    if (i < 10) return base * Math.pow(f, i);
    return base * Math.pow(f, 9) * Math.pow(1.08, i - 9);
  }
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
    o.t = tierTime(6, 1.15, i);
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
  const FIND_SZ = { g0: 1, g1: 1, g2: 1, g3: 1, g4: 2, g5: 2, g6: 2, g7: 3, g8: 4, g9: 6, f0: 2, f1: 2, f2: 3, f3: 3, f4: 5, f5: 8 };
  FINDS.forEach(f => f.sz = FIND_SZ[f.id] || 1);
  const FIND_BY = {}; FINDS.forEach(f => FIND_BY[f.id] = f);
  // Geschliffene Steine (aus Rohsteinen g0–g9)
  const CUTS = FINDS.filter(f => f.kind === 'gem').map(f => {
    const i = +f.id.slice(1);
    const neutr = f.n === 'Drachenauge' || f.n === 'Herz des Berges';
    return { id: 'c' + i, n: (neutr ? 'Geschliffenes ' : 'Geschliffener ') + f.n, v: f.v * 2, kind: 'cut', c: f.c, lvl: f.lvl, m: f.m || 0, raw: f.id, sz: Math.max(1, f.sz - 1) };
  });
  CUTS.forEach(c => FIND_BY[c.id] = c);
  const TREASURE = FINDS.concat(CUTS);
  const cutTime = i => set('schleifZeit') * Math.pow(set('schleifAnstieg'), i);
  const cutXp = i => Math.round(10 * Math.pow(1.35, i));
  const P = t => ({ mine: 'o', smelt: 'b', smith: 'w', cut: 'c', fish: 'p' })[t];

  /* ---------- Ausrüstung ---------- */
  const EQ_SLOTS = [['helm', 'Helm', '⛑️', 8, { find: 0.03 }], ['ruestung', 'Rüstung', '🛡️', 15, { xp: 0.02 }], ['hose', 'Hose', '👖', 12, { cap: 0.03 }],
    ['stiefel', 'Stiefel', '🥾', 8, { way: 0.06 }], ['handschuhe', 'Handschuhe', '🧤', 6, { mine: 0.03 }], ['guertel', 'Gürtel', '🎗️', 6, { craft: 0.03 }]];
  const EQ_ADJ = ['Kupfer', 'Eisen', 'Silber', 'Gold', 'Mithril', 'Adamant', 'Runen', 'Sternen'];
  const EQ_ORE = t => t < 8 ? [0, 2, 4, 5, 6, 7, 8, 9][t] : 10 + (t - 8);
  const baseSockets = t => t < 0 ? 0 : t < 3 ? 1 : t < 6 ? 2 : 3;   // Sockel mit Wunschstein (Fassung)
  const eqSockets = t => baseSockets(t) + (t >= 0 && advLv('runenschmiede') ? 1 : 0);
  // Steinbünde: bestimmte Steine irgendwo in der Ausrüstung geben einen Zusatzbonus
  /* ---------- Holz & Fisch (je 1 eigener Gehilfe in der Zwergenhalle) ---------- */
  const WOOD = [
    { n: 'Fichte', lvl: 1, t: 12, v: 6, xp: 10, c: '#c9a46a' }, { n: 'Eiche', lvl: 10, t: 16, v: 14, xp: 18, c: '#a8793f' },
    { n: 'Esche', lvl: 25, t: 22, v: 30, xp: 32, c: '#d8c49a' }, { n: 'Eibe', lvl: 40, t: 30, v: 60, xp: 55, c: '#9b5a3a' },
    { n: 'Schwarzholz', lvl: 60, t: 40, v: 120, xp: 90, c: '#4a3a33' }, { n: 'Eisenholz', lvl: 80, t: 55, v: 240, xp: 150, c: '#7d8a8f' } ];
  const FISH = [
    { n: 'Höhlenbarsch', lvl: 1, t: 14, v: 8, xp: 10, c: '#9fb3c8' }, { n: 'Blindfisch', lvl: 10, t: 18, v: 18, xp: 18, c: '#e9e2d6' },
    { n: 'Glutforelle', lvl: 25, t: 24, v: 36, xp: 32, c: '#e07a3f' }, { n: 'Kristallaal', lvl: 40, t: 32, v: 70, xp: 55, c: '#8fe0e6' },
    { n: 'Schattenhecht', lvl: 60, t: 42, v: 140, xp: 90, c: '#5b4d7a' }, { n: 'Tiefenwels', lvl: 80, t: 58, v: 280, xp: 150, c: '#3f6b5a' } ];
  const RES = { holz: { key: 'holz', list: WOOD, pre: 'h', worker: 'Holzfäller', verb: 'fällt', tempo: 'holzTempo' }, fisch: { key: 'fischerei', list: FISH, pre: 'p', worker: 'Fischer', verb: 'fängt', tempo: 'fischTempo' } };
  const isRes = id => id && (id[0] === 'h' || id[0] === 'p');
  const resOf = id => id[0] === 'h' ? RES.holz : RES.fisch;
  // Holz für späte Werkzeuge/Ausrüstung/Lampen/Hallenstufen: Stufe (Bergbau/Schmieden …) → Holzsorte und Menge
  function woodFor(lvl, mul) { if (lvl < 55) return null; const wi = Math.min(5, 1 + Math.floor((lvl - 55) / 10)); return ['h' + wi, Math.round((10 + (lvl - 55) / 2) * (mul || 1))]; }
  const BUNDS = [
    { key: 'schuerfer', n: '⛏️ Schürferbund', g: ['c1', 'c4', 'c6'], fx: { find: 0.05, dbl: 0.05 } },
    { key: 'esse', n: '🔥 Essenbund', g: ['c0', 'c3', 'c5'], fx: { smelt: 0.06, craft: 0.06 } },
    { key: 'haendler', n: '💰 Händlerbund', g: ['c2', 'c5', 'c7'], fx: { price: 0.08 } },
    { key: 'gelehrt', n: '📚 Gelehrtenbund', g: ['c0', 'c5', 'c8'], fx: { xp: 0.08, mast: 0.05 } },
    { key: 'vielfalt', n: '🌈 Vielfalt', kinds: 6, mult: 0.05, d: '6 verschiedene Steinsorten: +5 % auf alle Ausrüstungswerte' },
    { key: 'herz', n: '👑 Herz der Tiefe', g: ['c9'], kinds: 8, mult: 0.10, d: 'Herz des Berges + 7 weitere Sorten: +10 % auf alle Ausrüstungswerte' },
  ];
  const GEM_FX = { c0: { xp: 0.02 }, c1: { find: 0.05 }, c2: { price: 0.03 }, c3: { smelt: 0.04 }, c4: { mine: 0.04 }, c5: { mast: 0.06 }, c6: { dbl: 0.03 },
    c7: { xp: 0.03, mine: 0.03, craft: 0.03, price: 0.03 }, c8: { xp: 0.06, mine: 0.06, craft: 0.06 },
    c9: { xp: 0.1, mine: 0.1, craft: 0.1, price: 0.1, find: 0.1, mast: 0.1, dbl: 0.05 } };

  /* ---------- Legierungen & Bauteile (alte Materialien bleiben wichtig) ---------- */
  const BAR_ALLOY = { 2: ['o0', 1], 4: ['b1', 1], 5: ['b0', 1], 6: ['b2', 1], 7: ['b4', 1], 8: ['b5', 1], 9: ['b6', 1] };
  const WARE_PART = { 2: ['w0', 2], 4: ['w1', 1], 5: ['w0', 3], 6: ['w4', 1], 7: ['w2', 2], 8: ['w5', 1], 9: ['w6', 1] };

  /* ---------- Gesamtbonus je Stufe (Anzeige) ---------- */
  const pc = v => (Math.round(v * 10) / 10).toString().replace('.', ',') + ' %';
  const TOT = {
    schleifstein: l => '+' + pc(l) + ' Tempo', hufeisen: l => '+' + pc(0.5 * l) + ' doppelte Ausbeute', lupe: l => '+' + pc(3 * l) + ' Fundchance',
    schatzkarte: l => 'seltene Funde ×' + Math.pow(33, 0.5 - Math.max(0.2, 0.5 - 0.02 * l)).toFixed(2).replace('.', ','),
    taschen: l => '+' + 2 * l + ' Plätze', grubenkarte: l => '+' + pc(l) + ' alle EP', ahnenrune: l => '+' + fmtH(0.25 * l) + ' Offline',
    blasebalg: l => '+' + pc(2 * l) + ' Schmelztempo', schaufel: l => pc(Math.min(90, 4 * l)) + ' keine Kohle', zange: l => '+' + pc(2 * l) + ' Schmiedetempo',
    meissel: l => '+' + pc(l) + ' Fundchance', helmlampe: l => '+' + pc(l) + ' Tempo ab 4. Sohle', guertel: l => '+' + 3 * l + ' Volumen', flasche: l => '+' + pc(2 * l) + ' Offline-Tempo',
    feuerzange: l => '+' + pc(2 * l) + ' Gehilfen-Schmelzen', werkbank: l => pc(l) + ' doppelte Ware', feilschen: l => '−' + pc(Math.min(50, l)) + ' Preise', marktschreier: l => '+' + pc(2 * l) + ' Fundpreise',
    schleifrad: l => '+' + pc(3 * l) + ' Schleiftempo', lastgestell: l => '+' + pc(5 * l) + ' Rucksackplätze', glueck: l => 'Auftragsfunde ' + pc(10 * l) + ' wertvoller gewichtet',
    ofen2: l => '+' + pc(10 * l) + ' Schmelztempo', quartier: l => '+' + pc(0.2 * l) + ' Tempo je Gehilfen-Stufe',
    schmiere: l => '+' + pc(3 * l) + ' Transport', waage: l => '+' + pc(l) + ' Preise', zunft: l => '+' + pc(5 * l) + ' Auftragsbelohnung', bier: l => '+' + pc(2 * l) + ' Gehilfen-Tempo',
  };
  // teure (mehrstufig) und heftige (einmalig) Käufe
  const BIG = [
    { key: 'schleifrad', sec: 'werkzeug', n: 'Schleifrad', d: 'Schleifen +3 % Tempo pro Stufe', g: 40000, gm: 2.2, rq: ['schleifen', 20], mats: [['w2', 15], ['b4', 10]] },
    { key: 'bohrer', sec: 'werkzeug', n: 'Mithril-Bohrer', d: 'Spitzhacke-Tempo ×1,5 (dauerhaft)', g: 1e6, max: 1, rq: ['bergbau', 90], mats: [['b6', 500], ['b7', 300]] },
    { key: 'lastgestell', sec: 'ausruestung', n: 'Lastgestell', d: 'Rucksack +5 % Plätze pro Stufe', g: 60000, gm: 2.5, rq: ['bergbau', 40], mats: [['w2', 20], ['b4', 20]] },
    { key: 'glueck', sec: 'ausruestung', n: 'Glücksbringer', d: 'Funde aus Aufträgen und Bonustruhen sind öfter wertvolle Stücke', g: 80000, gm: 2.5, rq: ['schuerfen', 40], mats: [['w4', 10], ['b5', 10]] },
    { key: 'ahnenhelm', sec: 'ausruestung', n: 'Ahnenhelm-Relikt', d: 'Alle EP +15 % (dauerhaft). Kostet zusätzlich 1× Geschliffenes Herz des Berges aus der Truhe.', g: 750000, max: 1, total: 550, truhe: [['c9', 1]], mats: [['w8', 50], ['b8', 100]] },
    { key: 'ofen2', sec: 'werkstatt', n: 'Zweiter Schmelzofen', d: 'Schmelzen +10 % Tempo pro Stufe', g: 60000, gm: 2.5, rq: ['schmelzen', 40], mats: [['b4', 30], ['w2', 20]] },
    { key: 'tiegel', sec: 'werkstatt', n: 'Legierungstiegel', d: 'Waren brauchen 1 Bauteil weniger, wenn mehr als 1 nötig ist (z. B. Kupfernieten)', g: 150000, max: 1, rq: ['schmieden', 50], mats: [['w5', 10], ['b5', 40]] },
    { key: 'esse', sec: 'werkstatt', n: 'Zwergenesse', d: 'Schmelzen und Schmieden ×1,5 (dauerhaft)', g: 1e6, max: 1, rq: ['schmieden', 85], mats: [['w7', 100], ['w8', 50], ['b8', 100]] },
    { key: 'transport2', sec: 'handel', n: 'Zweiter Transport', d: 'Ein zweites Gespann pendelt mit – doppelt so viel Transport', g: 200000, max: 1, needTrans: true, rq: ['handeln', 40], mats: [['w2', 40], ['b4', 30]] },
    { key: 'quartier', sec: 'handel', n: 'Gehilfenquartier', d: 'Gehilfen +0,2 % Tempo pro eigener Stufe in der Tätigkeit, je Quartier-Stufe', g: 70000, gm: 2.5, needHelper: true, mats: [['w1', 30], ['b2', 40]] },
    { key: 'kontor', sec: 'handel', n: 'Handelskontor', d: 'Verkaufspreise +25 % und Auftragsmeister 1,5× so schnell (dauerhaft). Kostet zusätzlich 50 Zunftsiegel.', g: 1e6, max: 1, hall: ['zunft', 3], siegel: 50, mats: [['w5', 50], ['w6', 30]] },
  ];
  const totalLvl = () => SKILLS.reduce((a, x) => { const L = sk(x.id); return a + L.lvl + L.m; }, 0);
  const TOT_ADV = {
    steinkunde: l => '−' + pc(Math.min(70, 10 * l)) + ' Volumen Rohsteine', vorarbeiterbuch: l => '+' + l + ' Schichtplan-Plätze', schmelzkunst: l => pc(Math.min(45, 3 * l)) + ' doppelte Barren',
    schleifmeisterei: l => '+' + pc(10 * l) + ' Schleiftempo · ' + pc(Math.min(30, 2 * l)) + ' Bonus-Stein', runenschmiede: l => l ? '+1 Sockel' : '–',
    handelswege: l => '+' + pc(10 * l) + ' Wegtempo', metallurgie: l => '+' + pc(10 * l) + ' keine Kohle', edelsteinkunde: l => '+' + pc(10 * l) + ' Fundchance',
    ausbilder: l => '+' + pc(10 * l) + ' Gehilfen-EP', tiefenkunde: l => '+' + pc(l) + ' Tempo pro Sohle', lagerkunde: l => '+' + pc(20 * l) + ' Lagerplatz',
  };
  /* ---------- Kleine Verbesserungen (je 10 Stufen) ---------- */
  const SMALL = [
    { key: 'schleifstein', sec: 'werkzeug', n: 'Schleifstein', d: 'Spitzhacke +1 % Tempo', g: 100, mat: 'o1', mn: 10 },
    { key: 'handschuhe', sec: 'werkzeug', n: 'Arbeitshandschuhe', d: 'Bergbau +1 % EP', g: 150, mat: 'w0', mn: 3 },
    { key: 'hufeisen', sec: 'werkzeug', n: 'Hufeisen', d: 'Doppelte Ausbeute +0,5 %', g: 400, mat: 'b2', mn: 3 },
    { key: 'lupe', sec: 'werkzeug', n: 'Lupe', d: 'Fundchance +3 %', g: 200, mat: 'o0', mn: 15 },
    { key: 'schatzkarte', sec: 'werkzeug', n: 'Schatzkarte', d: 'Seltene Funde etwas häufiger', g: 500, mat: 'b1', mn: 4 },
    { key: 'taschen', sec: 'ausruestung', n: 'Seitentaschen', d: 'Rucksack +2 Plätze', g: 120, mat: 'o0', mn: 20 },
    { key: 'grubenkarte', sec: 'ausruestung', n: 'Grubenkarte', d: 'Alle EP +1 %', g: 1000, mat: 'w1', mn: 2 },
    { key: 'ahnenrune', sec: 'ausruestung', n: 'Ahnenrune', d: 'Offline-Grenze +15 min', g: 800, mat: 'b4', mn: 2 },
    { key: 'blasebalg', sec: 'werkstatt', n: 'Blasebalg', d: 'Schmelzen +2 % Tempo', g: 250, mat: 'o2', mn: 10 },
    { key: 'schaufel', sec: 'werkstatt', n: 'Kohlenschaufel', d: '4 % Chance, beim Schmelzen keine Kohle zu verbrauchen', g: 1500, mat: 'o3', mn: 20 },
    { key: 'zange', sec: 'werkstatt', n: 'Zange', d: 'Schmieden +2 % Tempo', g: 250, mat: 'b2', mn: 3 },
    { key: 'schmiere', sec: 'handel', n: 'Lorenschmiere', d: 'Transport +3 % schneller', g: 300, mat: 'o3', mn: 8 },
    { key: 'waage', sec: 'handel', n: 'Händlerwaage', d: 'Verkaufspreise +1 %', g: 300, mat: 'b0', mn: 5 },
    { key: 'zunft', sec: 'handel', n: 'Zunftabzeichen', d: 'Auftragsbelohnungen +5 %', g: 600, mat: 'w0', mn: 4 },
    { key: 'bier', sec: 'handel', n: 'Zwergenbier', d: 'Gehilfen +2 % Tempo', g: 400, mat: 'o1', mn: 15 },
    { key: 'meissel', sec: 'werkzeug', n: 'Meißel', d: 'Fundchance +1 %', g: 300, mat: 'b1', mn: 4 },
    { key: 'helmlampe', sec: 'werkzeug', n: 'Grubenhelm-Lampe', d: 'Abbau ab der 4. Sohle +1 % Tempo', g: 800, mat: 'b2', mn: 4 },
    { key: 'guertel', sec: 'ausruestung', n: 'Gürteltasche', d: 'Schatztruhe +3 Volumen', g: 400, mat: 'w0', mn: 3 },
    { key: 'flasche', sec: 'ausruestung', n: 'Feldflasche', d: 'Offline +2 % Tempo', g: 600, mat: 'b0', mn: 5 },
    { key: 'feuerzange', sec: 'werkstatt', n: 'Feuerzange', d: 'Gehilfen schmelzen +2 % schneller', g: 400, mat: 'b1', mn: 4 },
    { key: 'werkbank', sec: 'werkstatt', n: 'Werkbank', d: 'Schmieden: +1 % Chance auf doppelte Ware', g: 700, mat: 'w0', mn: 3 },
    { key: 'feilschen', sec: 'handel', n: 'Feilschen', d: 'Preise beim Händler −1 % (bis −50 %)', g: 500, mat: 'o2', mn: 10 },
    { key: 'marktschreier', sec: 'handel', n: 'Marktschreier', d: 'Funde +2 % Verkaufspreis', g: 500, mat: 'b0', mn: 5 },
  ];
  const SMALL_MAX = Infinity;
  const SECTIONS = [['forschung', '📜 Forschung'], ['werkzeug', '⛏️ Werkzeug'], ['ausruestung', '🎒 Ausrüstung'], ['werkstatt', '🔥 Werkstatt'], ['handel', '🛒 Handel & Helfer']];
  /* ---------- Forschung ---------- */
  const RESEARCH = [
    { key: 'schichtplan', n: 'Schichtplan', d: 'Warteschlange für deine eigene Arbeit: eine Anzahl oder eine Zeit lang, dann automatisch zum nächsten Eintrag.', dur: 1800, g: 2000, mats: [['b0', 20]], lvl: 10 },
    { key: 'lagerverwalter', n: 'Lagerverwalter', d: 'Dein Vorarbeiter verteilt verwaltete Gehilfen selbst auf Abbau, Schmelzen und Schmieden, bis deine Lagerziele erreicht sind.', dur: 7200, g: 25000, mats: [['w0', 20], ['b2', 20]], lvl: 25, needUp: 'vorarbeiter', needTxt: 'Vorarbeiter' },
    { key: 'zwergenlehre', n: 'Zwergenlehre', d: 'Gehilfen → du: Du bekommst einen Anteil der EP deiner Gehilfen für deine passende Fähigkeit. Startet bei 5 %, beim Händler verbesserbar.', dur: 14400, g: 60000, mats: [['w2', 15], ['b2', 30]], lvl: 30, needHelper: true },
    { key: 'lehrmeister', n: 'Lehrmeister', d: 'Du → Gehilfen: Jeder Gehilfe bekommt einen Anteil deiner EP für die passende Tätigkeit. Startet bei 5 %, beim Händler verbesserbar.', dur: 14400, g: 60000, mats: [['w1', 20], ['b2', 30]], lvl: 30, needHelper: true },
    { key: 'endlosschicht', n: 'Endlosschicht', d: 'Der Schichtplan kann sich nach dem letzten Eintrag automatisch wiederholen (Schalter im Schichtplan).', dur: 43200, g: 250000, mats: [['w0', 100], ['w2', 80], ['w4', 40], ['w5', 25]], lvl: 50, needRes: 'schichtplan', needTxt: 'Forschung Schichtplan', nocap: true },
    { key: 'bestellbuch', n: 'Bestellbuch', d: 'Alles beim Händler und in der Ausrüstung bekommt einen 📦-Knopf: die nötigen Materialien kommen auf die Lagerliste (ein Platz pro Material).', dur: 7200, g: 40000, mats: [['w1', 20], ['b2', 30]], lvl: 30, needRes: 'lagerverwalter', needTxt: 'Forschung Lagerverwalter' },
    { key: 'zweitfach', n: 'Zweitfach', d: 'Jeder Gehilfe kann ein zweites Fach bekommen. Er bevorzugt das Fach, in dem er die höhere Stufe hat.', dur: 14400, g: 120000, mats: [['w2', 30], ['b4', 20]], lvl: 45, needHelper: true },
    { key: 'wartebuch', n: 'Wartebuch', d: 'Ist die Auftragsliste voll, kommen neue Aufträge auf eine Warteliste (3 Plätze) und rücken von selbst nach.', dur: 10800, g: 150000, mats: [['w2', 40], ['b4', 30], ['w1', 20]], lvl: 40, needRes: 'lagerverwalter', needTxt: 'Forschung Lagerverwalter' },
    { key: 'zwergenhalle', n: 'Zwergenhalle', d: 'Schaltet die Zwergenhalle frei: Lagerhaus, Taverne, Bibliothek und Zunfthaus.', dur: 7200, g: 50000, mats: [['w2', 30], ['b4', 20]], lvl: 35 },
    { key: 'auftragsmeister', n: 'Auftragsmeister', d: 'Logistik: Er gibt alle Auftragsziele aus der Lagerverwalter-Liste selbst beim König ab und setzt neue Aufträge auf Wunsch automatisch unten in die Liste.', dur: 21600, g: 150000, mats: [['w2', 20], ['b4', 20]], lvl: 40, needRes: 'lagerverwalter', needTxt: 'Forschung Lagerverwalter' },
  ];
  /* ---------- Bibliothek: fortgeschrittene Forschungen (Stufen ohne Obergrenze) ---------- */
  const ADV = [
    { key: 'handelswege', n: 'Handelswege', d: 'Alle Wege kürzer (+10 % Wegtempo pro Stufe)', g: 80000, mats: [['w2', 20], ['b4', 15]], dur: 14400 },
    { key: 'metallurgie', n: 'Metallurgie', d: '+10 % Chance pro Stufe, beim Schmelzen keine Kohle zu verbrauchen', g: 100000, mats: [['b4', 20], ['o3', 60]], dur: 14400 },
    { key: 'edelsteinkunde', n: 'Edelsteinkunde', d: 'Fundchance +10 % pro Stufe', g: 120000, mats: [['w4', 10], ['b5', 10]], dur: 18000 },
    { key: 'ausbilder', n: 'Ausbilder', d: 'Gehilfen-EP +10 % pro Stufe', g: 120000, mats: [['w2', 30], ['w1', 20]], dur: 18000 },
    { key: 'tiefenkunde', n: 'Tiefenkunde', d: 'Abbau-Tempo +1 % pro Sohle Tiefe und Stufe', g: 150000, mats: [['b5', 15], ['w4', 10]], dur: 21600 },
    { key: 'steinkunde', n: 'Steinkunde', d: 'Rohsteine brauchen 10 % weniger Platz in der Truhe pro Stufe (bis −70 %)', g: 15000, mats: [['b1', 30], ['o2', 60]], dur: 3600, free: true, rq: ['schuerfen', 20] },
    { key: 'vorarbeiterbuch', n: 'Vorarbeiterbuch', d: 'Schichtplan +1 Platz pro Stufe', g: 20000, mats: [['w0', 20], ['b2', 20]], dur: 3600, free: true, needRes: 'schichtplan' },
    { key: 'schmelzkunst', n: 'Schmelzkunst', d: '+3 % Chance pro Stufe auf einen zweiten Barren (bis 45 %)', g: 70000, mats: [['b4', 25], ['w2', 15]], dur: 10800, free: true, rq: ['schmelzen', 40] },
    { key: 'schleifmeisterei', n: 'Schleifmeisterei', d: 'Schleifen +10 % Tempo und +2 % Chance auf einen Bonus-Stein pro Stufe', g: 70000, mats: [['w4', 10], ['b5', 15]], dur: 10800, free: true, rq: ['schleifen', 30] },
    { key: 'runenschmiede', n: 'Runenschmiede', d: 'Alle Ausrüstungsteile bekommen einen zusätzlichen Sockel', g: 750000, mats: [['b0', 200], ['b2', 150], ['b4', 100], ['b5', 100], ['b6', 80], ['w5', 20]], dur: 172800, free: true, max: 1, rq: ['schmieden', 80] },
    { key: 'lagerkunde', n: 'Lagerkunde', d: 'Lagerhaus-Platz +20 % pro Stufe', g: 90000, mats: [['b2', 40], ['w2', 20]], dur: 14400 },
  ];
  /* ---------- Zwergenhalle: Gebäude ---------- */
  const HALL = [
    { key: 'lager', n: 'Lagerhaus', icon: '📦', lvl: 35, g: 30000, mats: [['b0', 40], ['b2', 30], ['w0', 20]], d: 'Viel Platz außerhalb des Rucksacks. Was dort liegt, wird nie verkauft.' },
    { key: 'taverne', n: 'Taverne', icon: '🍺', lvl: 35, g: 40000, mats: [['w1', 20], ['b0', 40], ['b2', 20]], d: 'Gäste bieten kurze Aufgaben (bis 1 Std) für EP an. Jede Stufe +1 Angebot.' },
    { key: 'bibliothek', n: 'Bibliothek', icon: '📚', lvl: 45, g: 80000, mats: [['w4', 10], ['b4', 30], ['w2', 20]], d: 'Fortgeschrittene Forschungen. Jede Stufe +1 Forschung gleichzeitig.' },
    { key: 'holz', n: 'Holzhütte', icon: '🪵', lvl: 40, g: 50000, mats: [['b2', 40], ['w1', 20]], d: 'Ein Holzfäller schlägt ununterbrochen Holz und wird dabei besser. Jede Stufe +5 % Tempo und mehr Vorrat.' },
    { key: 'fischerei', n: 'Fischerei', icon: '🎣', lvl: 45, g: 60000, mats: [['b4', 30], ['w2', 20]], d: 'Ein Fischer fängt ununterbrochen Fisch – Proviant für deine Gehilfen. Jede Stufe +5 % Tempo und mehr Vorrat.' },
    { key: 'zunft', n: 'Zunfthaus', icon: '🏛️', lvl: 40, g: 60000, mats: [['w2', 30], ['w5', 5], ['b5', 10]], d: 'Mehr Tagesaufträge (bis 5), Zunftsiegel und Änderungen am Großauftrag.' },
  ];
  const HELPER_MAT = [['w0', 5], ['w1', 5], ['w2', 5], ['w4', 3], ['w5', 3], ['w6', 3]];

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
  const HELPER_N = ['Borin', 'Hilda', 'Grimli', 'Thrain', 'Gunda', 'Brokk', 'Dori', 'Frida', 'Balin', 'Helga', 'Ulfar', 'Sigrun', 'Torin', 'Ragna'];
  const HELPER_P = [1500, 15000, 120000, 8e5, 5e6, 3e7];
  const HELPER_L = [10, 25, 40, 55, 70, 85];
  const helperName = n => HELPER_N[n] || 'Gehilfe ' + (n + 1);
  const helperPrice = n => n < HELPER_P.length ? HELPER_P[n] : 3e7 * Math.pow(6, n - 5);
  const helperReq = n => n < HELPER_L.length ? [HELPER_L[n], 0] : [99, (n - 5) * 3];
  const helperMat = n => n < HELPER_MAT.length ? HELPER_MAT[n] : ['w9', 3 + n];
  const NIGHT_H = [0, 2, 4, 8, 12, 16, 20];
  const nightH = t => t < NIGHT_H.length ? NIGHT_H[t] : 20 + (t - 6);
  const nightP = t => t < NIGHT_P.length ? NIGHT_P[t] : 1.5e6 * Math.pow(2, t - 6);
  const NIGHT_P = [0, 2000, 10000, 40000, 150000, 5e5, 1.5e6];

  let S = null;
  let rev = 1;
  let REC = null;
  const hooks = { levelUp() {}, find() {}, gain() {}, sold() {}, order() {}, prod() {}, autosold() {}, mastery() {}, research() {}, helperUp() {}, weekly() {}, lost() {}, queueDone() {}, bought() {}, built() {}, tavern() {}, resUp() {} };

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
  function levelOf(xp, skill) {
    const f = set('epBedarf') * (skill === 'schleifen' ? Math.max(0.001, set('schleifEPBedarf')) : 1);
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
  const sk = id => levelOf(S.xp[id], id);
  function reqMet(skill, lvl, m) {
    const L = sk(skill);
    if (L.lvl < lvl) return false;
    if (m && (L.lvl < 99 || L.m < m)) return false;
    return true;
  }
  function reqText(skill, lvl, m) {
    const s = SKILLS.find(x => x.id === skill).n;
    return `${s} ${lvl + (m || 0)}`;
  }
  const bonus = id => { const L = sk(id); return 1 + 0.004 * L.lvl + 0.01 * L.m; };

  /* ---------- Meisterschaft pro Gegenstand ---------- */
  const mlvl = id => { const L = levelOf((S.mast && S.mast[id]) || 0); return L.lvl + L.m; };
  const mSteps = L => Math.max(0, Math.floor((L - 100) / 25));
  function mBonus(id) {
    const L = mlvl(id);
    return {
      L,
      speed: 1 + 0.002 * L + (L >= 10 ? 0.05 : 0) + (L >= 75 ? 0.10 : 0) + 0.05 * mSteps(L),
      price: 1 + 0.001 * L + (L >= 25 ? 0.05 : 0) + (L >= 100 ? 0.10 : 0),
      dbl: 0.001 * L + (L >= 50 ? 0.05 : 0),
      save: Math.min(0.3, 0.001 * L + (L >= 50 ? 0.05 : 0)),
    };
  }
  function nextMilestone(L) {
    const list = [[10, 'Tempo +5 %'], [25, 'Preis +5 %'], [50, 'Doppelt/Ersparnis +5 %'], [75, 'Tempo +10 %'], [100, 'Preis +10 %']];
    for (const m of list) if (L < m[0]) return { lvl: m[0], d: m[1] };
    return { lvl: 100 + 25 * (mSteps(L) + 1), d: 'Tempo +5 %' };
  }
  function isMilestone(L) { return L === 10 || L === 25 || L === 50 || L === 75 || (L >= 100 && L % 25 === 0); }
  function addMast(id, amt) {
    amt *= set('meisterEP') * set('epFaktor') * (1 + eqStats().mast);
    const before = mlvl(id);
    S.mast[id] = (S.mast[id] || 0) + amt;
    const after = mlvl(id);
    if (after !== before) {
      bump();
      for (let L = before + 1; L <= after; L++) if (isMilestone(L)) {
        if (REC) REC.mast[id] = L; else hooks.mastery(id, L);
      }
    }
  }
  function initMast() {
    S.mast = {};
    for (const id in S.seen) if ('obw'.includes(id[0])) S.mast[id] = S.seen[id] * item(id).xp;
  }

  /* ---------- Gegenstände ---------- */
  const _item = {};
  function item(id) {
    if (_item[id]) return _item[id];
    const k = id[0], i = +id.slice(1);
    let r;
    if (k === 'h' || k === 'p') { const R = k === 'h' ? WOOD : FISH, x = R[i] || R[R.length - 1]; r = { id, name: x.n, v: x.v, kind: k === 'h' ? 'wood' : 'fish', c: x.c, i, lvl: x.lvl, m: 0, xp: x.xp, skill: null }; _item[id] = r; return r; }
    if (k === 'g' || k === 'f' || k === 'c') { const f = FIND_BY[id]; r = { id, name: f.n, v: f.v, kind: f.kind, c: f.c || '#d9c7a3', i: +id.slice(1), lvl: f.lvl, m: f.m || 0, skill: k === 'c' ? 'schleifen' : null }; }
    else {
      const o = ore(i);
      if (k === 'o') r = { id, name: o.n, v: o.v, kind: 'ore', skill: 'bergbau', xp: o.xp, c: o.c, i, lvl: o.lvl, m: o.m };
      else if (k === 'b') {
        const inp = {}; inp['o' + i] = 2; if (o.fuel) inp['o' + COAL] = o.fuel;
        const al = i >= ORE_BASE.length ? ['b' + (i - 3), 1] : BAR_ALLOY[i];
        if (al) inp[al[0]] = (inp[al[0]] || 0) + al[1];
        r = { id, name: o.bar, kind: 'bar', skill: 'schmelzen', xp: o.xp * 2, c: o.c, i, lvl: o.lvl, m: o.m, inp, t: o.t * 1.5 };
      } else {
        const inp = {}; inp['b' + i] = 2;
        const pt = i >= ORE_BASE.length ? ['w' + (i - 3), 1] : WARE_PART[i];
        if (pt) inp[pt[0]] = (inp[pt[0]] || 0) + pt[1];
        r = { id, name: o.ware, kind: 'ware', skill: 'schmieden', xp: o.xp * 4, c: o.c, i, lvl: o.lvl, m: o.m, inp, t: o.t * 2.25 };
      }
      if (r.inp) { let v = 0; for (const x in r.inp) v += item(x).v * r.inp[x]; r.v = Math.round(v * 1.5); }
    }
    _item[id] = r; return r;
  }
  const priceMult = () => bonus('handeln') * set('preisFaktor') * (1 + 0.01 * S.up.waage) * (1 + eqStats().price) * (S.up.kontor ? 1.25 : 1);
  const sellPrice = id => item(id).v * priceMult() * ('obw'.includes(id[0]) ? mBonus(id).price : 1);
  const invCount = () => { let n = 0; for (const k in S.inv) if (!isRes(k)) n += S.inv[k]; return n; };   // Holz & Fisch liegen in ihren Gebäuden
  function addItem(id, n) {
    if (!S.inv[id]) { S.inv[id] = 0; bump(); }
    S.inv[id] += n;
    if (!S.seen[id]) { S.seen[id] = 0; bump(); }
    S.seen[id] += n;
  }
  function remItem(id, n) { S.inv[id] -= n; if (S.inv[id] <= 0) { delete S.inv[id]; bump(); } }

  /* ---------- Werte der Verbesserungen ---------- */
  const cost = p => Math.round(p * set('kostenFaktor') * Math.max(0.5, 1 - 0.01 * ((S && S.up && S.up.feilschen) || 0)));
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
  const capacity = () => Math.floor((sack(S.up.rucksack).cap + 2 * S.up.taschen) * (1 + eqStats().cap) * (1 + 0.05 * (S.up.lastgestell || 0)));
  const offlineCapH = () => set('offlineBasisH') + nightH(S.up.offline) + 0.25 * S.up.ahnenrune;

  /* ---------- Tätigkeiten ---------- */
  function lampOk(i) { return S.up.lampe >= ore(i).lamp; }
  function actReq(act) {
    if (act.type === 'cut') {
      const f = FIND_BY['g' + act.i];
      return reqMet('schleifen', f.lvl, f.m) ? '' : 'Braucht ' + reqText('schleifen', f.lvl, f.m || 0);
    }
    if (act.type === 'mine') {
      const o = ore(act.i);
      if (!reqMet('bergbau', o.lvl, o.m)) return 'Braucht ' + reqText('bergbau', o.lvl, o.m);
      if (!lampOk(act.i)) return 'Braucht bessere Lampe';
      return '';
    }
    const it = item(P(act.type) + act.i);
    if (!lampOk(act.i)) return 'Braucht bessere Lampe';
    if (!reqMet(it.skill, it.lvl, it.m)) return 'Braucht ' + reqText(it.skill, it.lvl, it.m);
    return '';
  }
  function duration(act, idx) {
    const id = P(act.type) + act.i;
    const sl = idx ? S.slots[idx] : null;
    // Du: deine Fähigkeit + Meisterschaft + Ausrüstung. Gehilfe: nur seine eigene Stufe.
    const e = sl ? null : eqStats();
    const own = sl ? hBonus(sl, CAT[act.type]).speed : bonus(SKILL_OF[CAT[act.type]]) * mBonus(id).speed *
      (act.type === 'mine' ? 1 + e.mine : act.type === 'smelt' ? 1 + e.craft + e.smelt : act.type === 'smith' ? 1 + e.craft : 1);
    const quart = sl && S.up.quartier ? 1 + 0.002 * S.up.quartier * hLevel((sl.hx && sl.hx[CAT[act.type]]) || 0).L : 1;
    const tempo = set('tempo') * (sl ? 1 + 0.02 * S.up.bier : 1) * (sl && provOn('tempo') ? 1 + set('provBonus') : 1) * own * quart * (REC ? 1 + 0.02 * (S.up.flasche || 0) : 1);
    const esse = S.up.esse ? 1.5 : 1;
    if (act.type === 'cut') return cutTime(act.i) / (tempo * (1 + 0.03 * (S.up.schleifrad || 0)) * (1 + 0.1 * advLv('schleifmeisterei')));
    if (act.type === 'mine') return ore(act.i).t / (pick(S.up.hacke).mult * (1 + 0.08 * tal('ahnenhacke')) * (S.up.bohrer ? 1.5 : 1) * (1 + 0.01 * S.up.schleifstein) * (act.i >= 3 ? 1 + 0.01 * (S.up.helmlampe || 0) : 1) * (1 + 0.01 * advLv('tiefenkunde') * act.i) * tempo);
    if (act.type === 'smelt') return item('b' + act.i).t / (ofen(S.up.ofen).mult * (1 + 0.02 * S.up.blasebalg) * (1 + 0.1 * (S.up.ofen2 || 0)) * (sl ? 1 + 0.02 * (S.up.feuerzange || 0) : 1) * esse * tempo);
    return item('w' + act.i).t / (amboss(S.up.amboss).mult * (1 + 0.02 * S.up.zange) * esse * tempo);
  }

  /* ---------- Gehilfen-Stufen (getrennt von dir) ---------- */
  const CAT = { mine: 'abbau', smelt: 'schmelzen', smith: 'schmieden', cut: 'schleifen' };
  const SKILL_OF = { abbau: 'bergbau', schmelzen: 'schmelzen', schmieden: 'schmieden', schleifen: 'schleifen' };
  const H_BASE = 50, H_GROW = 1.09;
  function hLevel(xp) {
    xp = xp / set('epBedarf');
    const L = Math.max(1, Math.floor(Math.log(xp * (H_GROW - 1) / H_BASE + 1) / Math.log(H_GROW)) + 1);
    const cum = l => H_BASE * (Math.pow(H_GROW, l - 1) - 1) / (H_GROW - 1);
    const a = cum(L), b = cum(L + 1);
    return { L, into: (xp - a) * set('epBedarf'), need: (b - a) * set('epBedarf'), pct: (xp - a) / (b - a) };
  }
  const H_RANKS = [[100, 'Altmeister'], [50, 'Meister'], [25, 'Vorarbeiter'], [10, 'Geselle'], [1, 'Lehrling']];
  const hRank = L => H_RANKS.find(r => L >= r[0])[1];
  function hBonus(sl, cat) {
    const L = hLevel((sl.hx && sl.hx[cat]) || 0).L;
    return { L, speed: 1 + 0.01 * L + (L >= 10 ? 0.05 : 0) + (L >= 50 ? 0.10 : 0) + (L >= 100 ? 0.10 : 0), extra: L >= 25 ? 0.03 : 0 };
  }
  function helperXp(sl, idx, cat, amt) {
    if (!sl.hx) sl.hx = { abbau: 0, schmelzen: 0, schmieden: 0 };
    const before = hLevel(sl.hx[cat] || 0).L;
    sl.hx[cat] = (sl.hx[cat] || 0) + amt * set('gehilfenEP') * (provOn('ep') ? 1 + set('provBonus') : 1) * (1 + 0.1 * advLv('ausbilder')) * (cat === 'schleifen' ? 1 / Math.max(0.001, set('schleifEPBedarf')) : 1);
    const after = hLevel(sl.hx[cat]).L;
    if (after !== before) { bump(); if (!REC) hooks.helperUp(sl, cat, after, hRank(after) !== hRank(before) ? hRank(after) : ''); }
  }
  const shareIn = () => researched('zwergenlehre') ? Math.min(0.5, 0.05 + 0.02 * S.up.lehre_in) : 0;
  const shareOut = () => researched('lehrmeister') ? Math.min(0.5, 0.05 + 0.02 * S.up.lehre_out) : 0;
  // EP verteilen: Du bekommst nur deine eigenen (plus Zwergenlehre), Gehilfen nur ihre eigenen (plus Lehrmeister)
  function award(idx, sl, type, base, id, schuerf) {
    const ta = S.tav && S.tav.active;
    if (ta && ta.type === type && P(ta.type) + ta.i === id) ta.cnt++;
    const cat = CAT[type], skill = SKILL_OF[cat];
    if (idx === 0) {
      addXp(skill, base);
      if (schuerf) addXp('schuerfen', schuerf);
      addMast(id, base);
      const so = shareOut();
      if (so) S.slots.forEach((h, i) => { if (i > 0) helperXp(h, i, cat, base * so); });
    } else {
      helperXp(sl, idx, cat, base);
      const si = shareIn();
      if (si) { addXp(skill, base * si); if (schuerf) addXp('schuerfen', schuerf * si); }
    }
  }
  function bestOre() {
    let b = 0;
    for (let i = 0; i < 500; i++) { if (actReq({ type: 'mine', i })) break; b = i; }
    return b;
  }
  const doubleChance = id => { const L = sk('bergbau'); return Math.min(0.6, 0.003 * L.lvl + 0.005 * L.m + 0.005 * S.up.hufeisen + eqStats().dbl + (id ? mBonus(id).dbl : 0)); };
  const findChance = () => { const L = sk('schuerfen'); return (0.008 + 0.0002 * L.lvl + 0.0005 * L.m) * set('fundFaktor') * (1 + 0.03 * S.up.lupe) * (1 + eqStats().find) * (1 + 0.1 * advLv('edelsteinkunde')) * (1 + 0.01 * (S.up.meissel || 0)); };

  function addXp(skill, amt) {
    amt *= set('epFaktor') * (1 + 0.1 * tal('erbwissen')) * (skill === 'bergbau' && tal('ahnenpfad') && sk('bergbau').lvl < 90 ? 1.5 : 1) * (S.up.ahnenhelm ? 1.15 : 1) * (1 + 0.01 * S.up.grubenkarte) * (1 + eqStats().xp) * (skill === 'bergbau' ? 1 + 0.01 * S.up.handschuhe : 1);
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

  function rollFind(force, helper, rare) {
    if (!force && Math.random() >= (helper ? 0.008 * set('fundFaktor') * (1 + 0.03 * S.up.lupe) : findChance())) return null;
    const L = sk('schuerfen');
    let pool = FINDS.filter(f => L.lvl >= f.lvl && (!f.m || (L.lvl >= 99 && L.m >= f.m)));
    if (rare) pool = pool.slice(-3);
    let tot = 0; const ex = Math.max(force ? 0.05 : 0.2, 0.5 - 0.02 * S.up.schatzkarte - (force ? 0.03 * (S.up.glueck || 0) : 0));
    const w = pool.map(f => { const x = 1 / Math.pow(f.v, ex); tot += x; return x; });
    let r = Math.random() * tot, f = pool[0];
    for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) { f = pool[i]; break; } }
    if (!S.seen[f.id]) { S.seen[f.id] = 0; bump(); }
    S.seen[f.id]++;
    S.stats.finds++;
    if (truheUsed() + szOf(f.id) > truheCap()) {   // Truhe voll: Fund geht verloren (zählt aber fürs Sammelbuch)
      S.stats.lost = (S.stats.lost || 0) + 1;
      if (REC) REC.lost[f.id] = (REC.lost[f.id] || 0) + 1; else hooks.lost(f);
      return Object.assign({ lost: true }, f);
    }
    if (!S.truhe[f.id]) { S.truhe[f.id] = 0; bump(); }
    S.truhe[f.id]++;
    if (!REC) { const v = f.v * priceMult(); hooks.prod(v, S.fsell[f.id] ? v : 0); }
    if (!helper) addXp('schuerfen', f.v * 0.6); else if (shareIn()) addXp('schuerfen', f.v * 0.6 * shareIn());
    if (REC) REC.finds[f.id] = (REC.finds[f.id] || 0) + 1; else hooks.find(f);
    return f;
  }

  const truheCap = () => Math.round(30 * Math.pow(1.2, S.up.truhe || 0)) + 3 * (S.up.guertel || 0);
  const szOf = id => { const f = FIND_BY[id]; if (!f) return 1; return f.kind === 'gem' && id[0] === 'g' ? f.sz * Math.max(0.3, 1 - 0.1 * advLv('steinkunde')) : f.sz; };
  function truheUsed() { let u = 0; for (const id in S.truhe) u += szOf(id) * S.truhe[id]; return Math.round(u * 10) / 10; }
  function complete(sl, idx) {
    const a = sl.act;
    if (a.type === 'cut') {
      const raw = 'g' + a.i, cid = 'c' + a.i;
      if (!(S.truhe[raw] > 0)) return 'Braucht 1× ' + FIND_BY[raw].n;
      S.truhe[raw]--; if (S.truhe[raw] <= 0) { delete S.truhe[raw]; bump(); }
      if (!S.truhe[cid]) { S.truhe[cid] = 0; bump(); }
      S.truhe[cid]++;
      if (Math.random() < Math.min(0.3, 0.02 * advLv('schleifmeisterei')) && truheUsed() + szOf(cid) <= truheCap()) S.truhe[cid]++;   // Bonus-Stein
      if (!S.seen[cid]) { S.seen[cid] = 0; bump(); }
      S.seen[cid]++;
      if (REC) REC.items[cid] = (REC.items[cid] || 0) + 1;
      else { const v = (FIND_BY[cid].v - FIND_BY[raw].v) * priceMult(); hooks.prod(v, findFree(cid) > 0 ? v : 0); hooks.gain(idx, cid, 1); }
      award(idx, sl, 'cut', cutXp(a.i), cid, 0);
      return '';
    }
    if (a.type === 'mine') {
      const space = capacity() - invCount();
      if (space <= 0) return 'Rucksack voll';
      const o = ore(a.i);
      const dc = idx === 0 ? doubleChance('o' + a.i) : Math.min(0.6, 0.005 * S.up.hufeisen + hBonus(sl, 'abbau').extra);
      let n = 1 + (Math.random() < dc ? 1 : 0);
      n = Math.min(n, space);
      addItem('o' + a.i, n);
      S.stats.mined += n;
      if (!REC) { const v = sellPrice('o' + a.i) * n; hooks.prod(v, free('o' + a.i) > 0 ? v : 0); }
      if (REC) REC.items['o' + a.i] = (REC.items['o' + a.i] || 0) + n; else hooks.gain(idx, 'o' + a.i, n);
      award(idx, sl, 'mine', o.xp, 'o' + a.i, o.xp * 0.4);
      rollFind(false, idx > 0);
      return '';
    }
    const id = (a.type === 'smelt' ? 'b' : 'w') + a.i;
    const it = item(id);
    const inp = Object.assign({}, it.inp);
    if (inp['o' + COAL] && a.type === 'smelt' && Math.random() < Math.min(0.9, 0.04 * S.up.schaufel + 0.1 * advLv('metallurgie'))) delete inp['o' + COAL];
    for (const k in inp) if ((S.inv[k] || 0) < inp[k]) return 'Braucht ' + inp[k] + '× ' + item(k).name;
    let inV = 0;
    const saved = Math.random() < (idx === 0 ? mBonus(id).save : hBonus(sl, CAT[a.type]).extra);
    for (const k in inp) { inV += item(k).v * inp[k]; if (!saved) remItem(k, inp[k]); }
    if (saved) inV = 0;
    let outN = 1;
    if (a.type === 'smelt' && Math.random() < Math.min(0.45, 0.03 * advLv('schmelzkunst'))) outN = 2;
    if (a.type === 'smith' && Math.random() < 0.01 * (S.up.werkbank || 0)) outN = 2;
    outN = Math.max(1, Math.min(outN, capacity() - invCount() + Object.values(inp).reduce((x, y) => x + y, 0)));
    addItem(id, outN);
    if (!REC) { const v = Math.max(0, it.v * outN - inV) * priceMult() * mBonus(id).price; hooks.prod(v, free(id) > 0 ? v : 0); }
    if (REC) REC.items[id] = (REC.items[id] || 0) + 1; else hooks.gain(idx, id, 1);
    award(idx, sl, a.type, it.xp, id, 0);
    return '';
  }

  function tickSlot(sl, idx, dt) {
    if (!sl.act && idx === 0 && S.qDone && qActive()) { sl.block = 'Schichtplan erledigt'; return; }
    if (!sl.act) { sl.block = sl.wait && sl.managed ? (sl.waitWhy || 'wartet auf Material') : 'Keine Aufgabe'; return; }
    const r = actReq(sl.act);
    if (r) { sl.block = r; return; }
    const d = duration(sl.act, idx);
    sl.prog += dt;
    let g = 0;
    while (sl.prog >= d && g++ < 2000) {
      const res = complete(sl, idx);
      if (res) { sl.block = res; sl.prog = d; return; }
      sl.prog -= d;
      if (idx === 0 && qActive()) qCur().cnt++;
      sl.fin = true;
      S.work.done += duration(sl.act, 0);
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
    const g = FIND_BY[id].v * priceMult() * (1 + 0.02 * (S.up.marktschreier || 0)) * n;
    S.truhe[id] -= n; if (S.truhe[id] <= 0) { delete S.truhe[id]; bump(); }
    S.gold += g; S.stats.gold += g;
    addXp('handeln', g * 0.25);
    if (REC) REC.gold += g;
    return g;
  }
  // Wie viele Stück dürfen verkauft werden? (🔒 = keins, sonst alles über dem Mindestbestand)
  function reserveOf(id) {
    let r = S.minKeep[id] || 0;
    if (researched('lagerverwalter')) { let sum = 0; S.goals.forEach(g => { if (g.id === id && !g.wait) sum += goalN(g); }); r = Math.max(r, sum); }
    if (researched('lagerverwalter') && S.chainRes && S.chainRes[id]) r += S.chainRes[id];
    return r;
  }
  function free(id) {
    if (isRes(id)) return S.fsell[id] ? Math.max(0, (S.inv[id] || 0) - reserveOf(id)) : 0;   // Holz/Fisch nur mit 💰
    if (S.keep[id]) return 0;
    return Math.max(0, (S.inv[id] || 0) - reserveOf(id));
  }
  // Funde: wie viele dürfen verkauft werden? Geschliffene Steine mit „behalten“-Menge: alles darüber
  function findFree(id) {
    const n = S.truhe[id] || 0, k = S.gemKeep && S.gemKeep[id];
    if (k != null) return Math.max(0, n - k);
    return S.fsell[id] ? n : 0;
  }
  function hasSellable() {
    for (const id in S.inv) if (free(id) > 0) return true;
    for (const id in S.truhe) if (findFree(id) > 0) return true;
    return false;
  }
  function sellAll() {
    let g = 0;
    for (const id of Object.keys(S.inv)) { const n = free(id); if (n > 0) g += sell(id, n, true); }
    for (const id of Object.keys(S.truhe)) { const n = findFree(id); if (n > 0) g += sellFind(id, n); }
    return g;
  }
  const WEG = { haendler: 'wegHaendler', koenig: 'wegKoenig', halle: 'wegHalle', lager: 'wegLager' };
  // Wegzeit (hin und zurück). Du: mit Stiefeln. Auftragsmeister ('am'): 1,5× so lang, ohne Stiefel.
  function walkTime(dest, who) {
    dest = dest || 'haendler';
    const a = S.slots[0].act; const i = Math.max(a ? a.i : 0, who === 'am' ? bestOre() : 0);
    const per = set('wegProSohle') * (dest === 'lager' ? 2 / 3 : 1);
    const base = (set(WEG[dest]) + per * i) / set('tempo') / (1 + 0.1 * advLv('handelswege'));
    return Math.max(1, who === 'am' ? base * 1.5 / (S.up.kontor ? 1.5 : 1) : base / (1 + eqStats().way));
  }
  function startTrip() {
    if (S.trip && S.trip.dest === 'haendler' && S.trip.t < S.trip.dur / 2) { if (S.trip.sell) return 'Du bist schon unterwegs'; S.trip.sell = true; bump(); return ''; }
    if (S.trip) return 'Du bist schon unterwegs';
    if (!hasSellable()) return 'Nichts zu verkaufen';
    S.trip = { t: 0, dur: walkTime('haendler'), sold: false, gold: 0, dest: 'haendler', loads: [], buys: [], sell: true }; bump();
    return '';
  }
  function tickTrip(dt) {
    const tr = S.trip;
    tr.t += dt;
    if (!tr.sold && tr.t >= tr.dur / 2) {
      tr.sold = true;
      if (tr.dest === 'koenig') dropLoads(tr.loads || []);
      else if (tr.dest === 'lager') lagerArrive(tr);
      else {
        if (tr.dest === 'haendler' && tr.sell !== false) { tr.gold = sellAll(); if (!REC && tr.gold > 0) hooks.sold(tr.gold); }
        (tr.buys || []).forEach(applyBuy);
      }
    }
    if (tr.t >= tr.dur) { if (tr.dest === 'lager') lagerReturn(tr); S.trip = null; bump(); }
  }
  function transPer() {
    const tr = trans(S.up.transport);
    return tr ? tr.iv / tr.amt / (1 + 0.03 * S.up.schmiere) / (S.up.transport2 ? 2 : 1) : 0;
  }
  function sellOneAuto() {
    let best = null, bv = Infinity;
    for (const id in S.inv) { if (free(id) <= 0) continue; const v = item(id).v; if (v < bv) { bv = v; best = id; } }
    for (const id in S.truhe) { if (findFree(id) <= 0) continue; const v = FIND_BY[id].v; if (v < bv) { bv = v; best = id; } }
    if (!best) return false;
    const g = FIND_BY[best] ? sellFind(best, 1) : sell(best, 1, true);
    if (!REC) hooks.autosold(g);
    return true;
  }

  function vorarbeiter() {
    if (!S.up.vorarbeiter || !S.autoBest) return;
    const b = bestOre();
    S.slots.forEach((sl, i) => {
      if (i === 0 && qActive()) return;
      if (i > 0 && sl.managed && researched('lagerverwalter')) return;
      if (sl.act && sl.act.type === 'mine' && sl.follow && sl.act.i < b) { sl.act.i = b; sl.prog = 0; bump(); }
    });
  }

  /* ---------- Forschung, Schichtplan, Lagerverwalter ---------- */
  const researched = k => !!(S.research && S.research.done[k]);
  const qSlots = () => researched('schichtplan') ? 1 + S.up.schichtplan + advLv('vorarbeiterbuch') : 0;
  const goalSlots = () => 2 + S.up.ziele + tal('erbbuch');                                       // 📦 Lagervorrat (dauerhaft)
  const orderSlots = () => 2 + (S.up.auftragsbuch || 0) + (S.slotGrant || 0) + tal('erbbuch');  // 📋 Aufträge (einmalig)
  const isOrder = g => !!g.src || !!g.once;
  const orderCount = () => S.goals.filter(g => isOrder(g) && !g.ready && !g.wait).length;
  const waitSlots = () => researched('wartebuch') ? 3 : 0;
  const waitCount = () => S.goals.filter(g => g.wait).length;
  // Platz prüfen: '' = frei, 'wait' = kommt auf die Warteliste, sonst Fehlermeldung
  function slotCheck(n) {
    const free = orderSlots() - orderCount();
    if (n <= free) return '';
    if (waitCount() + n <= waitSlots()) return 'wait';
    return 'Lagerliste voll – ' + n + (n === 1 ? ' Platz' : ' Plätze') + ' nötig, ' + Math.max(0, free) + ' frei' + (waitSlots() ? ' (Warteliste auch voll)' : '');
  }
  /* ---------- Gemeinsamer Bedarf: Bestand von oben nach unten auf die Ziele verteilen ---------- */
  function goalShares() {
    const left = {}, res = new Map();
    const ord = S.goals.filter(g => isOrder(g) && g.ready).concat(S.goals.filter(g => isOrder(g) && !g.ready), S.goals.filter(g => !isOrder(g)));
    ord.forEach(g => {
      if (!(g.id in left)) left[g.id] = stockOf(g.id);
      const take = g.off || g.wait ? 0 : Math.min(left[g.id], goalN(g));
      left[g.id] -= take; res.set(g, take);
    });
    return res;
  }
  const goalHave = g => goalShares().get(g) || 0;
  const goalLabel = g => g.src === 'shop' ? '🛒 ' + (g.title || 'Händler') : g.src === 'order' ? '👑 Tagesauftrag' : g.src === 'week' ? '🏛️ Großauftrag' : g.once ? '📋 Auftrag' : '📦 Vorrat';
  // wofür ist diese Ware reserviert?
  function reservedFor(id) {
    const out = [];
    if (researched('lagerverwalter')) {
      S.goals.forEach(g => { if (g.id !== id || g.wait) return; const n = goalN(g); if (n > 0) out.push({ t: goalLabel(g), n }); });
      const cb = S.chainBy && S.chainBy[id];
      if (cb) for (const t in cb) if (cb[t] > 0) out.push({ t: '🔗 Zutat für ' + item(t).name, n: cb[t] });
    }
    if (S.minKeep[id]) out.push({ t: 'Mindestbestand', n: S.minKeep[id] });
    return out;
  }
  const stockCount = () => S.goals.filter(g => !isOrder(g)).length;
  const qActive = () => researched('schichtplan') && S.queue.length > 0 && !S.jumping;   // pausiert, solange du als Springer hilfst
  function qCur() { if (S.qIdx >= S.queue.length) S.qIdx = Math.max(0, S.queue.length - 1); return S.queue[S.qIdx]; }
  function qSync() {
    if (!qActive() || S.qDone) return;
    const e = qCur(), sl = S.slots[0];
    if (!sl.act || sl.act.type !== e.type || sl.act.i !== e.i) { sl.act = { type: e.type, i: e.i }; sl.prog = 0; sl.block = ''; sl.follow = false; bump(); }
  }
  function qCheck() {
    if (!qActive()) return;
    const e = qCur(), sl = S.slots[0];
    const done = (e.mode === 'n' && e.cnt >= e.n) || (e.mode === 't' && e.sec >= e.n * 60) || !!sl.block;
    if (!done || S.qDone) return;
    if (S.qIdx < S.queue.length - 1) { S.qIdx++; const nx = qCur(); nx.cnt = 0; nx.sec = 0; bump(); qSync(); }
    else if (S.qLoop && researched('endlosschicht')) { qReset(); }   // Endlosschicht: von vorn
    else {   // letzter Eintrag erreicht: Schichtplan endet
      S.qDone = true; sl.act = null; sl.prog = 0; bump();
      if (REC) REC.qdone = true; else hooks.queueDone();
    }
  }
  // neuer Eintrag nach einem fertigen Plan: direkt damit weitermachen
  function qResume() { if (S.qDone) { S.qDone = false; S.qIdx = S.queue.length - 1; const c = qCur(); c.cnt = 0; c.sec = 0; bump(); qSync(); } }
  function qReset() { S.qDone = false; S.qIdx = 0; S.queue.forEach(e => { e.cnt = 0; e.sec = 0; }); bump(); qSync(); }
  const resLanes = () => 1 + ((S.hall && S.hall.bibliothek) || 0);
  const advLv = k => (S.research && S.research.lv && S.research.lv[k]) || 0;
  function tickResearch(dt) {
    const run = S.research.run; if (!run || !run.length) return;
    run.forEach(c => { c.t += dt * set('tempo') * (tal('altwissen') ? 4 / 3 : 1); });
    const done = run.filter(c => c.t >= c.dur);
    if (!done.length) return;
    S.research.run = run.filter(c => c.t < c.dur);
    done.forEach(c => {
      if (c.key.startsWith('adv_')) { const k = c.key.slice(4); S.research.lv[k] = advLv(k) + 1; }
      else S.research.done[c.key] = true;
      if (c.key === 'schichtplan' && !S.up.schichtplan) S.up.schichtplan = 1;
      if (REC) REC.research = c.key; else hooks.research(c.key);
    });
    bump();
  }
  /* ---------- Zwergenhalle: Bauen ---------- */
  const hallLv = k => (S.hall && S.hall[k]) || 0;
  function hallEntry(key) {
    const k = key.slice(5), h = HALL.find(x => x.key === k); if (!h) return null;
    const L = hallLv(k);
    let req = '';
    if (!researched('zwergenhalle')) req = 'Forschung Zwergenhalle';
    else if (!reqMet('bergbau', h.lvl)) req = reqText('bergbau', h.lvl);
    const busy = !!S.build || Object.keys(S.pendBuy).some(x => x.startsWith('hall_') && x !== key);
    const mats = h.mats.map(([id, n]) => M(id, n * (1 + 0.6 * L)));
    if (L >= 2) mats.push(M('h' + Math.min(5, L - 1), 20 * L));   // höhere Stufen brauchen Holz
    return { key, title: h.n, icon: h.icon, d: h.d, L, price: cost(h.g * Math.pow(3, L)), mats, dur: 3600 * Math.pow(1.6, L), req, busy };
  }
  function tickBuild(dt) {
    const b = S.build; if (!b) return;
    b.t += dt * set('tempo');
    if (b.t < b.dur) return;
    S.hall[b.key] = hallLv(b.key) + 1; S.build = null; bump();
    if (b.key === 'zunft') extendOrders();
    if (REC) REC.built = b.key; else hooks.built(b.key);
  }
  /* ---------- Lagerhaus ---------- */
  const lagerCap = () => hallLv('lager') ? Math.round(200 * Math.pow(1.5, hallLv('lager') - 1) * (1 + 0.2 * advLv('lagerkunde'))) : 0;
  const lagerUsed = () => { let u = 0; for (const id in S.lager) u += S.lager[id]; return u; };
  function lagerAdd(id, n) { if (n <= 0) return; S.lager[id] = (S.lager[id] || 0) + n; bump(); }
  function lagerRem(id, n) { S.lager[id] -= n; if (S.lager[id] <= 0) delete S.lager[id]; bump(); }
  // Gang zum Lagerhaus: store = einlagern, fetch = abholen (who: 'self' | 'am')
  function startLager(store, fetch, who) {
    if (!hallLv('lager')) return 'Noch kein Lagerhaus';
    const tr = who === 'am' ? S.amTrip : S.trip;
    if (tr && !(tr.dest === 'lager' && tr.t < tr.dur / 2)) return who === 'am' ? 'Der Auftragsmeister ist gerade unterwegs' : 'Du bist schon unterwegs';
    let inStore = tr ? (tr.store || []).reduce((a, x) => a + x[1], 0) : 0;
    const st = [], fe = [];
    (store || []).forEach(([id, n]) => {
      n = Math.min(n, S.inv[id] || 0, lagerCap() - lagerUsed() - inStore);
      if (n > 0) { remItem(id, n); st.push([id, n]); inStore += n; }
    });
    (fetch || []).forEach(([id, n]) => { n = Math.min(n, (S.lager[id] || 0)); if (n > 0) { lagerRem(id, n); fe.push([id, n]); } });
    if (!st.length && !fe.length) return store && store.length ? 'Lagerhaus ist voll' : 'Nichts zu tragen';
    if (tr) { tr.store = (tr.store || []).concat(st); tr.fetch = (tr.fetch || []).concat(fe); }
    else {
      const t = { t: 0, dur: walkTime('lager', who), dest: 'lager', store: st, fetch: fe, loads: [], buys: [], done: false, sold: false };
      if (who === 'am') S.amTrip = t; else S.trip = t;
    }
    bump(); return '';
  }
  function lagerArrive(tr) { (tr.store || []).forEach(([id, n]) => lagerAdd(id, n)); tr.store = []; }
  function lagerReturn(tr) {
    (tr.fetch || []).forEach(([id, n]) => {
      const fit = Math.max(0, Math.min(n, capacity() - invCount()));
      if (fit > 0) addItem(id, fit);
      if (n - fit > 0) { lagerAdd(id, n - fit); if (tr === S.amTrip) S.amWaitT = S.stats.played + 600; }   // passt nicht mehr: bleibt im Lager, 10 min Pause
    });
    tr.fetch = [];
  }
  // Auftragsmeister: Benötigtes aus dem Lager holen, Überschuss einlagern
  function amLager() {
    if (!hallLv('lager') || S.amTrip) return false;
    const cap = capacity(), used = invCount();
    const need = {};
    if (S.chainRes) for (const id in S.chainRes) need[id] = (need[id] || 0) + S.chainRes[id];
    S.goals.forEach(g => {
      if (g.off) return;
      const n = isOrder(g) ? goalN(g) : (g.n - stockOf(g.id) > 0 ? g.n : 0);
      if (n <= 0) return;
      need[g.id] = Math.max(need[g.id] || 0, n);
      const miss = n - (S.inv[g.id] || 0) - (S.lager[g.id] || 0);
      if (miss > 0) { const mk = chain(g.id, miss, true).make; for (const id in mk) if (id !== g.id) need[id] = Math.max(need[id] || 0, mk[id] + (S.inv[id] || 0)); }
    });
    let room = Math.floor((cap - used) * 0.5);
    const fetch = [];
    const now = S.stats.played, stored = S.amStored || {};
    let missAll = 0, avail = 0;
    for (const id in need) {
      const miss = need[id] - (S.inv[id] || 0), have = S.lager[id] || 0;
      if (miss > 0 && have > 0) { missAll += miss; avail += Math.min(miss, have); }
      if (room <= 0) continue;
      if (stored[id] && now - stored[id] < 600) continue;   // gerade erst eingelagert: nicht gleich wieder holen
      const n = Math.min(miss, have, room);
      if (n > 0) { fetch.push([id, n]); room -= n; }
    }
    S.amLagerWhy = '';
    if (avail > 0 && S.amFetch === false) S.amLagerWhy = 'Wartet – Lager holen ist aus';
    else if (avail > 0 && !fetch.length) S.amLagerWhy = 'Wartet – Rucksack zu voll, um aus dem Lager zu holen';
    else if (fetch.length) {
      const tot = fetch.reduce((a, x) => a + x[1], 0);
      if ((S.amWaitT || 0) > now) S.amLagerWhy = 'Wartet – holt in ' + Math.ceil((S.amWaitT - now) / 60) + ' min wieder aus dem Lager (Rucksack war zu voll)';
      else if (tot < Math.min(10, avail)) S.amLagerWhy = 'Wartet – lohnt sich noch nicht (' + tot + ' aus dem Lager)';
      else return !startLager([], fetch, 'am');
    }
    if (S.amStore && used > cap * 0.8) {
      let over = used - Math.floor(cap * 0.6);
      const store = [];
      for (const id of Object.keys(S.inv)) {
        if (over <= 0) break;
        const ex = (S.inv[id] || 0) - (need[id] || 0) - reserveOf(id);
        const n = Math.min(ex, over);
        if (n > 0) { store.push([id, n]); over -= n; }
      }
      if (store.length) { S.amStored = S.amStored || {}; store.forEach(([id]) => { S.amStored[id] = S.stats.played; }); return !startLager(store, [], 'am'); }
    }
    return false;
  }
  /* ---------- Taverne ---------- */
  function tavOffers() {
    const L = hallLv('taverne'); if (!L) return;
    const hour = Math.floor(Date.now() / 3600000);
    if (S.tav.hour === hour && S.tav.offers) return;
    const r = rng('taverne' + hour);
    const b = bestOre(), acts = [];
    for (let i = Math.max(0, b - 2); i <= b; i++) {
      acts.push({ type: 'mine', i });
      if (!ore(i).noBar) { if (!actReq({ type: 'smelt', i })) acts.push({ type: 'smelt', i }); if (!actReq({ type: 'smith', i })) acts.push({ type: 'smith', i }); }
    }
    const helpers = S.slots.length - 1, offers = [];
    for (let k = 0; k < 1 + L; k++) {
      const a = acts[Math.floor(r() * acts.length)];
      const mins = [10, 15, 20, 30, 45, 60][Math.floor(r() * 6)];
      const it = item(P(a.type) + a.i);
      const n = Math.max(3, Math.round(mins * 60 / duration(a, 0) * 0.7 * (1 + 0.3 * helpers)));
      offers.push({ type: a.type, i: a.i, mins, n, xp: Math.round(it.xp * n * 2.5), skill: SKILL_OF[CAT[a.type]] });
    }
    // Fischerei: manchmal ein Fang-Auftrag für den Fischer (Belohnung: Gold + Fischer-EP)
    if (hallLv('fischerei') && S.res && S.res.fisch && r() < 0.6) {
      const i = resPick('fisch'), mins = [20, 30, 45, 60][Math.floor(r() * 4)];
      const n = Math.max(3, Math.round(mins * 60 / resDur('fisch', i) * 0.85));
      offers.push({ type: 'fish', i, mins, n, xp: Math.round(FISH[i].xp * n * 3), gold: Math.round(FISH[i].v * n * 2 * priceMult()), skill: 'fischer' });
    }
    S.tav.hour = hour; S.tav.offers = offers; bump();
  }
  function tavAccept(k) {
    if (S.tav.active) return 'Du hast schon eine Aufgabe';
    const o = S.tav.offers && S.tav.offers[k]; if (!o) return 'Nicht mehr da';
    S.tav.offers.splice(k, 1);
    S.tav.active = Object.assign({}, o, { start: S.stats.played, cnt: 0 }); bump(); return '';
  }
  function tickTav() {
    const a = S.tav && S.tav.active; if (!a) return;
    if (a.cnt >= a.n) {
      if (a.skill === 'fischer') { S.res.fisch.xp += a.xp; S.gold += a.gold || 0; S.stats.gold += a.gold || 0; } else addXp(a.skill, a.xp);
      S.tav.active = null; bump(); if (REC) REC.tav = (REC.tav || 0) + 1; else hooks.tavern(a, true); return; }
    if (S.stats.played - a.start > a.mins * 60) { S.tav.active = null; bump(); if (!REC) hooks.tavern(a, false); }
  }
  /* ---------- Zunfthaus ---------- */
  const dailyCount = () => 3 + Math.min(2, hallLv('zunft'));
  function extendOrders() {
    if (!S.orders) return;
    const want = dailyCount();
    if (S.orders.list.length >= want) return;
    const extra = genOrders(S.orders.date, want, S.orders.list.map(o => o.id));
    for (let k = S.orders.list.length; k < want; k++) { const o = extra.list[k]; o.k = k; S.orders.list.push(o); }
    S.orders.bonus = false; bump();
  }
  const MOD_COST = { swap: 3, less: 4, more: 5 };
  const modCost = kind => MOD_COST[kind] * Math.pow(2, (S.weekly && S.weekly.mods) || 0);
  function weekReward(W) {
    let gold = 0; const xp = {};
    W.list.forEach(w => { const it = item(w.id); gold += it.v * w.n * 4; xp[it.skill] = (xp[it.skill] || 0) + it.xp * w.n * 0.8; });
    const mul = W.mul || 1;
    W.gold = Math.round(gold * set('preisFaktor') * mul);
    for (const s in xp) xp[s] *= mul;
    W.xp = xp;
  }
  function weekMod(kind, k) {
    const W = S.weekly;
    if (!hallLv('zunft')) return 'Braucht ein Zunfthaus';
    if (!W || W.done) return 'Großauftrag ist schon erledigt';
    const c = modCost(kind);
    if ((S.siegel || 0) < c) return 'Braucht ' + c + ' Zunftsiegel';
    if (kind === 'swap') {
      const w = W.list[k]; if (!w) return 'Nicht da';
      if (w.got > 0 || w.pend) return 'Schon beliefert – tauschen geht nicht mehr';
      const it0 = item(w.id), b = bestOre(), pool = [];
      for (let i = 0; i <= b; i++) {
        const id = (it0.kind === 'ore' ? 'o' : it0.kind === 'bar' ? 'b' : 'w') + i;
        if ((it0.kind === 'ore' || !ore(i).noBar) && !W.list.some(x => x.id === id) && !actReq(actOf(id))) pool.push(id);
      }
      if (!pool.length) return 'Nichts zum Tauschen da';
      const nid = pool[Math.floor(Math.random() * pool.length)];
      S.goals = S.goals.filter(g => !(g.src === 'week' && g.ref === k));
      w.id = nid;
    } else if (kind === 'less') {
      const w = W.list[k]; if (!w) return 'Nicht da';
      w.n = Math.max(w.got + (w.pend || 0), Math.round(w.n * 0.75));
    } else W.mul = (W.mul || 1) * 1.25;
    S.siegel -= c; W.mods = (W.mods || 0) + 1;
    weekReward(W); bump(); return '';
  }
  function stepFor(id, depth) {
    depth = depth || 0;
    if (depth > 8) return null;
    const k = id[0], i = +id.slice(1);
    if (k === 'o') { const a = { type: 'mine', i }; return actReq(a) ? null : a; }
    const a = { type: k === 'b' ? 'smelt' : 'smith', i };
    if (actReq(a)) return null;
    const it = item(id);
    for (const x in it.inp) if ((S.inv[x] || 0) < it.inp[x]) return stepFor(x, depth + 1);
    return a;
  }
  let mgrT = 0;
  const actOf = id => ({ type: id[0] === 'o' ? 'mine' : id[0] === 'b' ? 'smelt' : 'smith', i: +id.slice(1) });
  const canCraft = id => { if (id[0] === 'o') return true; const it = item(id); for (const x in it.inp) if ((S.inv[x] || 0) < it.inp[x]) return false; return true; };
  // Produktionskette: Brutto-Bedarf und (mit Bestand) was noch hergestellt werden muss
  function chain(id, qty, useStock) {
    const gross = {}, make = {}, alloc = {};
    const g = (x, q, d) => { if (q <= 0 || d > 12) return; gross[x] = (gross[x] || 0) + q; if (x[0] === 'o') return; const it = item(x); for (const y in it.inp) g(y, q * it.inp[y], d + 1); };
    const m = (x, q, d) => {
      if (q <= 0 || d > 12) return;
      make[x] = (make[x] || 0) + q;
      if (x[0] === 'o') return;
      const it = item(x);
      for (const y in it.inp) {
        const req = q * it.inp[y];
        const av = useStock ? Math.max(0, (S.inv[y] || 0) - (alloc[y] || 0)) : 0;
        const use = Math.min(av, req);
        alloc[y] = (alloc[y] || 0) + use;
        m(y, req - use, d + 1);
      }
    };
    g(id, qty, 0);
    m(id, useStock ? Math.max(0, qty - (S.inv[id] || 0)) : qty, 0);
    return { gross, make };
  }
  // once = einmaliger Auftrag (Auftragsliste), sonst Dauervorrat (Lagervorrat)
  function addGoal(id, n, once) {
    if (!researched('lagerverwalter')) return 'Braucht Forschung Lagerverwalter';
    if (once) { const c = slotCheck(1); if (c && c !== 'wait') return c; S.goals.push({ id, n, once: true, wait: c === 'wait' }); if (c) { bump(); return 'wait'; } }
    else { if (stockCount() >= goalSlots()) return 'Kein Platz im Lagervorrat frei'; S.goals.push({ id, n }); }
    bump(); return '';
  }
  // Bestand inklusive Lagerhaus
  const stockOf = id => (S.inv[id] || 0) + ((S.lager && S.lager[id]) || 0);
  // Auftragsmeister = Logistik: Aufträge in die Liste setzen und Auftragsziele selbst abgeben
  let amT = 0;
  function auftragsmeister(dt) {
    if (!researched('auftragsmeister')) return;
    amT += dt; if (amT < 1) return; amT = 0;
    if (S.goals.some(g => g.src)) cleanGoals();
    // neue Aufträge automatisch unten in die Liste (solange Plätze frei sind)
    const addLink = (kind, k) => {
      if (findLink(kind, k) >= 0 || orderCount() >= orderSlots()) return false;
      const id = kind === 'order' ? S.orders.list[k].id : S.weekly.list[k].id;
      const g = { id, n: 0, src: kind, ref: k };
      if (kind === 'order') g.date = S.orders.date; else g.week = S.weekly.week;
      if (goalAlive(g)) { S.goals.push(g); bump(); return true; }
      return false;
    };
    // nacheinander: nur so viele gleichzeitig, wie eingestellt – in der festgelegten Reihenfolge.
    // Tagesauftrag zählt, bis er fertig gesammelt ist; Großauftrag-Posten, bis er komplett geliefert ist.
    const lim = Math.max(1, Math.round(set('amGleich')));
    const V = amVisible();
    let act = 0;
    V.forEach(e => { const i = findLink(e.kind, e.k); if (i >= 0 && (e.kind === 'week' || !S.goals[i].ready)) act++; });
    for (const e of V) {
      if (act >= lim) break;
      if (findLink(e.kind, e.k) >= 0) continue;
      if (addLink(e.kind, e.k)) act++; else break;
    }
    // Bestellungen mit „automatisch kaufen“: sobald Material + Gold da sind, zum Händler
    if (!S.amTrip) {
      const refs = [...new Set(S.goals.filter(g => g.src === 'shop' && g.auto).map(g => g.ref))];
      for (const ref of refs) {
        const e = shopEntry(ref);
        if (e && !S.pendBuy[ref] && shopReady(ref) && S.gold >= (e.price || 0) && !e.req && !e.busy && !e.running) { startPurchase(ref, 'am'); break; }
      }
    }
    // selbst zum König laufen (nur für Auftragsziele in der Liste)
    if (S.amTrip) { S.amInfo = ''; return; }
    const want = [];
    // fertige Aufträge (aus der Liste verschwunden, aber reserviert) ebenfalls abgeben
    S.goals.forEach(g => {
      if (g.src === 'order' && g.date === S.orders.date && orderReady(S.orders.list[g.ref])) want.push(['order', g.ref]);
      if (g.src === 'week' && S.weekly && g.week === S.weekly.week) {
        const w = S.weekly.list[g.ref], n = weekLoadable(g.ref), rest = w.n - w.got - (w.pend || 0);
        if (n > 0 && n >= Math.min(rest, 50)) want.push(['week', g.ref]);
      }
    });
    if (want.length) {
      const loads = packLoads(want);
      if (loads.length) { S.amTrip = { t: 0, dur: walkTime('koenig', 'am'), loads, dest: 'koenig', done: false }; bump(); S.amInfo = ''; return; }
    }
    if (amLager()) { S.amInfo = ''; return; }
    // warum wartet er?
    const fmt = n => Math.round(n).toLocaleString('de-DE');
    let why = '';
    for (const g of S.goals) {
      if (g.src === 'order' && S.orders && g.date === S.orders.date) { const o = S.orders.list[g.ref]; if (o && !o.done && !o.pend) { why = 'Wartet – Tagesauftrag ' + item(o.id).name + ' noch nicht fertig (' + fmt(Math.min(stockOf(o.id), o.n)) + '/' + fmt(o.n) + ')'; break; } }
      if (g.src === 'week' && S.weekly && g.week === S.weekly.week && !S.weekly.done) { const w = S.weekly.list[g.ref]; if (w && w.got < w.n) { why = 'Wartet – Großauftrag ' + item(w.id).name + ': sammelt für die nächste Lieferung (' + fmt(weekLoadable(g.ref)) + ' bereit)'; break; } }
      if (g.src === 'shop' && g.auto) { why = 'Wartet – kauft ' + (g.title || 'etwas') + ', sobald Material und Gold da sind'; }
    }
    S.amInfo = why || S.amLagerWhy || 'Wartet – nichts zu tun';
  }
  // für die Anzeige: was trägt er, wohin
  function amTripText(tr) {
    const fmt = n => Math.round(n).toLocaleString('de-DE');
    if (!tr) return '';
    const L = (arr) => arr.slice(0, 3).map(x => fmt(x[1]) + '× ' + item(x[0]).name).join(', ') + (arr.length > 3 ? ' …' : '');
    if (tr.dest === 'koenig') return (tr.done ? 'Kommt vom König zurück' : 'Bringt zum König: ' + L((tr.loads || []).map(x => [x.id, x.n])));
    if (tr.dest === 'lager') { const st = tr.store || [], fe = tr.fetch || []; return (tr.done ? 'Kommt vom Lagerhaus zurück' : 'Zum Lagerhaus') + (st.length ? ' · einlagern: ' + L(st) : '') + (fe.length ? ' · holt: ' + L(fe) : ''); }
    const t = (tr.buys || []).map(k => { const e = shopEntry(k); return e ? e.title : k; }).join(', ');
    return (tr.done ? (tr.dest === 'halle' ? 'Kommt von der Zwergenhalle zurück' : 'Kommt vom Händler zurück') : (tr.dest === 'halle' ? 'Bringt Material zur Zwergenhalle' : 'Unterwegs zum Händler')) + (t && !tr.done ? ' · ' + t : '');
  }
  // Lagerverwalter: plant die ganze Kette nach Priorität der Liste, achtet auf den Platz im Rucksack,
  // teilt nach Einsatzbereich, Fach und Stufe ein und setzt niemanden mitten in der Arbeit um.
  const AREA_OF = g => g.src === 'order' ? 'tag' : g.src === 'week' ? 'gross' : 'lager';
  function manager(dt) {
    if (!researched('lagerverwalter')) { S.chainRes = null; return; }
    if (S.goals.some(g => g.src)) cleanGoals();
    const managed = S.slots.filter((sl, i) => i > 0 && sl.managed);
    const tavA = S.tav && S.tav.active, jumpOn = !!(tavA && tavA.type !== 'fish' && S.tavJump);
    if (!jumpOn && S.jumping) endJump();
    const urgent = managed.some(h => h.fin || h.block || !h.act) || (jumpOn && (!S.jumping || S.slots[0].fin || S.slots[0].block));
    mgrT += dt; if (mgrT < 1 && !urgent) return; mgrT = 0;
    // 1. Bedarf aus der Liste
    const needs = [];
    const nf = Math.min(1, Math.max(0, set('nachfuell')));
    // 🍺 Taverne-Aufgabe: ganz oben, zählt neu Hergestelltes (nicht den Bestand), belegt keinen Platz
    if (tavA && tavA.type !== 'fish' && tavA.cnt < tavA.n) needs.push({ id: P(tavA.type) + tavA.i, q: tavA.n - tavA.cnt, goal: -2, area: 'any' });
    // 📋 Aufträge zuerst: fertige verschwinden aus der Liste (bleiben reserviert), einmalige eigene werden gelöscht
    S.goals.forEach(g => { if (g.wait && orderCount() < orderSlots()) { g.wait = false; bump(); } });
    let sh = goalShares();
    // eigene fertige Aufträge: bleiben reserviert, bis die Ware weg ist oder du sie mit ✕ freigibst
    S.goals.forEach(g => { if (g.once && g.ready && !(sh.get(g) > 0)) g.dead = true; });
    let oi = 0;
    S.goals.forEach((g, gi) => {
      if (!isOrder(g) || g.ready || g.wait) return;
      if (isRes(g.id)) { const gn = goalN(g), have = sh.get(g) || 0; if (gn > 0 && have >= gn) { g.ready = true; bump(); return; } g.info = hallLv(resOf(g.id).key) ? 'kommt aus der ' + (g.id[0] === 'h' ? 'Holzhütte' : 'Fischerei') : 'braucht ' + (g.id[0] === 'h' ? 'die Holzhütte' : 'die Fischerei') + ' (Zwergenhalle)'; g.off = false; return; }
      const have = sh.get(g) || 0, gn = goalN(g);
      if (gn > 0 && have >= gn) { g.ready = true; bump(); return; }
      if (oi++ >= orderSlots()) { g.off = true; return; }
      g.off = false; g.on = have < gn;
      if (g.on) needs.push({ id: g.id, q: gn - have, goal: gi, area: AREA_OF(g) });
    });
    if (S.goals.some(g => g.dead)) S.goals = S.goals.filter(g => !g.dead);
    // 📦 Lagervorrat danach, mit Nachfüllgrenze
    let si = 0;
    S.goals.forEach((g, gi) => {
      if (isOrder(g)) return;
      if (si++ >= goalSlots()) { g.off = true; return; }
      g.off = false;
      const have = sh.get(g) || 0, gn = goalN(g);
      if (have >= gn) g.on = false; else if (have < gn * nf || g.on === undefined) g.on = have < gn;
      if (g.on) needs.push({ id: g.id, q: gn - have, goal: gi, area: AREA_OF(g) });
    });
    // 💰 Herstellen & verkaufen: läuft immer, niedrigste Priorität, die Ware selbst wird nicht reserviert
    if (S.sellGoal && S.sellGoal.id) needs.push({ id: S.sellGoal.id, q: 10 + 5 * managed.length, goal: -1, area: 'lager' });
    // 2. Kette je Bedarf; Material für höhere Ziele ist für niedrigere gesperrt; Zutaten werden vor Verkauf geschützt
    const alloc = {}, reserve = {};
    // Was ein Ziel schon hat, gehört ihm: andere Ziele dürfen es nicht als Zutat verbrauchen
    const held = {};
    sh = goalShares();
    sh.forEach((n, g) => { if (n > 0) held[g.id] = (held[g.id] || 0) + n; });
    for (const x in held) alloc[x] = held[x];
    const chainBy = {};
    let curRoot = '';
    const addBy = (x, q) => { if (q <= 0 || !curRoot) return; const o = chainBy[x] = chainBy[x] || {}; o[curRoot] = (o[curRoot] || 0) + q; };
    needs.forEach(nd => {
      curRoot = nd.goal < 0 ? '' : nd.id;
      const before = Object.assign({}, alloc);
      const D = {}; let reason = '';
      const expand = (id, q, depth) => {
        if (q <= 0 || depth > 10) return;
        const r = actReq(actOf(id)); if (r && !reason) reason = r;
        D[id] = (D[id] || 0) + q;
        if (depth > 0) { reserve[id] = (reserve[id] || 0) + q; addBy(id, q); }
        if (id[0] === 'o') return;
        const it = item(id);
        for (const x in it.inp) {
          const req = q * it.inp[x];
          const av = Math.max(0, stockOf(x) - (alloc[x] || 0));
          const use = Math.min(av, req);
          alloc[x] = (alloc[x] || 0) + use;
          reserve[x] = (reserve[x] || 0) + use; addBy(x, use);
          expand(x, req - use, depth + 1);
        }
      };
      expand(nd.id, nd.q, 0);
      nd.D = D; nd.reason = reason; nd.before = before;
    });
    S.chainRes = reserve; S.chainBy = chainBy;
    // 3. Platzbudget: freien Platz im Verhältnis des Bedarfs auf die Erze verteilen, Puffer frei halten
    const cap = capacity(), used = invCount(), buffer = Math.max(3, Math.ceil(cap * 0.05));
    const oreNeed = {};
    needs.forEach(nd => { for (const x in nd.D) if (x[0] === 'o' && !actReq(actOf(x))) oreNeed[x] = (oreNeed[x] || 0) + nd.D[x]; });
    let other = 0; for (const x in S.inv) if (!(x in oreNeed) && !isRes(x)) other += S.inv[x];
    const rawSpace = Math.max(0, cap - buffer - other);
    // erst Aufträge + Vorrat: sie bekommen den Platz, den sie brauchen; 💰 nur das, was danach übrig ist
    const hiOre = {};
    needs.forEach(nd => { if (nd.goal === -1) return; for (const x in nd.D) if (x[0] === 'o' && !actReq(actOf(x)) && !(nd.goal === -2 && x === nd.id)) hiOre[x] = (hiOre[x] || 0) + nd.D[x]; });
    const sumH = Object.values(hiOre).reduce((a, b) => a + b, 0) || 1;
    const budget = {};
    let hiUsed = 0;
    for (const x in hiOre) { budget[x] = Math.max(2, Math.min(Math.floor(rawSpace * hiOre[x] / sumH), (S.inv[x] || 0) + hiOre[x])); hiUsed += budget[x]; }
    const tight = used >= cap - buffer;
    const hiBlocked = tight || Object.keys(hiOre).some(x => (S.inv[x] || 0) >= budget[x]);
    const sellNd = needs.find(nd => nd.goal === -1);
    if (sellNd) {
      const so = Object.keys(sellNd.D).filter(x => x[0] === 'o' && !(x in hiOre) && !actReq(actOf(x)));
      const left = Math.max(0, rawSpace - hiUsed), sumS = so.reduce((a, x) => a + sellNd.D[x], 0) || 1;
      so.forEach(x => { budget[x] = Math.floor(left * sellNd.D[x] / sumS); });
      sellNd.paused = hiBlocked && Object.keys(hiOre).length > 0;
    }
    S.mgrInfo = { used, cap, budget };
    needs.forEach(nd => {
      const freeOk = id => { if (id[0] === 'o') return true; const it = item(id); for (const x in it.inp) if ((S.inv[x] || 0) - (nd.before[x] || 0) < it.inp[x]) return false; return true; };
      const all = Object.keys(nd.D).filter(id => nd.D[id] > 0 && !actReq(actOf(id)));
      const crafts = all.filter(id => id[0] !== 'o' && freeOk(id));
      // Erze nach Füllstand ihres Budgets: das knappste zuerst – so kommen die Zutaten im richtigen Verhältnis
      const ores = tight ? [] : all.filter(id => id[0] === 'o' && ((nd.goal === -2 && id === nd.id) || (S.inv[id] || 0) < budget[id]))   // Taverne: das verlangte Erz zählt Abbau, nicht Bestand
        .sort((a, b) => (S.inv[a] || 0) / budget[a] - (S.inv[b] || 0) / budget[b]);
      nd.tasks = nd.paused ? [] : crafts.concat(ores);
      nd.spaceWait = !nd.tasks.length && all.some(id => id[0] === 'o') && all.filter(id => id[0] === 'o').every(id => (S.inv[id] || 0) >= budget[id]);
    });
    // 4. Gehilfen zuteilen
    const lvlIn = (h, cat) => hLevel((h.hx && h.hx[cat]) || 0).L;
    const fits = (h, id) => hasFach(h, CAT[actOf(id).type]);
    const areaOk = (h, nd) => !h.einsatz || h.einsatz === 'alles' || nd.area === 'any' || h.einsatz === nd.area;
    const count = {}, free = [];
    managed.forEach(h => {
      const usesHeld = h.act && h.act.type !== 'mine' && Object.entries(item(P(h.act.type) + h.act.i).inp || {}).some(([x, q]) => (S.inv[x] || 0) - (held[x] || 0) < q);
      const locked = h.act && !h.fin && !h.block && h.prog > 0 && !usesHeld;   // mitten in der Arbeit: nicht anfassen (außer er würde Ware eines Ziels verbrauchen)
      if (locked) { const cid = P(h.act.type) + h.act.i; count[cid] = (count[cid] || 0) + 1; return; }
      free.push(h);
    });
    const take = (id, pool) => {
      const cat = CAT[actOf(id).type];
      let best = null, bl = -1;
      pool.forEach(h => {
        if (!free.includes(h) || !fits(h, id)) return;
        let L = lvlIn(h, cat);
        if (h.act && P(h.act.type) + h.act.i === id) L += 0.5;
        if (h.fach === cat || h.fach2 === cat) L += 0.25;
        if (fach2On(h)) { const o = h.fach === cat ? h.fach2 : h.fach; if (lvlIn(h, o) > lvlIn(h, cat)) L -= 0.6; }   // lieber im stärkeren Fach
        if (L > bl) { bl = L; best = h; }
      });
      if (!best) return false;
      free.splice(free.indexOf(best), 1);
      count[id] = (count[id] || 0) + 1;
      assignTo(best, actOf(id));
      return true;
    };
    // Reihenfolge: 📋 Aufträge → 💍 Schleifen → 📦 Lagervorrat → 💰 Herstellen & verkaufen
    const isOrdNd = nd => nd.goal === -2 || (nd.goal >= 0 && S.goals[nd.goal] && isOrder(S.goals[nd.goal]));
    const runPasses = list => {
    // a) im eigenen Einsatzbereich: jeder Auftrag einen Gehilfen, nach Priorität
    list.forEach(nd => nd.tasks.forEach(id => { if (!count[id] && free.length) take(id, free.filter(h => areaOk(h, nd))); }));
    // b) im eigenen Bereich verstärken (ab 10 Stück pro Kopf)
    let guard = 0;
    while (free.length && guard++ < 20) {
      let done = false;
      for (const nd of list) {
        for (const id of nd.tasks) if (nd.D[id] / ((count[id] || 0) + 1) >= 10 && take(id, free.filter(h => areaOk(h, nd)))) { done = true; break; }
        if (done) break;
      }
      if (!done) break;
    }
    // c) nichts im eigenen Bereich: woanders aushelfen, nach eigenen stärksten Tätigkeiten
    free.slice().forEach(h => {
      if (!free.includes(h)) return;
      const cats = ['abbau', 'schmelzen', 'schmieden', 'schleifen'].filter(c => hasFach(h, c)).sort((a, b) => lvlIn(h, b) - lvlIn(h, a));
      for (const c of cats) {
        let found = null;
        for (const nd of list) { found = nd.tasks.find(id => CAT[actOf(id).type] === c && !count[id]); if (found) break; }
        if (!found) for (const nd of list) { found = nd.tasks.find(id => CAT[actOf(id).type] === c && nd.D[id] / ((count[id] || 0) + 1) >= 10); if (found) break; }
        if (found && take(found, [h])) return;
      }
    });
    };
    runPasses(needs.filter(nd => nd.goal === -2));   // 🍺 Taverne zuerst (zeitlich begrenzt)
    // 🆘 Notfall: reichen die passenden Gehilfen nicht für die Restzeit, helfen fachfremde aus (so wenige wie nötig)
    managed.forEach(h => { h.aushilfe = false; });
    let tavShort = false, aushilfen = 0;
    const tnd = needs.find(x => x.goal === -2);
    if (tnd && tnd.tasks.length) {
      const ta = S.tav.active, left = Math.max(1, ta.mins * 60 - (S.stats.played - ta.start));
      let W = 0; for (const x in tnd.D) W += tnd.D[x] * duration(actOf(x), 0);
      const onTav = () => managed.filter(h => h.act && tnd.D[P(h.act.type) + h.act.i] > 0 && !free.includes(h)).length + (jumpOn ? 1 : 0);
      const want = Math.ceil(W / (left * 0.9));
      let have = onTav();
      if (have < want) {
        const cands = free.filter(h => areaOk(h, tnd));
        while (have < want && cands.length) {
          const id = tnd.tasks.slice().sort((a, b) => tnd.D[b] / ((count[b] || 0) + 1) - tnd.D[a] / ((count[a] || 0) + 1))[0];
          const cat = CAT[actOf(id).type];
          cands.sort((a, b) => (fits(b, id) - fits(a, id)) || (lvlIn(b, cat) - lvlIn(a, cat)));
          const h = cands.shift();
          if (!fits(h, id)) { h.aushilfe = true; aushilfen++; }
          free.splice(free.indexOf(h), 1); count[id] = (count[id] || 0) + 1; assignTo(h, actOf(id));
          have++;
        }
      }
      tavShort = have < want;
    }
    // Aushilfen markieren (auch wenn sie gerade mitten in der Arbeit sind)
    aushilfen = 0;
    managed.forEach(h => { h.aushilfe = !!(tnd && h.act && tnd.D[P(h.act.type) + h.act.i] > 0 && !hasFach(h, CAT[h.act.type])); if (h.aushilfe) aushilfen++; });
    runPasses(needs.filter(nd => nd.goal !== -2 && isOrdNd(nd)));
    // 💍 Schleifen lassen: pro Rohstein in der Truhe höchstens ein Gehilfe
    let cutN = 0;
    if (S.autoCut) {
      const busy = {};
      managed.forEach(x => { if (!free.includes(x) && x.act && x.act.type === 'cut') { busy[x.act.i] = (busy[x.act.i] || 0) + 1; cutN++; } });
      free.slice().forEach(h => {
        if (!hasFach(h, 'schleifen')) return;
        if (h.einsatz && h.einsatz !== 'alles' && h.einsatz !== 'lager') return;
        const g = FINDS.filter(f => f.kind === 'gem' && S.cutSel && S.cutSel[f.id] && (S.truhe[f.id] || 0) > (busy[+f.id.slice(1)] || 0) && !actReq({ type: 'cut', i: +f.id.slice(1) })).pop();
        if (!g) return;
        const i = +g.id.slice(1);
        busy[i] = (busy[i] || 0) + 1; cutN++;
        free.splice(free.indexOf(h), 1);
        assignTo(h, { type: 'cut', i }); h.wait = false;
      });
      const any = FINDS.some(f => f.kind === 'gem' && S.cutSel && S.cutSel[f.id] && (S.truhe[f.id] || 0) > 0);
      S.cutInfo = cutN ? 'in Arbeit (' + cutN + (cutN === 1 ? ' Gehilfe)' : ' Gehilfen)') : !any ? 'keine ausgewählten Rohsteine in der Truhe' : managed.length ? 'wartet – Aufträge haben Vorrang' : 'wartet – kein Gehilfe mit Einsatzbereich';
    } else S.cutInfo = '';
    runPasses(needs.filter(nd => !isOrdNd(nd)));
    // d) Rest: nur wenn gar nichts zu tun ist, baut ein Hauer/Springer das beste Erz ab – sonst warten (Platz sparen)
    free.forEach(h => {
      const canMine = hasFach(h, 'abbau');
      if (!needs.length && canMine && S.autoBest && used < cap - buffer) { assignTo(h, { type: 'mine', i: bestOre() }); return; }
      h.waitWhy = needs.length ? (tight ? 'wartet – Rucksack fast voll' : 'wartet auf Material') : 'wartet – nichts zu tun';
      if (h.act) { h.act = null; h.prog = 0; bump(); }
      h.wait = true;
    });
    // Status je Lagerziel
    S.goals.forEach((g, gi) => {
      const nd = needs.find(x => x.goal === gi);
      if (g.off) g.info = 'inaktiv – kein Platz';
      else if (g.ready) g.info = '✓ fertig – reserviert';
      else if (!nd) g.info = stockOf(g.id) >= goalN(g) ? (isOrder(g) ? '✓ genug für den Auftrag' : '✓ voll') : 'ruht – über der Nachfüllgrenze';
      else {
        const n = managed.filter(h => h.act && nd.D[P(h.act.type) + h.act.i] > 0).length;
        g.info = n ? 'in Arbeit (' + n + (n === 1 ? ' Gehilfe)' : ' Gehilfen)') : !nd.tasks.length && nd.reason ? 'geht gerade nicht: ' + nd.reason : !nd.tasks.length && (tight || nd.spaceWait) ? 'wartet – kein Platz im Rucksack' + (S.goals.some(x => x.ready) ? ' (fertige Aufträge abgeben)' : '') : nd.tasks.length ? 'wartet – höheres Ziel hat Vorrang' : waitWhyNd(nd);
      }
    });
    // 🧔 Springer: du hilfst bei der Taverne-Aufgabe und machst den Schritt, der gerade am meisten fehlt
    const tn = needs.find(x => x.goal === -2);
    if (tn) {
      const n = managed.filter(h => h.act && tn.D[P(h.act.type) + h.act.i] > 0).length;
      const nf = n - aushilfen;
      S.tavInfo = (tavShort ? '⚠️ wird knapp – reicht wohl nicht mehr · ' : '') + (n ? 'in Arbeit (' + (nf > 0 ? nf + (nf === 1 ? ' Gehilfe' : ' Gehilfen') : '') + (jumpOn ? (nf > 0 ? ' + du' : 'du') : '') + (aushilfen ? ' + ' + aushilfen + (aushilfen === 1 ? ' Aushilfe' : ' Aushilfen') : '') + ')' : jumpOn ? 'in Arbeit (du)' : !tn.tasks.length && tn.reason ? 'geht gerade nicht: ' + tn.reason : managed.length ? waitWhyNd(tn) : 'wartet – kein Gehilfe mit Einsatzbereich');
    } else S.tavInfo = '';
    if (jumpOn && tn) {
      const me = S.slots[0];
      if (!S.jumping) { S.jumping = true; S.tavPrev = me.act ? { type: me.act.type, i: me.act.i } : null; me.fin = true; }
      const cur = me.act && tn.D[P(me.act.type) + me.act.i] > 0 && tn.tasks.includes(P(me.act.type) + me.act.i) ? P(me.act.type) + me.act.i : null;
      if (!(cur && me.prog > 0 && !me.block)) {
        let pickId = tn.tasks.find(id => !count[id]);
        if (!pickId && tn.tasks.length) pickId = tn.tasks.slice().sort((a, b) => tn.D[b] / ((count[b] || 0) + 1) - tn.D[a] / ((count[a] || 0) + 1))[0];
        if (!pickId) pickId = tn.id;   // nichts möglich: am Ziel warten (zeigt, was fehlt)
        const a = actOf(pickId);
        if (!me.act || me.act.type !== a.type || me.act.i !== a.i) { me.act = { type: a.type, i: a.i }; me.prog = 0; me.block = ''; me.follow = false; bump(); }
      }
      me.fin = false;
    }
    if (S.sellGoal) {
      const nd = needs.find(x => x.goal === -1);
      const n = nd ? managed.filter(h => { if (!h.act) return false; const id = P(h.act.type) + h.act.i; return nd.D[id] > 0 && !needs.some(o => o !== nd && o.D[id] > 0); }).length : 0;
      S.sellGoal.info = !nd ? '' : nd.paused ? 'pausiert – Aufträge brauchen den Platz' : n ? 'in Arbeit (' + n + (n === 1 ? ' Gehilfe)' : ' Gehilfen)') : !nd.tasks.length && nd.reason ? 'geht gerade nicht: ' + nd.reason : !nd.tasks.length && tight ? 'wartet – Rucksack fast voll' : managed.length ? 'wartet – Aufträge und Vorrat haben Vorrang' : 'wartet – kein Gehilfe mit Einsatzbereich';
    }
    managed.forEach(h => { h.fin = false; });
  }
  const fach2On = h => !!(h.fach2 && h.fach && h.fach !== 'all' && researched('zweitfach'));
  const hasFach = (h, c) => !h.fach || h.fach === 'all' || h.fach === c || (fach2On(h) && h.fach2 === c);
  /* ---------- ⚱️ Ahnenerbe: Prestige & Talentbaum ---------- */
  const TALENTS = [
    { key: 'wurzel', path: 'R', tier: 0, max: 1, cost: 0, n: 'Erbe der Ahnen', d: 'Kommt mit dem ersten Ahnenerbe von selbst. Öffnet den Talentbaum, und jeder Durchlauf startet mit 5.000 Gold.' },
    { key: 'ahnenhacke', path: 'A', tier: 1, max: 3, cost: 1, n: 'Ahnenhacke', d: '+8 % Abbautempo je Rang' },
    { key: 'erbwissen', path: 'A', tier: 1, max: 3, cost: 1, n: 'Erbwissen', d: '+10 % alle EP je Rang' },
    { key: 'startbeutel', path: 'A', tier: 2, max: 2, cost: 2, n: 'Startbeutel', d: 'Start mit 10.000 Gold (Rang 2: 50.000)' },
    { key: 'altwissen', path: 'A', tier: 2, max: 1, cost: 2, n: 'Altes Wissen', d: 'Forschungen 25 % schneller' },
    { key: 'ahnenlampe', path: 'A', tier: 3, max: 1, cost: 3, n: 'Ahnenlampe', d: 'Lampen (neue Sohlen) 30 % günstiger' },
    { key: 'ahnenpfad', path: 'A', tier: 4, max: 1, cost: 5, n: '⭐ Ahnenpfad', d: 'Bergbau-EP ×1,5 bis Stufe 90' },
    { key: 'tiefeehre', path: 'B', tier: 1, max: 2, cost: 1, n: 'Tiefe Ehre', d: 'Jedes weitere Siegel braucht 10 % weniger Bergbau-EP (Rang 2: 20 %)' },
    { key: 'meisterzeichen', path: 'B', tier: 1, max: 1, cost: 1, n: 'Meisterzeichen', d: '+1 Siegel je anderer Fähigkeit ab Stufe 90' },
    { key: 'wochenehre', path: 'B', tier: 2, max: 1, cost: 2, n: 'Wochenehre', d: '+1 Siegel je fertigem Großauftrag im Durchlauf (max. 3)' },
    { key: 'sammlerglueck', path: 'B', tier: 2, max: 1, cost: 2, n: 'Sammlerglück', d: '+1 Siegel je 10 neuen Sammelbuch-Einträgen im Durchlauf' },
    { key: 'zunftruhm', path: 'B', tier: 3, max: 1, cost: 3, n: 'Zunftruhm', d: '+1 Siegel, wenn das Zunfthaus Stufe 3 hat' },
    { key: 'ahnenkrone', path: 'B', tier: 4, max: 1, cost: 5, n: '⭐ Ahnenkrone', d: 'Alle Siegel ×1,25' },
    { key: 'erbgehilfe', path: 'V', tier: 0, max: 2, cost: 3, need: 8, n: 'Erbgehilfe', d: 'Start mit 1 Gehilfen (Rang 2: 2 Gehilfen)' },
    { key: 'erbbuch', path: 'V', tier: 0, max: 2, cost: 3, need: 15, n: 'Erbbuch', d: '+1 Auftragsplatz und +1 Vorratsplatz je Rang' },
    { key: 'ahnenhalle', path: 'V', tier: 0, max: 1, cost: 4, need: 25, n: 'Ahnenhalle', d: 'Die Zwergenhalle muss nicht neu erforscht werden' },
  ];
  const TIER_NEED = [0, 0, 3, 6, 10];   // so viele Siegel im Pfad ausgegeben, damit die Stufe aufgeht
  const tal = k => (S && S.ahn && S.ahn.tal[k]) || 0;
  const spentIn = path => TALENTS.filter(t => t.path === path).reduce((a, t) => a + tal(t.key) * t.cost, 0);
  const spentAll = () => TALENTS.reduce((a, t) => a + tal(t.key) * t.cost, 0);
  const totalLvlOf = id => { const L = sk(id); return L.lvl + L.m; };
  const seenCount = () => Object.keys(S.seen).length;
  // Siegel, die ein Prestige jetzt bringen würde (mit Aufschlüsselung)
  function ahnPoints() {
    const pl = set('prestigeStufe'), L = totalLvlOf('bergbau'), parts = [];
    if (L < pl) return { total: 0, parts, ok: false, need: pl, L };
    const ep = sigEP(), base = epAtLvl(pl), xp = S.xp.bergbau || 0;
    const extra = Math.floor(Math.max(0, xp - base) / ep);
    let p = 1 + extra; parts.push(['Bergbau ' + L, p]);
    if (tal('meisterzeichen')) { const n = SKILLS.filter(x => x.id !== 'bergbau' && totalLvlOf(x.id) >= 90).length; if (n) { p += n; parts.push(['Meisterzeichen', n]); } }
    if (tal('wochenehre')) { const n = Math.min(3, S.ahn.run.weeks || 0); if (n) { p += n; parts.push(['Wochenehre', n]); } }
    if (tal('sammlerglueck')) { const n = Math.floor(Math.max(0, seenCount() - (S.ahn.run.seen0 || 0)) / 10); if (n) { p += n; parts.push(['Sammlerglück', n]); } }
    if (tal('zunftruhm') && (S.hall.zunft || 0) >= 3) { p += 1; parts.push(['Zunftruhm', 1]); }
    if (tal('ahnenkrone')) { const q = Math.floor(p * 1.25); parts.push(['Ahnenkrone ×1,25', q - p]); p = q; }
    return { total: p, parts, ok: true, need: pl, L };
  }
  // EP, ab denen die Prestige-Stufe erreicht ist, und EP je weiterem Siegel
  function epAtLvl(L) { return XP_TABLE[Math.min(99, Math.max(1, L))] * set('epBedarf'); }
  function sigEP() { return Math.max(1, epAtLvl(set('prestigeStufe')) * Math.max(0.01, set('prestigeEP')) * (1 - 0.1 * tal('tiefeehre'))); }
  function nextSigEP() {
    const base = epAtLvl(set('prestigeStufe')), xp = S.xp.bergbau || 0, ep = sigEP();
    if (xp < base) return { left: base - xp, per: ep, first: true };
    const done = Math.floor((xp - base) / ep);
    return { left: base + (done + 1) * ep - xp, per: ep, first: false, pct: ((xp - base) - done * ep) / ep };
  }
  function talentState(key) {
    const t = TALENTS.find(x => x.key === key), r = tal(key);
    let why = '';
    if (r >= t.max) why = 'max';
    else if (t.path === 'R' && !S.ahn.runs) why = 'Kommt mit dem ersten Ahnenerbe';
    else if (t.path !== 'R' && !tal('wurzel')) why = 'Braucht „Erbe der Ahnen“';
    else if ((t.path === 'A' || t.path === 'B') && S.ahn.path && S.ahn.path !== t.path) why = 'Anderer Pfad gewählt';
    else if ((t.path === 'A' || t.path === 'B') && spentIn(t.path) < TIER_NEED[t.tier]) why = 'Braucht ' + TIER_NEED[t.tier] + ' Siegel in diesem Pfad';
    else if (t.path === 'V' && spentAll() < t.need) why = 'Braucht ' + t.need + ' ausgegebene Siegel';
    else if (S.ahn.siegel < t.cost) why = 'Braucht ' + t.cost + ' Siegel';
    return { t, r, why };
  }
  function learnTalent(key) {
    const st = talentState(key); if (st.why) return st.why === 'max' ? 'Schon voll' : st.why;
    S.ahn.siegel -= st.t.cost; S.ahn.tal[key] = st.r + 1;
    if (st.t.path === 'A' || st.t.path === 'B') S.ahn.path = st.t.path;
    bump(); return '';
  }
  function respec() {
    if (!S.ahn.path) return 'Noch kein Pfad gewählt';
    if (S.ahn.respec === S.ahn.runs) return 'Umschulung in diesem Durchlauf schon benutzt';
    const p = S.ahn.path, sp = spentIn(p);
    TALENTS.forEach(t => { if (t.path === p) delete S.ahn.tal[t.key]; });
    S.ahn.siegel += Math.floor(sp * (1 - Math.min(1, Math.max(0, set('umschulVerlust')))));
    S.ahn.path = null; S.ahn.respec = S.ahn.runs; bump(); return '';
  }
  // Prestige: alles zurück außer Statistik, Sammelbuch, Wochenauswertung, Einstellungen, Ahnenerbe und geschützter Ausrüstung
  function prestige(keep) {
    const pt = ahnPoints(); if (!pt.ok) return 'Braucht Bergbau ' + pt.need;
    keep = (keep || []).filter(k => !S.ahn.perm[k]).slice(0, 2);
    const A = S.ahn, eq = {};
    EQ_SLOTS.forEach(([slot]) => {
      const chosen = keep.includes(slot);
      if (!A.perm[slot]) { A.streak[slot] = chosen ? (A.streak[slot] || 0) + 1 : 0; if (A.streak[slot] >= 3) A.perm[slot] = true; }
      if (chosen || A.perm[slot]) eq[slot] = S.equip[slot];
    });
    A.history.push({ at: Date.now(), siegel: pt.total, berg: pt.L, path: A.path });
    A.siegel += pt.total; A.runs++; A.tal.wurzel = 1; A.wurzelFree = true;
    const old = S, N = fresh();
    N.ahn = A; N.stats = old.stats; N.seen = old.seen; N.weekHist = old.weekHist; N.settings = old.settings; N.ui = old.ui; N.intro = true;
    N.ahn.run = { weeks: 0, seen0: Object.keys(old.seen).length };
    for (const s in eq) N.equip[s] = eq[s];
    S = N;   // Meisterschaft fängt neu an (Sammelbuch-Zahlen bleiben)
    if (tal('startbeutel')) S.gold = tal('startbeutel') >= 2 ? 50000 : 10000;
    if (tal('wurzel')) S.gold += 5000;
    for (let i = 0; i < tal('erbgehilfe'); i++) { S.up.gehilfen++; S.slots.push({ hx: { abbau: 0, schmelzen: 0, schmieden: 0 }, name: helperName(S.up.gehilfen - 1), act: { type: 'mine', i: 0 }, prog: 0, block: '', follow: true, einsatz: 'frei' }); }
    if (tal('ahnenhalle')) S.research.done.zwergenhalle = true;
    S.last = Date.now(); migrate(); checkOrders(); save(); bump();
    return '';
  }
  // eine Fahrt: mindestens transMin Sekunden, dafür entsprechend mehr Stück
  function transTrip() {
    const p = transPer(); if (!p) return null;
    const dur = Math.max(p, Math.max(0.1, set('transMin')));
    return { dur, exact: dur / p, amt: Math.max(1, Math.round(dur / p)) };
  }
  // Wartegrund: liegen Zutaten im Lagerhaus statt im Rucksack?
  function lagerHint(id, q) {
    if (!hallLv('lager') || !q) return '';
    const gr = chain(id, q, false).gross; delete gr[id];
    const l = Object.keys(gr).filter(x => (S.lager[x] || 0) > 0 && (S.inv[x] || 0) < gr[x]).slice(0, 3);
    if (!l.length) return '';
    return 'Zutaten liegen im Lagerhaus (' + l.map(x => Math.round(S.lager[x]).toLocaleString('de-DE') + '× ' + item(x).name).join(', ') + ')' + (S.amFetch === false ? ' · Aus dem Lager holen ist aus' : '');
  }
  function waitWhyNd(nd) { const lh = lagerHint(nd.id, nd.q); return lh ? 'wartet – ' + lh : 'wartet auf Zutaten'; }
  // Holzfäller / Fischer
  const resCap = r => { const L = hallLv(RES[r].key); return L ? Math.round(200 * Math.pow(1.5, L - 1)) : 0; };
  const resStock = r => { let n = 0; for (const id in S.inv) if (id[0] === RES[r].pre) n += S.inv[id]; return n; };
  const resLv = r => hLevel((S.res && S.res[r] && S.res[r].xp) || 0).L;
  function resPick(r) {
    const R = RES[r], st = S.res[r], L = resLv(r);
    if (st.sel != null && R.list[st.sel] && R.list[st.sel].lvl <= L) return st.sel;
    let b = 0; R.list.forEach((x, i) => { if (x.lvl <= L) b = i; }); return b;
  }
  const resDur = (r, i) => RES[r].list[i].t / (set(RES[r].tempo) * set('tempo') * (1 + 0.01 * resLv(r)) * (1 + set('gebBonus') * (hallLv(RES[r].key) - 1)));
  function tickRes(r, dt) {
    if (!hallLv(RES[r].key)) return;
    S.res = S.res || {}; const st = S.res[r] = S.res[r] || { xp: 0, prog: 0, sel: null };
    if (resStock(r) >= resCap(r)) { st.full = true; return; }
    st.full = false;
    const i = resPick(r), d = resDur(r, i);
    st.prog += dt;
    while (st.prog >= d) {
      st.prog -= d;
      const id = RES[r].pre + i; if (!S.inv[id]) { S.inv[id] = 0; bump(); }
      S.inv[id]++; if (S.seen[id] == null) { S.seen[id] = 0; bump(); } S.seen[id]++;
      const L0 = resLv(r); st.xp += RES[r].list[i].xp; if (resLv(r) > L0) { bump(); if (!REC) hooks.resUp(r, resLv(r)); }
      const ta = S.tav && S.tav.active; if (ta && ta.type === 'fish' && r === 'fisch' && ta.i === i) ta.cnt++;
      if (resStock(r) >= resCap(r)) { st.prog = 0; break; }
    }
  }
  // Proviant: Gehilfen essen Fisch aus der Fischerei → Bonus (Tempo ODER Gehilfen-EP)
  const provOn = m => !!(S.prov && S.prov.fed && S.prov.mode === m);
  function tickProv(dt) {
    S.prov = S.prov || { mode: 'tempo', at: 0, sat: 0, fed: false };
    const helpers = S.slots.length - 1;
    if (!helpers || !hallLv('fischerei')) { S.prov.fed = false; return; }
    S.prov.sat -= dt * helpers;
    if (S.prov.sat <= 0) {
      let fid = null; for (let i = 0; i < FISH.length; i++) if ((S.inv['p' + i] || 0) > 0) { fid = 'p' + i; break; }
      if (fid) { S.inv[fid]--; if (S.inv[fid] <= 0) delete S.inv[fid]; S.prov.sat += 1200 * (1 + 0.25 * +fid.slice(1)); }
      else S.prov.sat = 0;
    }
    const was = S.prov.fed; S.prov.fed = S.prov.sat > 0; if (was !== S.prov.fed) bump();
  }
  function provSwitch(mode) {
    S.prov = S.prov || { mode: 'tempo', at: 0, sat: 0, fed: false };
    if (S.prov.mode === mode) return '';
    const wait = S.prov.at + set('provUmschaltH') * 3600000 - Date.now();
    if (wait > 0) return 'Umschalten erst in ' + fmtTime(wait / 1000) + ' wieder möglich';
    S.prov.mode = mode; S.prov.at = Date.now(); bump(); return '';
  }
  function setSell(id) { if (!researched('lagerverwalter')) return 'Braucht Forschung Lagerverwalter'; S.sellGoal = id ? { id } : null; bump(); return ''; }
  // Springer beenden: zurück zur vorherigen Arbeit bzw. Schichtplan
  function endJump() {
    S.jumping = false;
    const me = S.slots[0], p = S.tavPrev; S.tavPrev = null;
    if (qActive() && !S.qDone) { qSync(); return; }
    me.act = p ? { type: p.type, i: p.i } : null; me.prog = 0; me.block = ''; bump();
  }
  function assignTo(h, a) {
    h.wait = false;
    if (h.act && h.act.type === a.type && h.act.i === a.i) return;
    h.act = { type: a.type, i: a.i }; h.prog = 0; h.block = ''; bump();
  }

  function tick(dt) {
    S.stats.played += dt;
    vorarbeiter();
    tickResearch(dt);
    S.work.t += dt;
    if (S.work.t >= 600) { const r = S.work.done * 3600 / S.work.t; S.work.rate = S.work.rate ? S.work.rate * 0.85 + r * 0.15 : r; S.work.t = 0; S.work.done = 0; }
    tickBuild(dt);
    tickRes('holz', dt); tickRes('fisch', dt); tickProv(dt);
    tickTav();
    manager(dt);
    qSync();
    tickAmTrip(dt);
    auftragsmeister(dt);
    if (S.trip) tickTrip(dt);
    else if (qActive() && !S.qDone) qCur().sec += dt;
    S.slots.forEach((sl, i) => { if (i === 0 && S.trip) return; tickSlot(sl, i, dt); });
    qCheck();
    const tf = transTrip();
    if (tf && S.autoSell) {
      S.tT = Math.min(S.tT, tf.dur) + dt * set('tempo');
      let g = 0;
      while (S.tT >= tf.dur && g++ < 10000) {
        const want = tf.exact + (S.tFrac || 0), n = Math.floor(want + 1e-9); S.tFrac = want - n;
        let sold = 0; for (let k = 0; k < n; k++) { if (!sellOneAuto()) break; sold++; }
        if (!sold) { S.tT = tf.dur; break; }
        S.tT -= tf.dur;
      }
    }
  }

  function allStuck() { return !S.trip && S.slots.every(sl => sl.block); }

  function simulate(sec) {
    REC = { xp: {}, lv: {}, items: {}, finds: {}, mast: {}, lost: {}, gold: 0, sec, stuckAt: null, gold0: S.gold };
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
  // Arbeitszeit für 1 Stück inkl. aller Zutaten (in Sekunden, wie du sie selbst brauchst)
  function workSec(id, d = 0) {
    if (d > 8) return 0;
    let t = duration(actOf(id), 0);
    if (id[0] !== 'o') { const it = item(id); for (const x in it.inp) t += it.inp[x] * workSec(x, d + 1); }
    return Math.max(0.5, t);
  }
  // gemessene Leistung: Arbeitssekunden pro Stunde (alle Zwerge zusammen); vorher geschätzt
  const workRate = () => (S.work && S.work.rate > 0) ? Math.max(S.work.rate, 1800) : S.slots.length * 3600 * 0.6;
  function genOrders(date, count, taken) {
    count = count || dailyCount();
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
    const second = wares.length && (!bars.length || r() < 0.5) ? top(wares) : bars.length ? top(bars) : top(ores);
    const old = [];
    for (let i = 0; i <= Math.max(0, b - 2); i++) {
      old.push('o' + i);
      if (!ore(i).noBar && !actReq({ type: 'smelt', i })) old.push('b' + i);
    }
    const cats = [top(ores), second, old];
    while (cats.length < count) cats.push(cats.length % 2 ? (bars.length ? bars.slice(-4) : top(ores)) : ores.slice(-4));
    const used = {}, list = [];
    (taken || []).forEach(id => { used[id] = 1; });
    const lim = Math.max(3, Math.floor(capacity() * 0.75));
    const lo = set('tagMinMin'), hi = Math.max(lo, set('tagMinMax')), elo = set('tagEPMin'), ehi = Math.max(elo, set('tagEPMax'));
    cats.forEach((c, k) => {
      let id = c[Math.floor(r() * c.length)];
      if (used[id]) id = c.find(x => !used[x]) || ores.concat(bars, wares).reverse().find(x => !used[x]) || id;
      used[id] = 1;
      const it = item(id);
      const isOld = k === 2;
      const mins = lo + r() * (hi - lo);
      const n = Math.max(3, Math.min(lim, Math.round(mins * 60 * workRate() / 3600 / workSec(id))));
      const mult = elo + r() * (ehi - elo);
      list.push({ id, n, gold: 0, xp: Math.round(it.xp * n * 0.8 * mult), mult: Math.round(mult * 10) / 10, skill: it.skill, done: false, k, old: isOld });
    });
    return { date, list, bonus: false };
  }
  /* ---------- Auftragsziele: Lagerziele, die direkt an einem Auftrag hängen ---------- */
  function shopEntry(key) {
    if (!key) return null;
    if (key.startsWith('hall_')) return hallEntry(key);
    if (key.startsWith('eq_')) {
      const slot = key.slice(3), e = S.equip[slot]; if (!e) return null;
      const rc = eqRecipe(slot, e.t + 1);
      return { key, title: rc.name, mats: rc.mats, price: 0, req: rc.req || rc.lamp };
    }
    return shopList().find(x => x.key === key) || null;
  }
  function goalN(g) {
    if (g.src === 'shop') {
      if (S.pendBuy[g.ref]) return 0;
      const e = shopEntry(g.ref); if (!e || e.maxed) return 0;
      const m = (e.mats || []).find(x => x[0] === g.id); return m ? m[1] : 0;
    }
    if (g.src === 'order') {
      const o = S.orders && S.orders.date === g.date && S.orders.list[g.ref];
      return o && !o.done && !o.pend ? o.n : 0;
    }
    if (g.src === 'week') {
      const w = S.weekly && S.weekly.week === g.week && !S.weekly.done && S.weekly.list[g.ref];
      return w ? Math.max(0, w.n - w.got - (w.pend || 0)) : 0;
    }
    return g.n;
  }
  function goalAlive(g) {
    if (g.src === 'shop') { if (S.pendBuy[g.ref]) return true; const e = shopEntry(g.ref); return !!(e && !e.maxed && (e.mats || []).some(x => x[0] === g.id)); }
    if (g.src === 'order') { const o = S.orders && S.orders.date === g.date && S.orders.list[g.ref]; return !!(o && !o.done); }
    if (g.src === 'week') { const w = S.weekly && S.weekly.week === g.week && !S.weekly.done && S.weekly.list[g.ref]; return !!(w && w.got < w.n); }
    return true;
  }
  function cleanGoals() {
    const before = S.goals.length;
    S.goals = S.goals.filter(goalAlive);
    if (S.goals.length !== before) bump();
  }
  // Bestellbuch: Materialien eines Händler-Eintrags auf die Lagerliste (ein Platz pro Material)
  function orderShop(key) {
    if (!researched('bestellbuch')) return 'Braucht Forschung Bestellbuch';
    if (S.goals.some(g => g.src === 'shop' && g.ref === key)) { S.goals = S.goals.filter(g => !(g.src === 'shop' && g.ref === key)); bump(); return 'removed'; }
    const e = shopEntry(key); if (!e || e.maxed || !(e.mats || []).length) return 'Keine Materialien nötig';
    const c = slotCheck(e.mats.length); if (c && c !== 'wait') return c;
    e.mats.forEach(([id]) => S.goals.push({ id, n: 0, src: 'shop', ref: key, title: e.title, auto: false, wait: c === 'wait' }));
    bump(); return c;
  }
  function shopReady(key) { const e = shopEntry(key); return !!(e && !e.maxed && (e.mats || []).every(([id, n]) => (S.inv[id] || 0) >= n)); }
  // Auftragsmeister-Reihenfolge: eine gemeinsame Liste aus Tagesaufträgen und Großauftrag-Posten
  function amQueue() {
    if (!Array.isArray(S.amOrd)) S.amOrd = [];
    const cur = [];
    if (S.orders) S.orders.list.forEach((o, k) => cur.push('o:' + S.orders.date + ':' + k));
    if (S.weekly && !S.weekly.done) S.weekly.list.forEach((w, k) => cur.push('w:' + S.weekly.week + ':' + k));
    const q = S.amOrd.filter(x => cur.includes(x));
    cur.forEach(x => {
      if (q.includes(x)) return;
      if (x[0] === 'o') { let p = -1; q.forEach((y, i) => { if (y[0] === 'o') p = i; }); q.splice(p + 1, 0, x); }   // neue Tagesaufträge vor die Großauftrag-Posten
      else q.push(x);
    });
    S.amOrd = q;
    return q;
  }
  // offene Einträge, die der Auftragsmeister übernimmt (in Reihenfolge)
  function amVisible() {
    return amQueue().map(x => { const p = x.split(':'); return { key: x, kind: p[0] === 'o' ? 'order' : 'week', k: +p[p.length - 1] }; }).filter(e => {
      if (e.kind === 'order') { const o = S.orders.list[e.k]; return !!(S.amDaily && o && !o.done); }
      const w = S.weekly.list[e.k]; return !!(S.weekly.am && !S.weekly.done && w && w.got < w.n);
    });
  }
  function amPos(kind, k) { const V = amVisible(); const i = V.findIndex(e => e.kind === kind && e.k === k); return i < 0 ? null : { n: i + 1, of: V.length, key: V[i].key }; }
  function amMove(key, dir) {
    const V = amVisible(), i = V.findIndex(e => e.key === key), j = i + dir;
    if (i < 0 || j < 0 || j >= V.length) return;
    const q = amQueue(), a = q.indexOf(V[i].key), b = q.indexOf(V[j].key);
    q[a] = V[j].key; q[b] = V[i].key; bump();
  }
  const findLink = (kind, k) => S.goals.findIndex(g => g.src === kind && g.ref === k && (kind === 'order' ? g.date === S.orders.date : g.week === S.weekly.week));
  function linkGoal(kind, k) {
    if (!researched('lagerverwalter')) return 'Braucht Forschung Lagerverwalter';
    const i = findLink(kind, k);
    if (i >= 0) { S.goals.splice(i, 1); bump(); return 'removed'; }
    const c = slotCheck(1); if (c && c !== 'wait') return c;
    const id = kind === 'order' ? S.orders.list[k].id : S.weekly.list[k].id;
    const g = { id, n: 0, src: kind, ref: k, wait: c === 'wait' };
    if (kind === 'order') g.date = S.orders.date; else g.week = S.weekly.week;
    if (!goalAlive(g)) return 'Auftrag ist schon erledigt';
    let pos = 0; S.goals.forEach((x, i) => { if (x.src) pos = i + 1; });   // unter das zuletzt hinzugefügte Auftragsziel
    S.goals.splice(pos, 0, g); bump();
    return c;
  }
  function checkOrders() {
    const t = todayStr();
    if (!S.orders || S.orders.date !== t) { S.orders = genOrders(t); bump(); }
    else if (S.orders.list.length < dailyCount()) extendOrders();
    if (hallLv('taverne')) tavOffers();
    if (S.goals && S.goals.some(g => g.src)) cleanGoals();
    const wk = weekKey();
    if (!S.weekly || S.weekly.week !== wk) {
      const am = S.weekly ? S.weekly.am : false;
      if (S.weekly) {
        const W = S.weekly;
        S.weekHist.unshift({ week: W.week, list: W.list.map(x => ({ id: x.id, n: x.n, got: x.got })), done: W.done, doneAt: W.doneAt || null, gold: W.gold });
        if (S.weekHist.length > 52) S.weekHist.length = 52;
      }
      S.weekly = genWeekly(wk); S.weekly.am = am; bump();
    }
  }

  /* ---------- Großauftrag der Woche ---------- */
  function weekStart(d = new Date()) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
  function weekKey() { return todayStr(weekStart()); }
  function weekLeft() { const e = weekStart(); e.setDate(e.getDate() + 7); return Math.max(0, (e - new Date()) / 1000); }
  function genWeekly(week) {
    const r = rng(week + 'zunftwoche');
    const b = bestOre();
    const ores = [], bars = [], wares = [];
    for (let i = 0; i <= b; i++) {
      ores.push('o' + i);
      if (!ore(i).noBar) {
        if (!actReq({ type: 'smelt', i })) bars.push('b' + i);
        if (!actReq({ type: 'smith', i })) wares.push('w' + i);
      }
    }
    const top = arr => arr.slice(-3);
    const old = ores.slice(0, Math.max(1, ores.length - 2)).concat(bars.slice(0, Math.max(0, bars.length - 2)));
    const second = wares.length && (!bars.length || r() < 0.5) ? top(wares) : bars.length ? top(bars) : null;
    const cats = [top(ores)];
    if (second) cats.push(second);
    cats.push(old);
    const used = {}, list = [];
    const per = set('wochenStunden') * workRate() / Math.min(3, cats.length);   // Arbeitssekunden pro Ware
    cats.slice(0, 3).forEach(c => {
      let id = c[Math.floor(r() * c.length)];
      if (used[id]) id = c.find(x => !used[x]) || id;
      if (used[id]) return;
      used[id] = 1;
      const it = item(id);
      const n = Math.round(per * (0.85 + r() * 0.3) / workSec(id));
      list.push({ id, n: Math.max(10, n), got: 0 });
    });
    const W = { week, list, done: false, am: false, mods: 0, mul: 1 };
    weekReward(W);
    return W;
  }
  // Abgeben: 🔒 gilt nur fürs Verkaufen, der Mindestbestand bleibt immer im Rucksack
  const giveable = id => Math.max(0, (S.inv[id] || 0) - (S.minKeep[id] || 0));
  function weekLoadable(k) {
    const W = S.weekly, w = W && W.list[k];
    if (!w || W.done) return 0;
    return Math.min(giveable(w.id), w.n - w.got - (w.pend || 0));
  }
  function finishWeekly(k, n) {
    const W = S.weekly, w = W.list[k];
    w.got = Math.min(w.n, w.got + n); bump();
    if (!W.done && W.list.every(x => x.got >= x.n)) {
      W.done = true; W.doneAt = Date.now();
      S.ahn.run.weeks = (S.ahn.run.weeks || 0) + 1;
      const zf = 1 + 0.05 * S.up.zunft;
      S.gold += W.gold * zf; S.stats.gold += W.gold * zf;
      for (const s in W.xp) addXp(s, W.xp[s] * zf);
      const finds = [rollFind(true, false, true), rollFind(true), rollFind(true)].filter(Boolean);
      if (!REC) hooks.weekly(W, finds);
    }
  }
  const orderReady = o => o && !o.done && !o.pend && giveable(o.id) >= o.n;
  function finishOrder(k) {
    const o = S.orders.list[k];
    const zf = 1 + 0.05 * S.up.zunft;
    if (o.gold) { S.gold += o.gold * zf; S.stats.gold += o.gold * zf; }
    addXp(o.skill, o.xp * zf);
    o.find = rollFind(true);   // Belohnung für die Schatztruhe
    o.done = true; bump();
    if (hallLv('zunft')) S.siegel = (S.siegel || 0) + 1;
    let extra = null;
    if (S.orders.list.every(x => x.done) && !S.orders.bonus) {
      S.orders.bonus = true;
      if (hallLv('zunft')) S.siegel = (S.siegel || 0) + 2;
      const g = Math.round(S.orders.list.reduce((a, x) => a + (x.gold || 0), 0) * 0.5);
      if (g) { S.gold += g; S.stats.gold += g; }
      const f = rollFind(true, false, true);
      extra = { gold: g, find: f };
    }
    if (!REC) hooks.order(o, extra);
    return true;
  }
  // Ware einpacken (für einen Gang zum König)
  function packLoads(want) {
    const loads = [];
    want.forEach(([kind, k]) => {
      if (kind === 'order') {
        const o = S.orders.list[k];
        if (!orderReady(o)) return;
        remItem(o.id, o.n); o.pend = true;
        loads.push({ kind, k, id: o.id, n: o.n, date: S.orders.date });
      } else {
        const n = weekLoadable(k); if (n <= 0) return;
        const w = S.weekly.list[k];
        remItem(w.id, n); w.pend = (w.pend || 0) + n;
        loads.push({ kind, k, id: w.id, n, week: S.weekly.week });
      }
    });
    if (loads.length) bump();
    return loads;
  }
  function dropLoads(loads) {
    loads.forEach(l => {
      if (l.kind === 'order') {
        const o = S.orders.list[l.k];
        if (S.orders.date === l.date && o && !o.done) { o.pend = false; finishOrder(l.k); }
        else addItem(l.id, l.n);   // Auftrag ist abgelaufen – Ware kommt zurück
      } else {
        const w = S.weekly && S.weekly.list[l.k];
        if (S.weekly && S.weekly.week === l.week && w) { w.pend = Math.max(0, (w.pend || 0) - l.n); finishWeekly(l.k, l.n); }
        else addItem(l.id, l.n);
      }
    });
  }
  // Du gehst selbst zum König
  function startDelivery(kind, k) {
    if (S.trip && (S.trip.dest !== 'koenig' || S.trip.t >= S.trip.dur / 2)) return 'Du bist schon unterwegs';
    if (kind === 'order') { const o = S.orders.list[k]; if (!o || o.done) return 'Schon erledigt'; if (o.pend) return 'Ist schon unterwegs'; if (giveable(o.id) < o.n) return 'Nicht genug über dem Mindestbestand'; }
    else if (weekLoadable(k) <= 0) return 'Nichts zum Liefern (Mindestbestand bleibt im Rucksack)';
    const loads = packLoads([[kind, k]]);
    if (!loads.length) return 'Nichts zum Abgeben';
    if (S.trip) S.trip.loads.push(...loads);
    else S.trip = { t: 0, dur: walkTime('koenig'), dest: 'koenig', loads, sold: false, gold: 0 };
    bump();
    return '';
  }
  // Auftragsmeister läuft selbst – in der Zeit teilt er niemanden ein
  function tickAmTrip(dt) {
    const tr = S.amTrip; if (!tr) return;
    tr.t += dt * set('tempo');
    if (!tr.done && tr.t >= tr.dur / 2) { tr.done = true; if (tr.dest === 'koenig') dropLoads(tr.loads); else if (tr.dest === 'lager') lagerArrive(tr); else (tr.buys || []).forEach(applyBuy); }
    if (tr.t >= tr.dur) { if (tr.dest === 'lager') lagerReturn(tr); S.amTrip = null; bump(); }
  }

  /* ---------- Kaufen ---------- */
  // Materialmenge: höchstens 60 % des Rucksacks, damit es immer machbar bleibt
  const M = (id, n) => [id, Math.max(1, Math.min(Math.ceil(n), Math.max(5, Math.floor(capacity() * 0.6))))];
  function shopList() {
    const u = S.up, out = [];
    const add = e => { e.mats = e.mats || []; out.push(e); };
    // Forschung
    RESEARCH.forEach(r => {
      if (researched(r.key)) { add({ sec: 'forschung', key: 'res_' + r.key, title: r.n, d: r.d, cur: 'Erforscht', maxed: true, research: true }); return; }
      const running = S.research.run.some(c => c.key === r.key);
      let req = reqMet('bergbau', r.lvl) ? '' : reqText('bergbau', r.lvl);
      if (r.needUp && !S.up[r.needUp]) req = r.needTxt;
      if (r.needRes && !researched(r.needRes)) req = r.needTxt;
      if (r.needHelper && !S.up.gehilfen) req = 'einen Gehilfen';
      add({ sec: 'forschung', key: 'res_' + r.key, title: r.n, cur: 'Dauer ' + fmtTime(r.dur / set('tempo')), next: '', eff: r.d, d: r.d, price: cost(r.g), req,
        mats: r.nocap ? r.mats.map(m => [m[0], m[1]]) : r.mats.map(m => M(m[0], m[1])), research: true, running, busy: resBusy() && !running });
    });
    // Bibliothek: fortgeschrittene Forschungen
    ADV.forEach(a => {
      const key = 'res_adv_' + a.key, lv = advLv(a.key);
      const running = S.research.run.some(c => c.key === 'adv_' + a.key) || !!S.pendBuy[key];
      const T = TOT_ADV[a.key];
      if (a.max && lv >= a.max) { add({ sec: 'forschung', key, title: '📜 ' + a.n, d: a.d, cur: 'Erforscht', maxed: true, research: true }); return; }
      let areq = a.free ? '' : hallLv('bibliothek') ? '' : 'Bibliothek (Zwergenhalle)';
      if (!areq && a.rq && !reqMet(a.rq[0], a.rq[1])) areq = reqText(a.rq[0], a.rq[1]);
      if (!areq && a.needRes && !researched(a.needRes)) areq = 'Forschung ' + RESEARCH.find(r => r.key === a.needRes).n;
      add({ sec: 'forschung', key, title: '📚 ' + a.n, cur: 'Stufe ' + lv + (T ? ' · gesamt ' + T(lv) : '') + ' · Dauer ' + fmtTime(a.dur * Math.pow(1.5, lv) / set('tempo')), next: 'Stufe ' + (lv + 1) + (T ? ' · ' + T(lv + 1) : ''), eff: a.d, d: a.d,
        price: cost(a.g * Math.pow(2.5, lv)), req: areq, mats: a.mats.map(([id, n]) => M(id, n * (1 + 0.5 * lv))),
        research: true, adv: a.key, running: S.research.run.some(c => c.key === 'adv_' + a.key), busy: resBusy() && !running });
    });
    // Werkzeug
    const p = pick(u.hacke + 1);
    add({ sec: 'werkzeug', key: 'hacke', title: 'Spitzhacke', cur: pick(u.hacke).n + ' (Tempo ×' + pick(u.hacke).mult.toFixed(2).replace('.', ',') + ')',
      next: p.n, eff: 'Tempo ×' + p.mult.toFixed(2).replace('.', ','), price: p.p, req: reqMet('bergbau', p.lvl, p.m) ? '' : reqText('bergbau', p.lvl, p.m),
      smith: p.smith ? { id: p.smith[0], n: p.smith[1], req: reqMet('schmieden', p.lvl, p.m) ? '' : reqText('schmieden', p.lvl, p.m) } : null,
      mats: (w => w ? [M(w[0], w[1])] : [])(woodFor(p.lvl + (p.m || 0))) });
    const lt = u.lampe + 1, l = lamp(lt);
    add({ sec: 'werkzeug', key: 'lampe', title: 'Lampe', cur: lamp(u.lampe).n, next: l.n, eff: 'Öffnet ' + layerName(l.opens[0]) + ' & ' + layerName(l.opens[1]) + ' (' + ore(l.opens[0]).n + ', ' + ore(l.opens[1]).n + ')',
      price: Math.round(l.p * (tal('ahnenlampe') ? 0.7 : 1)), req: reqMet('bergbau', l.lvl, l.m) ? '' : reqText('bergbau', l.lvl, l.m), mats: (lt >= 2 ? [M('b1', 5 * Math.pow(2, lt - 1))] : []).concat((w => w ? [M(w[0], w[1])] : [])(woodFor(l.lvl + (l.m || 0), 2))) });
    // Ausrüstung
    const st = u.rucksack + 1, sa = sack(st);
    add({ sec: 'ausruestung', key: 'rucksack', title: 'Rucksack', cur: sack(u.rucksack).n + ' (' + sack(u.rucksack).cap + ' Plätze)', next: sa.n, eff: sa.cap + ' Plätze', price: sa.p, req: '',
      mats: st >= 2 ? [M('w0', 2 * Math.pow(1.55, st))] : [] });
    add({ sec: 'ausruestung', key: 'offline', title: 'Nachtschicht', cur: 'Offline-Grenze ' + fmtH(offlineCapH()), next: 'Stufe ' + (u.offline + 1),
      eff: 'Offline-Grenze +' + (nightH(u.offline + 1) - nightH(u.offline)) + ' Std', price: cost(nightP(u.offline + 1)), req: '', mats: [M('b0', 15 * Math.pow(2, u.offline))] });
    { const t = u.truhe || 0, tw = t < 3 ? 'w0' : t < 6 ? 'w2' : t < 9 ? 'w4' : 'w6';
      add({ sec: 'ausruestung', key: 'truhe', title: 'Schatztruhe', cur: 'Volumen ' + truheCap(), next: 'Stufe ' + (t + 1), eff: 'Volumen ' + Math.round(30 * Math.pow(1.2, t + 1)),
        price: cost(500 * Math.pow(2.5, t)), req: '', mats: [M(tw, 3 + 2 * t)] }); }
    if (researched('schichtplan')) add({ sec: 'ausruestung', key: 'schichtplan', title: 'Schichtplan-Plätze', cur: qSlots() + ' Plätze', next: (qSlots() + 1) + ' Plätze',
      eff: 'ein Eintrag mehr im Schichtplan', price: cost(3000 * Math.pow(2.5, u.schichtplan - 1)), req: '', mats: [M('b1', 10 * Math.pow(1.5, u.schichtplan))] });
    // Werkstatt
    const ot = u.ofen + 1, of = ofen(ot);
    add({ sec: 'werkstatt', key: 'ofen', title: 'Schmelzofen', cur: ofen(u.ofen).n, next: of.n, eff: 'Schmelzen ×' + of.mult.toFixed(2).replace('.', ','), price: of.p,
      req: reqMet('schmelzen', of.lvl) ? '' : reqText('schmelzen', of.lvl), mats: [ot === 1 ? M('b0', 10) : M('b2', 5 * Math.pow(1.8, ot - 2))].concat((w => w ? [M(w[0], w[1])] : [])(woodFor(of.lvl))) });
    const at = u.amboss + 1, am = amboss(at);
    add({ sec: 'werkstatt', key: 'amboss', title: 'Amboss', cur: amboss(u.amboss).n, next: am.n, eff: 'Schmieden ×' + am.mult.toFixed(2).replace('.', ','), price: am.p,
      req: reqMet('schmieden', am.lvl) ? '' : reqText('schmieden', am.lvl), mats: [at === 1 ? M('b1', 10) : M('b2', 5 * Math.pow(1.8, at - 2))].concat((w => w ? [M(w[0], w[1])] : [])(woodFor(am.lvl))) });
    // Handel & Helfer
    const tt = u.transport + 1, tc = trans(u.transport), tn = trans(tt);
    const perTxt = t => '1 Stück alle ' + fmtSec(t.iv / t.amt);
    add({ sec: 'handel', key: 'transport', title: 'Transport zum Händler', cur: tc ? tc.n + ' (' + perTxt(tc) + ')' : 'keiner – du gehst selbst',
      next: tn.n, eff: perTxt(tn) + ', ' + Math.round(tn.amt / tn.iv * 3600) + ' pro Stunde', price: tn.p, req: '',
      mats: tt === 2 ? [M('b0', 10)] : tt >= 3 ? [M('w2', 6 * Math.pow(2, tt - 3))] : [] });
    { const n = u.gehilfen, rq = helperReq(n), hm = helperMat(n);
      add({ sec: 'handel', key: 'gehilfen', title: 'Zwergengehilfe', cur: n + ' eingestellt', next: helperName(n),
        eff: 'eigener Arbeitsplatz mit eigenen Stufen', price: cost(helperPrice(n)),
        req: reqMet('bergbau', rq[0], rq[1]) ? '' : reqText('bergbau', rq[0], rq[1]), mats: [M(hm[0], hm[1])] }); }
    [['lehre_in', 'zwergenlehre', 'Zwergenlehre', 'Gehilfen → du', shareIn, 'w2'], ['lehre_out', 'lehrmeister', 'Lehrmeister', 'du → Gehilfen', shareOut, 'w1']].forEach(([key, res, n, dir, fn, mat]) => {
      if (!researched(res)) return;
      const lv = u[key], cur = fn();
      if (cur >= 0.5) { add({ sec: 'handel', key, title: n, d: dir + ': ' + Math.round(cur * 100) + ' % der EP', cur: '50 %', maxed: true, small: true }); return; }
      add({ sec: 'handel', key, title: n, cur: Math.round(cur * 100) + ' %', next: Math.round(Math.min(0.5, cur + 0.02) * 100) + ' %', eff: dir + ': ' + Math.round(Math.min(0.5, cur + 0.02) * 100) + ' % der EP',
        small: true, d: dir, price: cost(40000 * Math.pow(2.2, lv)), req: '', mats: [M(mat, 5 * Math.pow(1.5, lv))] });
    });
    if (researched('lagerverwalter')) add({ sec: 'handel', key: 'auftragsbuch', title: 'Auftragsbuch', cur: orderSlots() + ' Auftragsplätze', next: (orderSlots() + 1) + ' Auftragsplätze',
      eff: 'ein Auftragsplatz mehr (📋 einmalige Aufträge)', price: cost(40000 * Math.pow(3, u.auftragsbuch || 0)), req: '', mats: [M('w2', 10 * Math.pow(1.6, u.auftragsbuch || 0))] });
    if (researched('lagerverwalter')) add({ sec: 'handel', key: 'ziele', title: 'Lagerbuch', cur: goalSlots() + ' Plätze im Lagervorrat', next: (goalSlots() + 1) + ' Plätze',
      eff: 'ein Lagerziel mehr', price: cost(20000 * Math.pow(2.5, u.ziele)), req: '', mats: [M('b2', 10 * Math.pow(1.5, u.ziele))] });
    if (!u.vorarbeiter) add({ sec: 'handel', key: 'vorarbeiter', title: 'Vorarbeiter', cur: 'keiner', next: 'Vorarbeiter Durin', eff: 'wechselt automatisch zum besten Erz',
      price: cost(6000), req: reqMet('bergbau', 20) ? '' : reqText('bergbau', 20), mats: [M('w0', 10)] });
    // kleine Verbesserungen
    SMALL.forEach(x => {
      if (x.key === 'handschuhe') return; // jetzt Teil der Ausrüstung
      const lv = u[x.key] || 0;
      const T = TOT[x.key];
      add({ sec: x.sec, key: x.key, title: x.n, cur: 'Stufe ' + lv + (T ? ' · gesamt ' + T(lv) : ''), next: 'Stufe ' + (lv + 1) + (T ? ' · ' + T(lv + 1) : ''), eff: x.d, small: true, d: x.d,
        price: cost(x.g * Math.pow(2.3, lv)), req: '', mats: [M(x.mat, x.mn * (lv < 10 ? Math.pow(1.7, lv) : Math.pow(1.7, 9) * (1 + 0.1 * (lv - 9))))] });
    });
    BIG.forEach(x => {
      const lv = u[x.key] || 0, maxed = !!(x.max && lv >= x.max), T = TOT[x.key];
      let req = '';
      if (x.rq && !reqMet(x.rq[0], x.rq[1])) req = reqText(x.rq[0], x.rq[1]);
      else if (x.total && totalLvl() < x.total) req = 'Gesamtstufe ' + x.total;
      else if (x.hall && hallLv(x.hall[0]) < x.hall[1]) req = HALL.find(h => h.key === x.hall[0]).n + ' Stufe ' + x.hall[1];
      else if (x.needTrans && !S.up.transport) req = 'einen Transport';
      else if (x.needHelper && S.slots.length < 2) req = 'einen Gehilfen';
      add({ sec: x.sec, key: x.key, title: (x.max ? '💥 ' : '🔸 ') + x.n, cur: x.max ? (maxed ? 'Gekauft' : 'Noch nicht gekauft') : 'Stufe ' + lv + (T ? ' · gesamt ' + T(lv) : ''),
        next: x.max ? 'einmaliger Kauf' : 'Stufe ' + (lv + 1) + (T ? ' · ' + T(lv + 1) : ''), eff: x.d, d: x.d, maxed, big: true,
        price: cost(x.g * Math.pow(x.gm || 1, lv)), req, mats: x.mats.map(([id, n]) => M(id, n * (1 + 0.6 * lv))), siegel: x.siegel || 0, truhe: x.truhe || null });
    });
    const order = {}; SECTIONS.forEach((x, i) => order[x[0]] = i);
    return out.map((e, i) => (e._i = i, e)).sort((a, b) => order[a.sec] - order[b.sec] || a._i - b._i);
  }
  function fmtH(h) { const m = Math.round(h * 60); return Math.floor(m / 60) + ' Std' + (m % 60 ? ' ' + (m % 60) + ' min' : ''); }
  function fmtSec(s) { return s >= 60 ? fmtTime(s) : (s < 10 ? s.toFixed(1).replace('.', ',') : Math.round(s)) + ' s'; }
  // Kaufen = Gold/Material zahlen (beim Losgehen) + Wirkung beim Händler (applyBuy)
  const resBusy = () => S.research.run.length + Object.keys(S.pendBuy || {}).filter(k => k.startsWith('res_')).length >= resLanes();
  function payBuy(key, viaSmith) {
    if (S.pendBuy && S.pendBuy[key]) return 'Wird schon geliefert';
    if (key.startsWith('eq_')) return eqPay(key.slice(3));
    if (key.startsWith('hall_')) {
      const e = hallEntry(key); if (!e) return 'Nicht verfügbar';
      if (e.req) return 'Braucht ' + e.req;
      if (e.busy) return 'Es wird schon gebaut';
      if (S.gold < e.price) return 'Nicht genug Gold';
      for (const [id, n] of e.mats) if ((S.inv[id] || 0) < n) return 'Braucht ' + n + '× ' + item(id).name;
      S.gold -= e.price; for (const [id, n] of e.mats) remItem(id, n);
      return '';
    }
    const e = shopList().find(x => x.key === key);
    if (!e || e.maxed) return 'Nicht verfügbar';
    if (e.research) {
      if (e.running || e.busy) return 'Es läuft schon eine Forschung';
      if (e.req) return 'Braucht ' + e.req;
      if (S.gold < e.price) return 'Nicht genug Gold';
      for (const [id, n] of e.mats) if ((S.inv[id] || 0) < n) return 'Braucht ' + n + '× ' + item(id).name;
      S.gold -= e.price;
      for (const [id, n] of e.mats) remItem(id, n);
      return '';
    }
    if (viaSmith) {
      if (!e.smith) return 'Kann nicht geschmiedet werden';
      if (e.smith.req) return 'Braucht ' + e.smith.req;
      if ((S.inv[e.smith.id] || 0) < e.smith.n) return 'Braucht ' + e.smith.n + '× ' + item(e.smith.id).name;
      remItem(e.smith.id, e.smith.n);
      addXp('schmieden', item(e.smith.id).xp * e.smith.n * 1.5);
    } else {
      if (e.req) return 'Braucht ' + e.req;
      if (S.gold < e.price) return 'Nicht genug Gold';
      for (const [id, n] of e.mats) if ((S.inv[id] || 0) < n) return 'Braucht ' + n + '× ' + item(id).name;
      if (e.siegel && (S.siegel || 0) < e.siegel) return 'Braucht ' + e.siegel + ' Zunftsiegel';
      if (e.truhe) for (const [id, n] of e.truhe) if ((S.truhe[id] || 0) < n) return 'Braucht ' + n + '× ' + FIND_BY[id].n + ' in der Truhe';
      if (e.siegel) S.siegel -= e.siegel;
      if (e.truhe) for (const [id, n] of e.truhe) { S.truhe[id] -= n; if (S.truhe[id] <= 0) delete S.truhe[id]; }
      S.gold -= e.price;
      for (const [id, n] of e.mats) remItem(id, n);
    }
    return '';
  }
  function applyBuy(key) {
    delete S.pendBuy[key];
    S.goals = S.goals.filter(g => !(g.src === 'shop' && g.ref === key));
    if (key.startsWith('eq_')) { eqApply(key.slice(3)); return; }
    if (key.startsWith('hall_')) { const e = hallEntry(key); S.build = { key: key.slice(5), t: 0, dur: e.dur }; bump(); if (!REC) hooks.bought(key); return; }
    if (key.startsWith('res_adv_')) {
      const k = key.slice(8), a = ADV.find(x => x.key === k);
      S.research.run.push({ key: 'adv_' + k, t: 0, dur: a.dur * Math.pow(1.5, advLv(k)) });
      bump(); if (!REC) hooks.bought(key); return;
    }
    if (key.startsWith('res_')) {
      const r = RESEARCH.find(x => 'res_' + x.key === key);
      S.research.run.push({ key: r.key, t: 0, dur: r.dur });
      bump(); if (!REC) hooks.bought(key); return;
    }
    if (key === 'vorarbeiter') S.up.vorarbeiter = 1;
    else S.up[key] = (S.up[key] || 0) + 1;
    if (key === 'tiegel') applyRecipes();
    if (key === 'gehilfen') S.slots.push({ hx: { abbau: 0, schmelzen: 0, schmieden: 0 }, name: helperName(S.up.gehilfen - 1), act: { type: 'mine', i: bestOre() }, prog: 0, block: '', follow: true, einsatz: 'frei' });
    bump();
    if (!REC) hooks.bought(key);
  }
  // Kauf auf den Weg bringen: selbst gehen ('self') oder Auftragsmeister schicken ('am')
  function startPurchase(key, who, viaSmith) {
    if (S.pendBuy[key]) return 'Wird schon geliefert';
    const dest = key.startsWith('hall_') ? 'halle' : 'haendler';
    if (who === 'am') {
      if (!researched('auftragsmeister')) return 'Braucht Forschung Auftragsmeister';
      const t = S.amTrip;
      if (t && !(t.dest === dest && t.t < t.dur / 2)) return 'Der Auftragsmeister ist gerade unterwegs';
    } else {
      const t = S.trip;
      if (t && !(t.dest === dest && t.t < t.dur / 2)) return 'Du bist schon unterwegs';
    }
    const r = payBuy(key, viaSmith); if (r) return r;
    S.pendBuy[key] = true;
    if (who === 'am') {
      if (S.amTrip) S.amTrip.buys.push(key);
      else S.amTrip = { t: 0, dur: walkTime(dest, 'am'), loads: [], buys: [key], dest, done: false };
    } else {
      if (S.trip) S.trip.buys = (S.trip.buys || []).concat(key);
      else S.trip = { t: 0, dur: walkTime(dest), sold: false, gold: 0, dest, loads: [], buys: [key], sell: false };
    }
    bump();
    return '';
  }
  // altes Sofort-Kaufen (nur noch intern/Tests)
  function buy(key, viaSmith) { const r = payBuy(key, viaSmith); if (r) return r; applyBuy(key); return ''; }
  // Wofür wird ein Gegenstand gebraucht?
  function uses(id) {
    const out = [];
    const b = bestOre();
    for (let i = 0; i <= b + 1; i++) {
      if (ore(i).noBar) continue;
      for (const k of ['b' + i, 'w' + i]) { const it = item(k); if (it.inp[id]) out.push(it.name); }
    }
    shopList().forEach(e => { if (!e.maxed && (e.mats.some(m => m[0] === id) || (e.smith && e.smith.id === id))) out.push(e.title); });
    if (S.orders) S.orders.list.forEach(o => { if (!o.done && o.id === id) out.push('Auftrag'); });
    return [...new Set(out)];
  }
  function assign(idx, act) {
    const sl = S.slots[idx]; if (!sl) return;
    sl.act = act; sl.prog = 0; sl.block = '';
    sl.follow = act && act.type === 'mine' && act.i === bestOre();
    bump();
  }

  /* ---------- Ausrüstung: Logik ---------- */
  function eqName(slot, t) {
    const s = EQ_SLOTS.find(x => x[0] === slot);
    if (t < 0) return 'leer';
    if (t < 8) return EQ_ADJ[t] + s[1].toLowerCase();
    return ore(EQ_ORE(t)).n + '-' + s[1];
  }
  function eqBase(slot, t) {
    const s = EQ_SLOTS.find(x => x[0] === slot), out = {};
    if (t < 0) return out;
    for (const k in s[4]) out[k] = s[4][k] * (t + 1);
    return out;
  }
  function eqRecipe(slot, t) {
    const s = EQ_SLOTS.find(x => x[0] === slot), o = ore(EQ_ORE(t));
    const mats = [M('b' + o.i, s[3] * (1 + 0.2 * t))];
    if (t >= 1) mats.push(M('w' + EQ_ORE(t - 1), 3));
    const wd = woodFor(o.lvl + (o.m || 0), 0.5); if (wd) mats.push(M(wd[0], wd[1]));
    return { name: eqName(slot, t), mats, req: reqMet('schmieden', o.lvl, o.m) ? '' : reqText('schmieden', o.lvl, o.m), lamp: lampOk(o.i) ? '' : 'bessere Lampe' };
  }
  let _eq = { s: null, v: -1, r: null };
  // Fassung: wie viele Wunsch-Sockel passen, und welcher Bonus auf den Grundwert
  function fasInfo(e) {
    const n = Math.min(baseSockets(e.t), (e.fas || []).length);
    let m = 0; for (let k = 0; k < n; k++) if (e.gems && e.gems[k] && e.gems[k] === e.fas[k]) m++;
    const bonus = n ? set('fasJe') * m + (m === n ? set('fasKomplett') : 0) : 0;
    return { n, m, bonus };
  }
  function genFas(e) {
    const n = baseSockets(e.t), cap = Math.min(9, 2 + e.t), pool = [];
    for (let i = 0; i <= cap; i++) pool.push('c' + i);
    const old = (e.fas || []).join(), out = [];
    for (let tries = 0; tries < 10; tries++) {
      const p = pool.slice(); out.length = 0;
      for (let k = 0; k < n && p.length; k++) out.push(p.splice(Math.floor(Math.random() * p.length), 1)[0]);
      if (out.join() !== old || pool.length <= n) break;
    }
    e.fas = out.slice();
  }
  const fasCost = e => cost(5000 * Math.pow(e.t + 1, 2));
  function fasReroll(slot) {
    const e = S.equip[slot]; if (!e || e.t < 0) return 'Kein Teil angelegt';
    const g = CUTS.map(c => c.id).find(id => (S.truhe[id] || 0) > 0);
    if (!g) return 'Braucht 1 geschliffenen Stein in der Truhe';
    if (S.gold < fasCost(e)) return 'Nicht genug Gold';
    S.gold -= fasCost(e); S.truhe[g]--; if (S.truhe[g] <= 0) delete S.truhe[g];
    genFas(e); S.eqv++; bump(); return '';
  }
  function bundState() {
    const have = {};
    EQ_SLOTS.forEach(([slot]) => { const e = S.equip[slot]; if (e) (e.gems || []).forEach(g => { if (g) have[g] = (have[g] || 0) + 1; }); });
    const kinds = Object.keys(have).length;
    return BUNDS.map(b => {
      const miss = (b.g || []).filter(g => !have[g]);
      const on = !miss.length && (!b.kinds || kinds >= b.kinds);
      return { b, on, miss, kinds };
    });
  }
  function eqStats() {
    if (_eq.s === S && _eq.v === S.eqv) return _eq.r;
    const r = { xp: 0, find: 0, price: 0, smelt: 0, mine: 0, craft: 0, mast: 0, dbl: 0, cap: 0, way: 0 };
    EQ_SLOTS.forEach(([slot]) => {
      const e = S.equip[slot]; if (!e) return;
      const f = e.t >= 0 ? 1 + fasInfo(e).bonus : 1;
      const b = eqBase(slot, e.t); for (const k in b) r[k] += b[k] * f;
      (e.gems || []).forEach(g => { const fx = GEM_FX[g]; if (fx) for (const k in fx) r[k] += fx[k]; });
    });
    let mult = 1;
    bundState().forEach(x => { if (!x.on) return; if (x.b.fx) for (const k in x.b.fx) r[k] += x.b.fx[k]; if (x.b.mult) mult += x.b.mult; });
    if (mult !== 1) for (const k in r) r[k] *= mult;
    _eq = { s: S, v: S.eqv, r };
    return r;
  }
  function eqPay(slot) {
    const e = S.equip[slot], t = e.t + 1, rc = eqRecipe(slot, t);
    if (rc.req) return 'Braucht ' + rc.req;
    if (rc.lamp) return 'Braucht ' + rc.lamp;
    for (const [id, n] of rc.mats) if ((S.inv[id] || 0) < n) return 'Braucht ' + n + '× ' + item(id).name;
    for (const [id, n] of rc.mats) { remItem(id, n); addXp('schmieden', item(id).xp * n * 1.5); }
    return '';
  }
  function eqApply(slot) {
    const e = S.equip[slot], t = e.t + 1;
    e.t = t; e.gems = (e.gems || []).slice(0, eqSockets(t));
    genFas(e);   // neues Teil, neue Fassung
    S.eqv++; bump();
    if (!REC) hooks.bought('eq_' + slot);
  }
  function eqCraft(slot) { const r = eqPay(slot); if (r) return r; eqApply(slot); return ''; }
  function eqSocket(slot, k, cid) {
    const e = S.equip[slot];
    if (k >= eqSockets(e.t)) return 'Kein Sockel';
    if (!(S.truhe[cid] > 0)) return 'Kein Stein in der Truhe';
    S.truhe[cid]--; if (S.truhe[cid] <= 0) { delete S.truhe[cid]; }
    e.gems = e.gems || []; e.gems[k] = cid;
    S.eqv++; bump();
    return '';
  }

  /* ---------- Speichern ---------- */
  function fresh() {
    return { v: 1, gold: 0, xp: { bergbau: 0, schuerfen: 0, schmelzen: 0, schmieden: 0, handeln: 0, schleifen: 0 }, inv: {}, keep: {}, truhe: {}, seen: {},
      up: Object.assign({ hacke: 0, rucksack: 0, lampe: 0, transport: 0, offline: 0, ofen: 0, amboss: 0, gehilfen: 0, vorarbeiter: 0, schichtplan: 0, ziele: 0, lehre_in: 0, lehre_out: 0, auftragsbuch: 0, truhe: 0 },
        Object.fromEntries(SMALL.map(x => [x.key, 0]))),
      trip: null, fsell: {}, gemKeep: {}, minKeep: {}, mast: {}, research: { cur: null, done: {}, run: [], lv: {} }, queue: [], qIdx: 0, goals: [], weekHist: [], eqv: 0, pendBuy: {},
      hall: { lager: 0, taverne: 0, bibliothek: 0, zunft: 0 }, build: null, sellGoal: null, amFetch: true, tavJump: false, jumping: false, tavPrev: null, autoCut: false, cutSel: {}, work: { done: 0, t: 0, rate: 0 }, chainBy: null, lager: {}, tav: { hour: 0, offers: null, active: null }, siegel: 0, amStore: false,
      equip: Object.fromEntries(EQ_SLOTS.map(x => [x[0], { t: -1, gems: [] }])),
      slots: [{ name: 'Du', act: { type: 'mine', i: 0 }, prog: 0, block: '', follow: true }], tT: 0, orders: null, settings: {},
      ahn: { siegel: 0, tal: {}, path: null, runs: 0, respec: -1, streak: {}, perm: {}, run: { weeks: 0, seen0: 0 }, history: [] },
      last: Date.now(), stats: { start: Date.now(), mined: 0, gold: 0, finds: 0, sold: 0, played: 0 }, autoBest: true, autoSell: true, intro: false, ui: { open: {} } };
  }
  function merge(base, x) {
    for (const k in base) {
      if (x[k] === undefined) x[k] = base[k];
      else if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && typeof x[k] === 'object') merge(base[k], x[k]);
    }
    return x;
  }
  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) { const x = JSON.parse(raw); const need = !x.mast; S = merge(fresh(), x); if (need) initMast(); return true; }
    } catch (e) {}
    S = fresh(); return false;
  }
  function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }
  function exportCode() { return btoa(unescape(encodeURIComponent(JSON.stringify(S)))); }
  function importCode(code) {
    const txt = code.trim().startsWith('{') ? code : decodeURIComponent(escape(atob(code.trim())));
    const x = JSON.parse(txt);
    if (!x || !x.xp || !x.up) throw new Error('Kein gültiger Spielstand');
    const need = !x.mast;
    S = merge(fresh(), x); if (need) initMast(); S.last = Date.now(); migrate(); save(); bump();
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

  function init() { load(); S.last = S.last || Date.now(); migrate(); }
  // Legierungstiegel: Bauteile bei Waren um 1 senken (wenn mehr als 1)
  function applyRecipes() {
    for (const i in WARE_PART) { const [p, n] = WARE_PART[i]; if (n > 1) item('w' + i).inp[p] = n - (S.up.tiegel ? 1 : 0); }
  }
  function migrate() {
    applyRecipes();
    EQ_SLOTS.forEach(([slot]) => { const e = S.equip && S.equip[slot]; if (e && e.t >= 0 && (!e.fas || e.fas.length < baseSockets(e.t))) { genFas(e); S.eqv++; } });
    if (S.amDaily === undefined) S.amDaily = !!researched('auftragsmeister');
    // 1.8.6: „Erbe der Ahnen“ kostenlos – bezahltes Siegel zurück, nach dem ersten Ahnenerbe automatisch
    if (S.ahn && !S.ahn.wurzelFree) {
      if (S.ahn.tal.wurzel) S.ahn.siegel += 1;
      else if (S.ahn.runs > 0) S.ahn.tal.wurzel = 1;
      S.ahn.wurzelFree = !!(S.ahn.tal.wurzel || S.ahn.runs > 0);
    }
    S.slots.forEach((sl, i) => { if (i > 0 && !sl.einsatz) sl.einsatz = sl.managed ? 'alles' : 'frei'; });
    if (S.research.cur) { S.research.run.push(S.research.cur); S.research.cur = null; }   // alte Forschung übernehmen
    if (S.slotGrant === undefined) S.slotGrant = Math.max(0, S.goals.filter(g => isOrder(g)).length - 2);   // Übergang auf zwei Listen
    S.slots.forEach((sl, i) => { if (i > 0 && !sl.hx) sl.hx = { abbau: 0, schmelzen: 0, schmieden: 0 }; });
    checkOrders();
  }

  return {
    setSell, nextSigEP, amPos, amMove, WOOD, FISH, RES, isRes, resCap, resStock, resLv, resPick, resDur, provOn, provSwitch, findFree, transTrip, fasInfo, fasReroll, fasCost, bundState, BUNDS, baseSockets, TALENTS, tal, ahnPoints, talentState, learnTalent, respec, prestige, spentIn, spentAll, amTripText, fach2On, hasFach, totalLvl, szOf, BIG, goalShares, goalHave, goalLabel, reservedFor, slotCheck, waitSlots, waitCount, workRate, workSec, HALL, ADV, hallEntry, hallLv, lagerCap, lagerUsed, startLager, tavOffers, tavAccept, dailyCount, modCost, weekMod, resLanes, advLv,
    VERSION, DEFAULTS, SKILLS, FINDS, FIND_BY, XP_TABLE, HELPER_N,
    init, update, save, load, reset, exportCode, importCode, tick, simulate,
    get S() { return S; }, get rev() { return rev; }, bump, hooks, set,
    levelOf, sk, ore, item, layerName, bestOre, actReq, duration, assign, invCount, capacity, sellPrice, priceMult,
    sell, sellAll, sellFind, shopList, startTrip, walkTime, transPer, uses, free, mBonus, mlvl, nextMilestone, RESEARCH, researched, startPurchase, orderShop, shopReady, shopEntry, chain, orderSlots, isOrder, orderCount, stockCount, stockOf, walkTimeTo: walkTime, truheCap, truheUsed, qResume, addGoal, actOf, goalN, linkGoal, findLink, startDelivery, giveable, weekLoadable, TREASURE, CUTS, P, cutTime, cutXp, EQ_SLOTS, GEM_FX, eqName, eqBase, eqRecipe, eqStats, eqCraft, eqSocket, eqSockets, weekLeft, hLevel, hBonus, hRank, CAT, shareIn, shareOut, qSlots, goalSlots, qActive, qCur, qSync, qReset, reserveOf, SECTIONS, hasSellable, buy, checkOrders, trans, pick, sack, lamp, offlineCapH,
    doubleChance, findChance, bonus, fmtTime, reqText, todayStr,
  };
})();

if (typeof module !== 'undefined') module.exports = { G, DEFAULTS };
