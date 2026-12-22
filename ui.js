'use strict';
/* =====================================================================
   TIEFENWERK – Oberfläche
   ===================================================================== */
(() => {
  const $ = s => document.querySelector(s);
  const view = $('#view');
  let tab = 'stollen';
  let lastRev = -1;
  let lastSave = Date.now();
  const S = () => G.S;

  /* ---------- Formatierung ---------- */
  function fmt(n) {
    n = Math.floor(n || 0);
    if (n < 10000) return n.toLocaleString('de-DE');
    const u = [[1e15, 'Brd.'], [1e12, 'Bio.'], [1e9, 'Mrd.'], [1e6, 'Mio.'], [1e3, 'Tsd.']];
    for (const [v, s] of u) if (n >= v) { const x = n / v; return x.toLocaleString('de-DE', { maximumFractionDigits: x < 100 ? 1 : 0 }) + ' ' + s; }
    return String(n);
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dot = it => `<span class="dot ${it.kind}" style="--c:${it.c}"></span>`;
  const skillName = id => id === 'fischer' ? 'Fischer' : (G.SKILLS.find(s => s.id === id) || { n: id }).n;
  const skillIcon = id => G.SKILLS.find(s => s.id === id).icon;
  function actText(a, du) {
    if (!a) return du ? 'hast nichts zu tun' : 'hat nichts zu tun';
    if (a.type === 'mine') return (du ? 'baust ' : 'baut ') + G.ore(a.i).n + ' ab';
    if (a.type === 'smelt') return 'schmilzt ' + G.item('b' + a.i).name;
    if (a.type === 'cut') return (du ? 'schleifst ' : 'schleift ') + G.FIND_BY['g' + a.i].n;
    return (du ? 'schmiedest ' : 'schmiedet ') + G.item('w' + a.i).name;
  }
  function lvlText(L) { return String(L.lvl + L.m); }
  function effText(id) {
    const L = G.sk(id);
    const pct = x => '+' + Math.round((x - 1) * 100) + '\u00a0%';
    switch (id) {
      case 'bergbau': return `Tempo ${pct(G.bonus(id))} · Doppelte Ausbeute ${Math.round(G.doubleChance() * 100)}\u00a0%`;
      case 'schuerfen': return `Fundchance ${(G.findChance() * 100).toFixed(2).replace('.', ',')}\u00a0% pro Schlag`;
      case 'schmelzen': return `Schmelztempo ${pct(G.bonus(id))}`;
      case 'schmieden': return `Schmiedetempo ${pct(G.bonus(id))}`;
      case 'handeln': return `Verkaufspreise ${pct(G.bonus(id))}`;
      case 'schleifen': return `Schleiftempo ${pct(G.bonus(id))}`;
    }
    return '';
  }

  /* ---------- Szene ---------- */
  function sceneSvg(act) {
    const type = act ? act.type : 'mine';
    const i = act ? act.i : 0;
    const c = G.ore(i).c;
    let station = '';
    if (type === 'mine') {
      const specks = [[262, 130, 9], [290, 116, 7], [306, 146, 10], [276, 162, 8], [252, 160, 5], [318, 128, 5], [292, 172, 6]];
      station = `
        <polygon points="232,186 240,130 260,104 296,96 324,114 338,152 334,186" fill="#4b4037" stroke="#2a221c" stroke-width="2"/>
        <polygon points="246,132 262,110 292,102 278,124" fill="#5d5045"/>
        <polygon points="300,120 324,118 332,150 312,140" fill="#41372f"/>
        ${specks.map(([x, y, r]) => `<polygon points="${x - r},${y} ${x - r / 3},${y - r} ${x + r},${y - r / 2} ${x + r / 2},${y + r * .8} ${x - r / 2},${y + r}" fill="${c}" stroke="#0005"/>
          <circle cx="${x - r / 3}" cy="${y - r / 3}" r="${r / 4}" fill="#fff8"/>`).join('')}`;
    } else if (type === 'smelt') {
      station = `
        <rect x="236" y="70" width="22" height="40" fill="#4a3f36" stroke="#2a221c"/>
        <path d="M228 186 V100 Q228 88 240 88 H322 Q334 88 334 100 V186 Z" fill="#5a4d42" stroke="#2a221c" stroke-width="2"/>
        <g stroke="#3d332b" stroke-width="2">
          <line x1="228" y1="112" x2="334" y2="112"/><line x1="228" y1="136" x2="334" y2="136"/><line x1="228" y1="160" x2="334" y2="160"/>
          <line x1="262" y1="88" x2="262" y2="112"/><line x1="300" y1="88" x2="300" y2="112"/><line x1="248" y1="160" x2="248" y2="186"/><line x1="314" y1="160" x2="314" y2="186"/>
        </g>
        <path d="M256 186 V150 Q281 118 306 150 V186 Z" fill="#1a0c05"/>
        <path class="flicker" d="M260 186 V152 Q281 124 302 152 V186 Z" fill="url(#fire)"/>
        <ellipse cx="281" cy="178" rx="16" ry="5" fill="${c}" opacity=".9"/>`;
    } else {
      station = `
        <rect x="262" y="160" width="40" height="26" fill="#3b3b40" stroke="#1d1d20"/>
        <path d="M236 130 H318 Q330 130 334 142 L300 146 V160 H264 V146 Q244 146 236 130 Z" fill="#55565e" stroke="#1d1d20" stroke-width="2"/>
        <rect x="262" y="122" width="36" height="9" rx="2" fill="${c}" stroke="#0006"/>
        <g opacity=".55"><rect class="flicker" x="262" y="122" width="36" height="9" rx="2" fill="#ff8a2a"/></g>`;
    }
    let tool;
    if (type === 'mine') tool = `<path d="M236 92 Q262 112 252 146 Q250 124 232 106 Z" fill="#9aa1a8" stroke="#3a3d40" stroke-width="2"/>`;
    else if (type === 'smith') tool = `<rect x="232" y="104" width="22" height="28" rx="3" fill="#7d8389" stroke="#33363a" stroke-width="2"/>`;
    else tool = `<path d="M236 106 L262 104 L264 132 L238 130 Z" fill="#8a8f96" stroke="#3a3d40" stroke-width="2"/>`;
    return `
<svg viewBox="0 0 360 190" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <radialGradient id="glow" cx="0.45" cy="0.38" r="0.6">
      <stop offset="0" stop-color="#ffcf7a" stop-opacity=".45"/>
      <stop offset=".5" stop-color="#b8661f" stop-opacity=".15"/>
      <stop offset="1" stop-color="#000" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#20160f"/><stop offset="1" stop-color="#2e2117"/></linearGradient>
    <radialGradient id="fire" cx=".5" cy=".9" r=".9"><stop offset="0" stop-color="#fff2a8"/><stop offset=".4" stop-color="#ff9a2e"/><stop offset="1" stop-color="#c2360f"/></radialGradient>
  </defs>
  <rect width="360" height="190" fill="url(#wall)"/>
  <path d="M0 40 L30 30 L60 46 L96 28 L140 40 L190 26 L240 42 L290 30 L330 44 L360 34 V0 H0 Z" fill="#140d09"/>
  <path d="M60 46 L66 64 L72 46 Z M190 26 L196 50 L202 30 Z M290 30 L294 46 L299 32 Z" fill="#140d09"/>
  <path d="M0 120 Q40 100 70 124 Q50 150 0 150 Z" fill="#271b13"/>
  <path d="M90 60 Q120 50 130 70 Q110 80 90 60 Z M200 50 Q230 44 236 62 Q214 68 200 50 Z" fill="#2a1d14" opacity=".8"/>
  <rect x="14" y="20" width="14" height="170" fill="#5b3a1e" stroke="#2c1a0c"/>
  <rect x="0" y="14" width="360" height="12" fill="#6a4423" stroke="#2c1a0c"/>
  <rect x="345" y="20" width="12" height="170" fill="#5b3a1e" stroke="#2c1a0c"/>
  <g>
    <line x1="56" y1="26" x2="56" y2="44" stroke="#3a2a1c" stroke-width="2"/>
    <rect x="48" y="44" width="16" height="20" rx="3" fill="#2f2a26" stroke="#141110"/>
    <rect class="flicker" x="51" y="48" width="10" height="12" rx="2" fill="#ffcc66"/>
    <g opacity=".14"><circle class="flicker" cx="56" cy="54" r="26" fill="#ffb84a"/></g>
  </g>
  <rect width="360" height="190" fill="url(#glow)"/>
  <path d="M0 182 Q90 176 180 182 T360 180 V190 H0 Z" fill="#120c08"/>
  ${station}
  <g id="dwarf">
  <g class="sack"><ellipse cx="124" cy="122" rx="18" ry="24" fill="#8a6a3e" stroke="#4a3418" stroke-width="2"/><path d="M114 100 Q124 92 134 100" stroke="#4a3418" stroke-width="3" fill="none"/></g>
  <g>
    <rect x="140" y="158" width="13" height="26" rx="3" fill="#3b2a1f"/>
    <rect x="165" y="158" width="13" height="26" rx="3" fill="#3b2a1f"/>
    <rect x="136" y="180" width="20" height="8" rx="3" fill="#24170f"/>
    <rect x="162" y="180" width="20" height="8" rx="3" fill="#24170f"/>
    <path d="M128 162 Q126 118 146 110 H174 Q194 118 192 162 Z" fill="#7a4524" stroke="#3a1f0e" stroke-width="2"/>
    <rect x="128" y="142" width="64" height="8" fill="#2b1a10"/>
    <rect x="155" y="140" width="12" height="12" rx="2" fill="#e9b64b" stroke="#7a5512"/>
    <circle cx="160" cy="92" r="20" fill="#e0b088"/>
    <path d="M138 90 Q138 134 160 144 Q182 134 182 90 Q172 104 160 104 Q148 104 138 90 Z" fill="#c9732e" stroke="#7a4013" stroke-width="1.5"/>
    <path d="M150 102 Q160 110 170 102" stroke="#7a4013" stroke-width="2" fill="none"/>
    <circle cx="160" cy="97" r="5" fill="#cf9470"/>
    <circle cx="153" cy="89" r="2.2" fill="#1c120c"/><circle cx="167" cy="89" r="2.2" fill="#1c120c"/>
    <path d="M136 84 Q136 62 160 60 Q184 62 184 84 Z" fill="#8a9098" stroke="#3c4046" stroke-width="2"/>
    <rect x="132" y="81" width="56" height="6" rx="3" fill="#6d737b" stroke="#3c4046"/>
    <circle cx="160" cy="70" r="6" fill="#ffe08a" stroke="#7a6420"/>
    <g opacity=".22"><circle class="flicker" cx="160" cy="70" r="13" fill="#ffd45a"/></g>
  </g>
  <g class="arm">
    <rect x="186" y="115" width="62" height="6" rx="3" fill="#7a5130" stroke="#3a240f"/>
    ${tool}
    <path d="M152 112 Q172 110 194 114 L194 124 Q172 128 152 126 Z" fill="#7a4524" stroke="#3a1f0e" stroke-width="1.5"/>
    <circle cx="194" cy="119" r="7" fill="#e0b088" stroke="#a87650"/>
  </g>
  </g>
</svg>`;
  }

  /* ---------- Ansichten ---------- */
  function vStollen() {
    const s = S();
    const me = s.slots[0];
    const a = me.act || { type: 'mine', i: 0 };
    const o = G.ore(a.i);
    const depth = (a.i + 1) * 40;
    let h = `
      <div class="scene ${a.type}" id="scene">
        ${sceneSvg(me.act)}
        <div class="tag">${G.layerName(a.i)} · <b>${depth} m</b> · ${esc(o.n)}</div>
        <div class="zzz">z<small>z</small>z</div>
        <button class="ovbtn" data-a="overview">🗺️ Übersicht</button>
      </div>
      <div class="card status">
        <div class="row">
          <div class="grow"><div class="what">Du <span data-k="pact"></span></div>${G.qActive() ? `<div class="muted small">📋 Schichtplan · Eintrag ${s.qIdx + 1} von ${s.queue.length}</div>` : ''}</div>
          ${G.qActive() ? '' : '<button class="btn tiny" data-a="pick" data-i="0">Ändern</button>'}
        </div>
        <div class="bar work"><div class="fill" data-p="slot:0"></div></div>
        <div class="muted" data-k="slotst:0"></div>
        <div style="margin-top:10px"><button class="btn gold big" data-a="sellall" data-trip="1"><span data-k="tripbtn"></span></button></div>
        <div class="muted small" style="margin-top:6px">Der Weg zum Händler und zurück dauert <span data-k="walk"></span>. In der Zeit gräbst du nicht.</div>
      </div>`;
    if (G.researched('schichtplan')) h += queueCard();
    if (s.slots.length > 1) {
      h += `<h2>Gehilfen</h2><div class="card">`;
      s.slots.forEach((sl, i) => {
        if (i === 0) return;
        const lv = G.researched('lagerverwalter');
        const mg = lv && sl.managed;
        h += `<div class="item" style="display:block">
          <div class="row"><div class="grow">🧔 <b>${esc(sl.name)}</b> <span class="htitle">${esc(helperTitle(sl))}</span><div class="muted small oneline" data-k="hact:${i}"></div>${mg ? `<div class="muted small">${EINSATZ[sl.einsatz || 'alles'][0]} Einsatz: ${EINSATZ[sl.einsatz || 'alles'][1]}</div>` : ''}</div>
          ${lv ? `<button class="lock" data-a="fach" data-i="${i}">${FACH[sl.fach || 'all'][0]}${G.fach2On(sl) ? FACH[sl.fach2][0] : ''}</button><button class="lock ${mg ? 'on' : ''}" data-a="einsatz" data-i="${i}">${EINSATZ[sl.einsatz || 'frei'][0]}</button>` : ''}
          ${mg ? '' : `<button class="btn tiny" data-a="pick" data-i="${i}">Ändern</button>`}</div>
          <div class="bar small work" style="margin:6px 0 3px"><div class="fill" data-p="slot:${i}"></div></div>
          <div class="muted small" data-k="slotst:${i}"></div>
          <div class="hskills">${HCATS.map(([c, ic]) => `<div class="hs"><span>${ic} <span data-k="hl:${i}|${c}"></span></span><div class="bar small"><div class="fill" data-p="hx:${i}|${c}"></div></div></div>`).join('')}</div></div>`;
      });
      h += `<div class="muted small" style="margin-top:6px">Gehilfen leveln getrennt von dir: ⛏️ Abbau, 🔥 Schmelzen, ⚒️ Schmieden, 💍 Schleifen. Jede Stufe +1 % Tempo in dieser Tätigkeit, Ränge ab 10, 25, 50 und 100.</div>`;
      h += `</div>`;
    }
    if (G.researched('lagerverwalter')) h += goalCard();
    if (G.researched('auftragsmeister')) h += amCard();
    // Transport sitzt immer direkt über den Fähigkeiten – Neues kommt darüber
    const tr = G.trans(s.up.transport);
    if (tr) h += `<h2>🛒 Transport</h2><div class="card"><div class="row"><div class="grow"><b>${esc(tr.n)}</b> <span class="muted">· <span data-k="transper"></span></span></div><div class="muted small" data-k="trans"></div></div>
      <div class="track"><div class="cart" data-cart="1">🛒</div></div>
      <button class="btn tiny ${s.autoSell ? 'gold' : 'ghost'}" style="margin-top:10px" data-a="autosell">Automatisch verkaufen: ${s.autoSell ? 'An' : 'Aus'}</button></div>`;
    h += `<h2>Fähigkeiten</h2><div class="card">`;
    G.SKILLS.forEach(sk => {
      h += `<div class="skill">
        <div class="ic">${sk.icon}</div>
        <div class="nm">${sk.n}</div>
        <div class="lv" data-k="lvl:${sk.id}"></div>
        <div class="sub"><div class="bar"><div class="fill" data-p="xp:${sk.id}"></div></div>
          <div class="row muted small"><span class="grow" data-k="eff:${sk.id}"></span><span class="num" data-k="xpt:${sk.id}"></span></div></div>
      </div>`;
    });
    h += `<div class="row" style="gap:8px;margin-top:8px"><button class="btn big" data-a="mastery">🏅 Meisterschaft</button><button class="btn big" data-a="equip">🛡️ Ausrüstung</button></div></div>`;
    return h;
  }

  const KIND_ORDER = { ore: 0, bar: 1, ware: 2 };
  const KIND_TITLE = { ore: 'Erze', bar: 'Barren', ware: 'Waren' };
  function vRucksack() {
    const s = S();
    const all = new Set(Object.keys(s.inv).filter(id => !G.isRes(id)).concat(Object.keys(s.seen).filter(id => 'obw'.includes(id[0]))));
    const ids = [...all].sort((a, b) => (KIND_ORDER[G.item(a).kind] - KIND_ORDER[G.item(b).kind]) || (+a.slice(1) - +b.slice(1)));
    let h = `<div class="card">
      <div class="row"><div class="grow"><h3>Rucksack</h3><div class="muted"><span data-k="sack"></span> Plätze belegt</div></div></div>
      <div class="bar" style="margin-top:8px"><div class="fill" data-p="sack"></div></div>
      <button class="btn gold big" style="margin-top:10px" data-a="sellall" data-trip="1"><span data-k="tripbtn"></span></button>
      <div class="muted small" style="margin-top:8px">🔒 = alles behalten. „min.“ = Mindestbestand: nur was darüber liegt, wird verkauft. Beides gilt für den Gang zum Händler und den Transport.</div></div>`;
    if (!ids.length) h += `<div class="card"><div class="muted">Dein Rucksack ist leer.</div></div>`;
    ['ore', 'bar', 'ware'].forEach(kind => {
      const list = ids.filter(id => G.item(id).kind === kind);
      if (!list.length) return;
      h += `<h2>${KIND_TITLE[kind]}</h2><div class="card">`;
      list.forEach(id => {
        const it = G.item(id);
        const k = !!s.keep[id];
        const u = G.uses(id);
        h += `<div class="item ${s.inv[id] ? '' : 'zero'}">${dot(it)}
          <div class="grow" ${it.kind !== 'ore' ? `data-a="chain" data-id="${id}"` : ''}><div>${esc(it.name)}${it.kind !== 'ore' ? ' <span class="muted small">🔗</span>' : ''} <span class="goldtxt num">× <span data-k="inv:${id}"></span></span>${s.minKeep[id] ? ` <span class="muted small">(min. ${fmt(s.minKeep[id])})</span>` : ''}</div>${(() => { const r = G.reservedFor(id).filter(x => x.t !== 'Mindestbestand'); return r.length ? `<div class="resline">🔒 ${r.map(x => fmt(x.n) + ' für ' + esc(x.t)).join(' · ')}</div>` : ''; })()}
          <div class="muted small">${fmt(G.sellPrice(id))} Gold pro Stück</div>
          ${u.length ? `<div class="uses small">Gebraucht für: ${esc(u.slice(0, 4).join(', '))}${u.length > 4 ? ' …' : ''}</div>` : ''}</div>
          ${G.hallLv('lager') && s.inv[id] ? `<button class="lock minbtn" data-a="lmove" data-id="${id}" data-dir="store">→ Lager</button>` : ''}
          <button class="lock minbtn ${s.minKeep[id] ? 'on' : ''}" data-a="min" data-id="${id}">min.${s.minKeep[id] ? ' ' + fmt(s.minKeep[id]) : ''}</button>
          <button class="lock ${k ? 'on' : ''}" data-a="keep" data-id="${id}">${k ? '🔒' : '🔓'}</button></div>`;
      });
      h += `</div>`;
    });
    const fids = G.TREASURE.map(f => f.id).filter(id => s.truhe[id] || s.seen[id]);
    h += `<h2>Schatztruhe</h2><div class="card">`;
    h += `<div class="truhewert"><div class="row"><span class="grow">Volumen <b data-k="tvol"></b></span></div><div class="bar small" style="margin-top:4px"><div class="fill" data-p="tvol"></div></div></div>`;
    if (fids.length) h += `<div class="truhewert"><div>Gesamtwert: <b class="goldtxt" data-k="tvalue"></b> Gold</div><div class="muted small">davon 💰 markiert: <span data-k="tmark"></span> Gold</div></div>`;
    if (!fids.length) h += `<div class="muted">Noch keine Funde. Beim Abbauen findest du ab und zu Edelsteine und Fossilien. Die Truhe hat unbegrenzt Platz.</div>`;
    else {
      const allOn = fids.every(id => s.fsell[id]);
      h += `<div class="row" style="margin-bottom:4px"><div class="grow muted small">Mit 💰 markierte Funde dürfen verkauft werden – beim Gang zum Händler und vom Transport.</div>
        <button class="btn tiny ghost" data-a="fsellall">${allOn ? 'Alle abwählen' : 'Alle markieren'}</button></div>`;
    }
    fids.forEach(id => {
      const f = G.FIND_BY[id];
      const on = !!s.fsell[id], cut = id[0] === 'c', gk = s.gemKeep && s.gemKeep[id];
      h += `<div class="item ${s.truhe[id] ? '' : 'zero'}">${dot({ kind: f.kind, c: f.c || '#d9c7a3' })}
        <div class="grow"><div>${esc(f.n)} <span class="goldtxt num">× <span data-k="truhe:${id}"></span></span>${gk != null ? ` <span class="muted small">· behält ${fmt(gk)}</span>` : ''}</div>
        <div class="muted small">${fmt(f.v * G.priceMult())} Gold pro Stück · Platz ${f.sz}</div></div>
        ${cut ? `<button class="lock ${gk != null ? 'on' : ''}" data-a="gkeep" data-id="${id}">${gk != null ? 'behalten: ' + fmt(gk) : 'behalten: –'}</button>` : ''}
        ${cut && gk != null ? '' : `<button class="lock ${on ? 'on' : ''}" data-a="fsell" data-id="${id}">${on ? '💰 mit' : '💰'}</button>`}</div>`;
    });
    h += `</div>`;
    return h;
  }

  function matHtml(mats) {
    return mats.map(([id, n]) => `<span class="mat" data-need="${id}:${n}">${n}× ${esc(G.item(id).name)} <span class="muted">(<span data-k="inv:${id}"></span>)</span></span>`).join('');
  }
  function orderBtn(e) {
    if (!G.researched('bestellbuch') || !e.mats || !e.mats.length) return '';
    const s = S(), on = s.goals.some(g => g.src === 'shop' && g.ref === e.key), wait = on && s.goals.some(g => g.src === 'shop' && g.ref === e.key && g.wait);
    const c = on ? '' : G.slotCheck(e.mats.length), full = c && c !== 'wait';
    return `<button class="lock ${on ? 'on okbox' : ''} ${full ? 'full' : ''}" data-a="oshop" data-key="${e.key}">📦${on ? (wait ? '⏳' : '✓') : ''}</button>${on && G.shopReady(e.key) ? '<span class="good small">✓ Material bereit</span>' : ''}${full ? `<span class="fullnote">${esc(c)}</span>` : c === 'wait' ? '<span class="muted small">→ Warteliste</span>' : ''}`;
  }
  function shopCard(e, s, extra) {
    let h = '';
      if (e.maxed) {
        h += `<div class="card shop ${e.small ? 'smallup' : ''}">${extra || ''}${star(e)}<h3>${esc(e.title)}</h3><div class="check small shopcur">✓ ${e.small || e.research || e.big ? esc(e.cur) : 'Max.'}</div><div class="muted small">${esc(e.d || e.cur)}</div></div>`;
        return h;
      }
      if (e.research) {
        h += `<div class="card shop">${extra || ''}${star(e)}<h3>${esc(e.title)}</h3><div class="muted small shopcur">${esc(e.cur)}</div>
          <div class="eff muted small">${esc(e.d)}</div>`;
        if (e.running) h += `<div class="bar" style="margin:6px 0 4px"><div class="fill" data-p="research:${e.key.slice(4)}"></div></div><div class="muted small">📜 Forschung läuft · noch <span data-k="research:${e.key.slice(4)}"></span></div></div>`;
        else {
          if (e.mats.length && !e.req) h += `<div class="mats">${matHtml(e.mats)}</div>`;
          h += `<div class="btns">`;
          if (s.pendBuy[e.key]) h += `<span class="muted">🚶 wird zum Händler gebracht …</span>`;
          else if (e.req) h += `<span class="req">🔒 Braucht ${esc(e.req)}</span>`;
          else if (e.busy) h += `<span class="muted small">Es läuft schon eine andere Forschung.</span>`;
          else h += `<button class="btn gold" data-a="buy" data-key="${e.key}" data-cost="${e.price}" data-need="${e.mats.map(m => m.join(':')).join(',')}">Erforschen · ${fmt(e.price)} Gold</button>`;
          h += orderBtn(e) + `</div></div>`;
        }
        return h;
      }
      h += `<div class="card shop ${e.small ? 'smallup' : ''}">${extra || ''}${star(e)}
        <h3>${esc(e.title)}</h3>${e.small ? `<div class="muted small shopcur">${esc(e.cur)}</div>` : ''}
        ${e.small ? '' : `<div class="muted small">Jetzt: ${esc(e.cur)}</div>`}
        <div class="eff">${e.small ? esc(e.eff) : `Nächste Stufe: <b>${esc(e.next)}</b> <span class="muted">– ${esc(e.eff)}</span>`}</div>
        ${e.mats.length && !e.req ? `<div class="mats">${matHtml(e.mats)}</div>` : ''}
        <div class="btns">`;
      if (s.pendBuy[e.key]) { h += `<span class="muted">🚶 wird geliefert …</span></div></div>`; return h; }
      if (e.req) h += `<span class="req">🔒 Braucht ${esc(e.req)}</span>`;
      else h += `<button class="btn gold" data-a="buy" data-key="${e.key}" data-cost="${e.price}" data-need="${e.mats.map(m => m.join(':')).join(',')}">Kaufen · ${fmt(e.price)} Gold</button>`;
      h += orderBtn(e);
      if (e.smith) {
        const it = G.item(e.smith.id);
        if (e.smith.req) h += `<span class="req small">⚒️ Schmieden ab ${esc(e.smith.req)}</span>`;
        else h += `<button class="btn" data-a="smith" data-key="${e.key}" data-need="${e.smith.id}:${e.smith.n}">⚒️ Schmieden · ${e.smith.n}× ${esc(it.name)} <span class="muted">(<span data-k="inv:${e.smith.id}"></span>)</span></button>`;
      }
      h += `</div></div>`;

    return h;
  }
  const star = e => `<button class="lock star ${marked(e.key) ? 'on' : ''}" data-a="mark" data-key="${e.key}">${marked(e.key) ? '⭐' : '☆'}</button>`;
  const marked = k => !!(S().ui && S().ui.marks && S().ui.marks.includes(k));
  function missing(e, s) {
    if (e.maxed) return '✓ fertig';
    if (e.running) return '📜 Forschung läuft';
    if (s.pendBuy[e.key]) return '🚶 wird geliefert';
    if (canBuy(e, s)) return '✓ kaufbar';
    const p = [];
    if (e.req) p.push('Braucht ' + e.req);
    if (e.busy) p.push('andere Forschung läuft');
    if (s.gold < e.price) p.push(fmt(e.price - s.gold) + ' Gold');
    e.mats.forEach(([id, n]) => { const have = s.inv[id] || 0; if (have < n) p.push((n - have) + '× ' + G.item(id).name); });
    if (e.siegel && (s.siegel || 0) < e.siegel) p.push((e.siegel - (s.siegel || 0)) + ' Zunftsiegel');
    if (e.truhe) e.truhe.forEach(([id, n]) => { if ((s.truhe[id] || 0) < n) p.push(n + '× ' + G.FIND_BY[id].n + ' (Truhe)'); });
    return 'fehlt: ' + p.join(' · ');
  }
  function vHaendler() {
    const s = S();
    let h = `<div class="card"><h3>Händler & Werkstatt</h3>
      <div class="muted">Verbesserungen kosten Gold und oft Material aus früheren Sohlen. Kaufen ist ein Gang zum Händler – erst wenn die Ware dort ist, wirkt die Verbesserung.</div></div>`;
    const list = G.shopList();
    const only = !!(s.ui && s.ui.onlyBuy);
    const nBuy = list.filter(e => canBuy(e, s)).length;
    s.ui = s.ui || { open: {} }; s.ui.marks = s.ui.marks || [];
    // Merkliste aufräumen: Einmaliges verschwindet nach dem Kauf bzw. Forschungsstart
    s.ui.marks = s.ui.marks.filter(k => { const e = list.find(x => x.key === k); return e && !e.maxed && !(e.research && e.running); });
    const mk = !!s.ui.markView;
    h += `<div class="row" style="gap:8px;margin-bottom:10px"><button class="btn ${only ? 'gold' : 'ghost'} grow" data-a="onlybuy">🛒 Nur kaufbare (${nBuy})</button><button class="btn ${mk ? 'gold' : 'ghost'} grow" data-a="markview">⭐ Merkliste (${s.ui.marks.length})</button></div>`;
    if (mk) {
      const ml = s.ui.marks.map(k => list.find(x => x.key === k)).filter(e => e && (!only || canBuy(e, s)));
      if (!s.ui.marks.length) h += `<div class="card muted">Noch nichts markiert. Tipp bei einer Karte auf ☆, um sie auf die Merkliste zu setzen.</div>`;
      else if (!ml.length) h += `<div class="card muted">Von deiner Merkliste ist gerade nichts kaufbar.</div>`;
      ml.forEach(e => {
        const k = s.ui.marks.indexOf(e.key), ok = canBuy(e, s);
        const bar = `<div class="markbar"><span class="qn">${k + 1}</span><span class="grow small ${ok ? 'good' : 'muted'}">${esc(missing(e, s))}</span><button class="lock" data-a="mup" data-key="${e.key}">▲</button><button class="lock" data-a="mdown" data-key="${e.key}">▼</button><button class="lock" data-a="mark" data-key="${e.key}">✕</button></div>`;
        h += shopCard(e, s, bar);
      });
      return h;
    }
    if (only && !nBuy) h += `<div class="card muted">Gerade ist nichts kaufbar – es fehlt Gold, Material oder eine Voraussetzung.</div>`;
    G.SECTIONS.forEach(([sec, title]) => {
      const es = list.filter(e => e.sec === sec && (!only || canBuy(e, s)));
      if (only && !es.length) return;
      const open = only || !!(s.ui && s.ui.open[sec]);
      h += `<h2 class="fold" ${only ? '' : `data-a="fold" data-sec="${sec}"`}><span class="arrow">${open ? '▾' : '▸'}</span> ${title} <span class="buyable" data-k="buyable:${sec}"></span></h2>`;
      if (!open) return;
      es.forEach(e => { h += shopCard(e, s); });
      if (sec === 'handel' && s.up.transport) {
        h += `<div class="card shop"><h3>Automatischer Verkauf</h3>
          <div class="muted small">Schaltet deinen Transport ein oder aus. Ausgeschaltet bleibt er stehen – auch während die App zu ist.</div>
          <div class="btns" style="margin-top:8px"><button class="btn ${s.autoSell ? 'gold' : 'ghost'}" data-a="autosell">${s.autoSell ? 'Eingeschaltet' : 'Ausgeschaltet'}</button></div></div>`;
      }
      if (sec === 'handel' && s.up.vorarbeiter) {
        h += `<div class="card shop"><h3>Vorarbeiter Durin</h3>
          <div class="muted small">Wechselt alle, die gerade das beste Erz abbauen, automatisch auf neue Erze, sobald sie verfügbar sind.</div>
          <div class="btns" style="margin-top:8px"><button class="btn ${s.autoBest ? 'gold' : 'ghost'}" data-a="foreman">${s.autoBest ? 'Eingeschaltet' : 'Ausgeschaltet'}</button></div></div>`;
      }
    });
    return h;
  }

  // Auftragsmeister-Reihenfolge: Nummer + ▲▼ (gemeinsam für Tagesaufträge und Großauftrag-Posten)
  function amBadge(kind, k) {
    if (!G.researched('auftragsmeister')) return '';
    const p = G.amPos(kind, k); if (!p) return '';
    const s = S(), V = (s.goals || []).find(g => g.src === kind && g.ref === k && (kind === 'order' ? g.date === s.orders.date : g.week === s.weekly.week));
    return `<div class="row small" style="gap:6px;margin:3px 0 1px"><span class="amnr ${V ? 'on' : ''}">👑 ${p.n}.</span><span class="muted">${V ? (V.ready && kind === 'order' ? 'fertig – wird abgegeben' : 'in Arbeit') : 'wartet'}</span>
      <button class="btn tiny ghost" data-a="amup" data-q="${p.key}" ${p.n === 1 ? 'disabled' : ''}>▲</button><button class="btn tiny ghost" data-a="amdn" data-q="${p.key}" ${p.n === p.of ? 'disabled' : ''}>▼</button></div>`;
  }
  function weeklyCard() {
    const s = S(), W = s.weekly; if (!W) return '';
    const zf = 1 + 0.05 * s.up.zunft;
    let h = `<h2>🏛️ Großauftrag der Woche</h2><div class="card weekly ${W.done ? 'done' : ''}">
      <div class="muted small">Große Mengen, in beliebig vielen Teillieferungen. Jede Lieferung ist ein Gang zum König. Mit 📦 produziert der Lagerverwalter dafür. 🔒 gilt nur fürs Verkaufen – der Mindestbestand bleibt immer im Rucksack.</div>
      <div class="muted small" style="margin-top:4px">${W.done ? '✓ Erfüllt – neuer Großauftrag' : 'Läuft ab'} in <span data-k="weektime"></span></div>`;
    W.list.forEach((w, k) => {
      const it = G.item(w.id);
      const old = G.bestOre() - it.i >= 2;
      h += `<div class="item" style="display:block">
        <div class="row">${dot(it)}<div class="grow"><b>${fmt(w.n)}× ${esc(it.name)}</b>${amBadge('week', k)}${old ? ' <span class="oldtag">Altbestand</span>' : ''}
          <div class="muted small">geliefert: <span class="num" data-k="wk:${k}"></span> · lieferbar: <span data-k="wl:${k}"></span><span data-k="wp:${k}"></span></div></div>
          ${w.got >= w.n ? '<span class="check">✓</span>' : W.done ? '' : `${G.researched('lagerverwalter') ? `<button class="lock ${G.findLink('week', k) >= 0 ? 'on' : ''}" data-a="glink" data-kind="week" data-r="${k}">📦</button> ` : ''}<button class="btn gold tiny" data-a="wdeliver" data-w="${k}" data-wl="${k}">Liefern</button>`}</div>
        <div class="bar small" style="margin-top:6px"><div class="fill" data-p="wk:${k}"></div></div></div>`;
    });
    const xpTxt = Object.entries(W.xp).map(([sk, x]) => fmt(x * zf) + ' EP ' + skillName(sk)).join(' · ');
    h += `<div class="muted small" style="margin-top:8px">${W.done ? '🎁 Belohnung erhalten.' : `🎁 Belohnung: <span class="goldtxt">${fmt(W.gold * zf)} Gold</span> · ${xpTxt} · Wochentruhe mit 3 Funden (mind. 1 seltener)`}</div>`;
    if (G.researched('auftragsmeister') && !W.done) h += `<button class="btn tiny ${W.am ? 'gold' : 'ghost'}" style="margin-top:10px" data-a="wam">Auftragsmeister übernimmt: ${W.am ? 'An' : 'Aus'}</button>`;
    if (G.hallLv('zunft') && !W.done) {
      h += `<div class="muted small" style="margin-top:10px">🏛️ Zunft: ändern gegen Siegel (du hast <b data-k="siegel"></b>). Jede Änderung diese Woche verdoppelt den Preis.</div><div class="btns" style="margin-top:6px">`;
      W.list.forEach((w, k) => {
        const nm = esc(G.item(w.id).name);
        if (!w.got && !w.pend) h += `<button class="btn tiny" data-a="wmod" data-kind="swap" data-w="${k}">⇄ ${nm} (${G.modCost('swap')})</button>`;
        h += `<button class="btn tiny" data-a="wmod" data-kind="less" data-w="${k}">−25 % ${nm} (${G.modCost('less')})</button>`;
      });
      h += `<button class="btn tiny" data-a="wmod" data-kind="more" data-w="0">+25 % Belohnung (${G.modCost('more')})</button></div>`;
    }
    h += `</div>`;
    return h;
  }
  function weekLabel(key) {
    const a = new Date(key + 'T00:00:00'), e = new Date(a); e.setDate(e.getDate() + 6);
    const d = x => x.getDate() + '.' + (x.getMonth() + 1) + '.';
    return a.getMonth() === e.getMonth() ? a.getDate() + '.–' + d(e) : d(a) + '–' + d(e);
  }
  const weekPct = w => w.list.reduce((t, x) => t + Math.min(1, x.got / x.n), 0) / w.list.length;
  function histCard() {
    const s = S(), H = s.weekHist || [];
    const open = !!(s.ui && s.ui.open.whist);
    let h = `<h2 class="fold" data-a="fold" data-sec="whist"><span class="arrow">${open ? '▾' : '▸'}</span> 📊 Wochenauswertung <span class="muted small" style="margin-left:auto">${H.length ? H.filter(w => w.done).length + ' von ' + H.length + ' erfüllt' : ''}</span></h2>`;
    if (!open) return h;
    h += `<div class="card">`;
    if (!H.length) { h += `<div class="muted small">Noch keine abgeschlossene Woche. Die erste Auswertung erscheint am Montag, wenn der aktuelle Großauftrag endet.</div></div>`; return h; }
    const times = H.filter(w => w.done && w.doneAt).map(w => (w.doneAt - new Date(w.week + 'T00:00:00')) / 1000);
    const avg = H.reduce((t, w) => t + weekPct(w), 0) / H.length;
    h += `<div class="stat"><span>Erfüllt</span><span>${H.filter(w => w.done).length} von ${H.length} Wochen</span></div>
      <div class="stat"><span>Schnellste Erfüllung</span><span>${times.length ? G.fmtTime(Math.min(...times)) : '–'}</span></div>
      <div class="stat"><span>Ø Erfüllung</span><span>${Math.round(avg * 100)} %</span></div></div>`;
    H.forEach(w => {
      const pct = weekPct(w);
      h += `<div class="card hist ${w.done ? 'ok' : 'fail'}">
        <div class="row"><b class="grow">${weekLabel(w.week)}</b>${w.done ? '<span class="check">✓ erfüllt</span>' : `<span class="bad">✗ ${Math.round(pct * 100)} %</span>`}</div>
        <div class="muted small" style="margin:2px 0 6px">${w.done ? (w.doneAt ? 'in ' + G.fmtTime((w.doneAt - new Date(w.week + 'T00:00:00')) / 1000) : 'Zeit unbekannt') + ' · Belohnung ' + fmt(w.gold) + ' Gold' : 'nicht geschafft'}</div>`;
      w.list.forEach(x => {
        const it = G.item(x.id), p = Math.min(1, x.got / x.n);
        h += `<div class="row small" style="gap:8px;margin-top:4px">${dot(it)}<span class="grow">${esc(it.name)}</span><span class="num muted">${fmt(x.got)} / ${fmt(x.n)} (${Math.round(p * 100)} %)</span></div>
          <div class="bar small" style="margin:3px 0 0 28px"><div class="fill" style="width:${(p * 100).toFixed(1)}%"></div></div>`;
      });
      h += `</div>`;
    });
    return h;
  }
  function vAuftraege() {
    const s = S();
    G.checkOrders();
    const o = s.orders;
    const zf = 1 + 0.05 * s.up.zunft;
    let h = weeklyCard() + histCard();
    h += `<div class="card"><h3>👑 Aufträge des Zwergenkönigs</h3>
      <div class="muted">Jeden Tag ${G.dailyCount()} neue Aufträge – einer davon immer aus älteren Sohlen. Wenn du alle erfüllst, gibt es eine Bonustruhe.${G.hallLv('zunft') ? ' 🏛️ Jeder Auftrag bringt 1 Zunftsiegel, die Bonustruhe 2 extra.' : ''}</div>
      <div class="muted small" style="margin-top:6px">Neue Aufträge in <span data-k="ordertime"></span></div>
      ${G.researched('auftragsmeister') ? `<button class="btn tiny ${s.amDaily ? 'gold' : 'ghost'}" style="margin-top:10px" data-a="amdaily">👑 Auftragsmeister übernimmt Tagesaufträge: ${s.amDaily ? 'An' : 'Aus'}</button>` : ''}</div>`;
    o.list.forEach((x, k) => {
      const it = G.item(x.id);
      h += `<div class="card order ${x.done ? 'done' : ''}">
        <div class="row">${dot(it)}<div class="grow"><b>${x.n}× ${esc(it.name)}</b>${amBadge('order', k)}${x.old ? ' <span class="oldtag">Altbestand</span>' : ''}
        <div class="muted small">Belohnung: ${x.gold ? `<span class="goldtxt">${fmt(x.gold * zf)} Gold</span> · ` : ''}${fmt(x.xp * zf)} EP ${skillName(x.skill)}${x.mult ? ' (×' + String(x.mult).replace('.', ',') + ')' : ''} · 💎 Fund für die Truhe</div></div></div>`;
      if (x.done) h += `<div class="check" style="margin-top:8px">✓ Erledigt</div>`;
      else {
        const kp = !!s.keep[x.id];
        if (x.pend) h += `<div class="muted" style="margin-top:8px">🚶 Ware ist unterwegs zum König …</div>`;
        else h += `<div class="row" style="margin-top:8px"><div class="grow muted">${s.minKeep[x.id] ? 'Über Mindestbestand' : 'Im Rucksack'}: <span class="num" data-k="give:${x.id}"></span> / ${x.n}</div>
          ${G.researched('lagerverwalter') ? `<button class="lock ${G.findLink('order', k) >= 0 ? 'on' : ''}" data-a="glink" data-kind="order" data-r="${k}">📦</button>` : ''}
          <button class="lock ${kp ? 'on' : ''}" data-a="keep" data-id="${x.id}">${kp ? '🔒' : '🔓'}</button>
          <button class="btn gold" data-a="deliver" data-ord="${k}" data-give="${x.id}:${x.n}">Abgeben</button></div>`;
      }
      h += `</div>`;
    });
    h += `<div class="card">${o.bonus ? '<span class="check">✓ Bonustruhe erhalten!</span>' : '🎁 Bonustruhe: ein seltener Fund, wenn alle erledigt sind.'}</div>
      <div class="muted small" style="padding:0 4px">Tipp: Stell die Auftragsware mit 🔒 auf „behalten“, damit dein Transport sie nicht verkauft. Abgeben kannst du sie trotzdem – jede Abgabe ist ein Gang zum König.</div>`;
    return h;
  }

  function vBuch() {
    const s = S();
    const best = G.bestOre();
    const maxOre = Math.max(9, best + 1);
    const cells = [], groups = { Erze: [], Barren: [], Waren: [], Edelsteine: [], 'Geschliffene Steine': [], Fossilien: [] };
    for (let i = 0; i <= maxOre; i++) {
      groups.Erze.push('o' + i);
      if (!G.ore(i).noBar) { groups.Barren.push('b' + i); groups.Waren.push('w' + i); }
    }
    G.FINDS.forEach(f => (f.kind === 'gem' ? groups.Edelsteine : groups.Fossilien).push(f.id));
    G.CUTS.forEach(c => groups['Geschliffene Steine'].push(c.id));
    let total = 0, found = 0;
    let body = '';
    for (const g in groups) {
      body += `<h2>${g}</h2><div class="card"><div class="grid">`;
      groups[g].forEach(id => {
        total++;
        const seen = s.seen[id];
        if (seen) {
          found++;
          const isF = id[0] === 'g' || id[0] === 'f' || id[0] === 'c';
          const it = isF ? { name: G.FIND_BY[id].n, kind: G.FIND_BY[id].kind, c: G.FIND_BY[id].c || '#d9c7a3' } : G.item(id);
          body += `<div class="cell">${dot(it)}<div>${esc(it.name)}</div><div class="muted small">${fmt(seen)}×</div></div>`;
        } else body += `<div class="cell unk"><div style="font-size:18px">?</div><div>???</div></div>`;
      });
      body += `</div></div>`;
    }
    const st = s.stats;
    return `<div class="row" style="gap:8px;margin-bottom:10px"><button class="btn big" data-a="chains">🔗 Produktionsketten</button><button class="btn big" data-a="goverw">⚙️ Verwaltung</button></div>
      <button class="btn gold big" style="margin-bottom:10px;width:100%" data-a="goahn">⚱️ Ahnenerbe${S().ahn.siegel ? ' · ' + S().ahn.siegel + ' Siegel' : ''}</button>
      <div class="card"><h3>📖 Sammelbuch</h3><div class="muted">${found} von ${total} entdeckt</div>
      <div class="bar" style="margin-top:8px"><div class="fill" style="width:${(found / total * 100).toFixed(1)}%"></div></div></div>
      ${body}
      <h2>Statistik</h2><div class="card">
        <div class="stat"><span>Spielzeit (inkl. offline)</span><span class="num">${G.fmtTime(st.played)}</span></div>
        <div class="stat"><span>Tiefste Sohle</span><span class="num">${G.layerName(best)} (${(best + 1) * 40} m)</span></div>
        <div class="stat"><span>Erz abgebaut</span><span class="num">${fmt(st.mined)}</span></div>
        <div class="stat"><span>Gegenstände verkauft</span><span class="num">${fmt(st.sold)}</span></div>
        <div class="stat"><span>Gold verdient</span><span class="num">${fmt(st.gold)}</span></div>
        <div class="stat"><span>Funde</span><span class="num">${fmt(st.finds)}</span></div>
        <div class="stat"><span>Gesamtstufe</span><span class="num">${G.SKILLS.reduce((a, x) => a + G.sk(x.id).lvl + G.sk(x.id).m, 0)}</span></div>
      </div>`;
  }

  const SET_INFO = {
    tempo: ['Spieltempo', 'Faktor für alle Arbeitszeiten. 2 = doppelt so schnell.'],
    epFaktor: ['EP-Faktor', 'Wie viel EP jede Aktion bringt.'],
    epBedarf: ['EP-Bedarf', 'Wie viel EP eine Stufe braucht. 2 = Stufen dauern doppelt so lang.'],
    preisFaktor: ['Verkaufspreise', 'Faktor für alle Preise beim Händler.'],
    kostenFaktor: ['Kosten Verbesserungen', 'Faktor für die Preise von Spitzhacke, Rucksack usw.'],
    fundFaktor: ['Fundchance', 'Faktor für Edelsteine & Fossilien.'],
    offlineBasisH: ['Offline-Grenze (Std)', 'Grundwert ohne Nachtschicht-Verbesserung.'],
    gehilfenEP: ['Gehilfen-EP-Faktor', 'Wie schnell Gehilfen ihre eigenen Stufen steigern. 2 = doppelt so schnell.'],
    schleifZeit: ['Schleifzeit Quarz (s)', 'Sekunden für den ersten Stein. Jeder höhere Stein dauert länger (siehe Anstieg).'],
    schleifAnstieg: ['Schleifzeit-Anstieg (×)', 'Faktor je höherem Stein. 1,28 = Herz des Berges dauert ca. 12 min.'],
    schleifEPBedarf: ['EP-Bedarf Schleifen', 'Anteil der normalen EP, die Schleifen pro Stufe braucht (0,05 = ein Zwanzigstel). Gehilfen bekommen beim Schleifen entsprechend mehr eigene EP.'],
    prestigeStufe: ['Prestige ab Bergbau', 'Ab dieser Bergbau-Stufe ist Prestige möglich (1 Siegel).'],
    prestigeEP: ['Prestige: EP je Siegel (×)', 'Jedes weitere Siegel kostet so viele Bergbau-EP wie der Weg bis zur Prestige-Stufe × diesem Faktor (1 = gleich viel, 2 = doppelt so viel).'],
    umschulVerlust: ['Umschulung: Verlust', 'Anteil der Siegel, der bei einer Umschulung verloren geht (0,25 = 25 %).'],
    holzTempo: ['Holzfäller: Tempo', 'Tempo-Faktor für den Holzfäller (1 = normal).'],
    fischTempo: ['Fischer: Tempo', 'Tempo-Faktor für den Fischer (1 = normal).'],
    gebBonus: ['Holzhütte/Fischerei: Bonus je Stufe', 'Tempo je Gebäudestufe ab Stufe 2 (0,05 = +5 %).'],
    provBonus: ['Proviant: Bonus', 'Bonus für satte Gehilfen – Tempo oder Gehilfen-EP (0,10 = +10 %).'],
    provUmschaltH: ['Proviant: Umschalten (Std)', 'So viele Stunden muss man zwischen zwei Umschaltungen warten.'],
    fasJe: ['Fassung: Bonus je Sockel', 'Bonus auf den Grundwert eines Teils je Sockel mit Wunschstein (0,10 = +10 %).'],
    fasKomplett: ['Fassung: Bonus komplett', 'Zusätzlicher Bonus, wenn alle Wunsch-Sockel passen (0,10 = +10 %).'],
    amGleich: ['Auftragsmeister: gleichzeitig', 'So viele Tagesaufträge/Großauftrag-Posten nimmt der Auftragsmeister gleichzeitig an. Den nächsten erst, wenn ein Tagesauftrag fertig gesammelt bzw. ein Großauftrag-Posten komplett geliefert ist.'],
    transMin: ['Transport: Mindestdauer (s)', 'Jede Fahrt dauert mindestens so lange. Schnelle Gespanne nehmen dafür mehr Stück pro Fahrt mit – die Leistung pro Minute bleibt gleich.'],
    wochenStunden: ['Großauftrag (Std)', 'So viele Stunden Produktion soll ein Großauftrag dauern – nach deiner gemessenen Leistung (alle Zwerge zusammen).'],
    tagMinMin: ['Tagesauftrag min. (Min)', 'Kleinste Dauer eines Tagesauftrags in Minuten Produktion.'],
    tagMinMax: ['Tagesauftrag max. (Min)', 'Größte Dauer eines Tagesauftrags in Minuten Produktion.'],
    tagEPMin: ['Tagesauftrag EP min. (×)', 'Kleinster EP-Faktor für Tagesaufträge (zufällig zwischen min. und max.).'],
    tagEPMax: ['Tagesauftrag EP max. (×)', 'Größter EP-Faktor für Tagesaufträge.'],
    wegHaendler: ['Weg Händler (s)', 'Hin und zurück von der 1. Sohle, in Sekunden.'],
    wegKoenig: ['Weg König (s)', 'Hin und zurück von der 1. Sohle, in Sekunden.'],
    wegHalle: ['Weg Zwergenhalle (s)', 'Hin und zurück von der 1. Sohle, in Sekunden.'],
    wegLager: ['Weg Lagerhaus (s)', 'Hin und zurück von der 1. Sohle, in Sekunden.'],
    wegProSohle: ['Weg pro Sohle (s)', 'Zusätzliche Sekunden für jede tiefere Sohle (Lagerhaus: zwei Drittel davon).'],
    nachfuell: ['Nachfüllgrenze Lager', 'Der Lagerverwalter produziert erst wieder, wenn ein Vorrat unter diesen Anteil des Ziels fällt. 0,75 = 75 %.'],
    meisterEP: ['Meisterschafts-EP', 'Faktor für die EP der Meisterschaft pro Gegenstand.'],
  };
  function vVerwaltung() {
    const s = S();
    let h = `<div class="card"><h3>⚙️ Verwaltung</h3><div class="muted">Einstellungen gelten sofort. Leer lassen = Standardwert.</div></div><div class="card">`;
    for (const k in G.DEFAULTS) {
      const v = s.settings[k] != null && s.settings[k] !== '' ? s.settings[k] : '';
      h += `<div class="set"><label for="set-${k}">${SET_INFO[k][0]}</label>
        <input id="set-${k}" data-set="${k}" type="number" inputmode="decimal" step="any" min="0" value="${v}" placeholder="${G.DEFAULTS[k]}">
        <div class="muted small">${SET_INFO[k][1]} Standard: ${String(G.DEFAULTS[k]).replace('.', ',')}</div></div>`;
    }
    h += `<div class="row" style="margin-top:10px;gap:8px"><button class="btn gold" data-a="saveset">Speichern</button><button class="btn ghost" data-a="defset">Standardwerte</button></div></div>
      <h2>Spielstand</h2><div class="card">
        <div class="muted">Der Spielstand liegt nur auf diesem Gerät. Sichere ihn ab und zu.</div>
        <div class="row" style="margin:10px 0;gap:8px;flex-wrap:wrap">
          <button class="btn" data-a="export">Sichern (Code)</button>
          <button class="btn" data-a="download">Als Datei speichern</button>
        </div>
        <textarea id="code" placeholder="Hier erscheint der Sicherungscode – oder füge einen Code zum Wiederherstellen ein."></textarea>
        <div class="row" style="margin-top:8px;gap:8px;flex-wrap:wrap">
          <button class="btn" data-a="copy">Kopieren</button>
          <button class="btn" data-a="import">Code wiederherstellen</button>
          <label class="btn">Datei laden<input type="file" id="file" accept=".txt,.json,application/json,text/plain" hidden></label>
        </div>
      </div>
      <h2>Zurücksetzen</h2><div class="card"><div class="muted">Löscht deinen kompletten Fortschritt auf diesem Gerät.</div>
        <button class="btn" style="margin-top:10px;border-color:#a8402c" data-a="reset">Spiel zurücksetzen</button></div>
      <div class="muted small" style="text-align:center;margin:16px 0">Tiefenwerk ${G.VERSION}</div>`;
    return h;
  }

  // Knopf zweimal tippen zum Bestätigen
  let armKey = '', armT = 0;
  function confirm2(d) { const k = d.a + (d.key || ''); if (armKey === k && Date.now() - armT < 4000) { armKey = ''; return true; } armKey = k; armT = Date.now(); toast('Zum Bestätigen noch einmal tippen', 'warn'); return false; }
  /* ---------- ⚱️ Ahnenerbe ---------- */
  let PKEEP = [];
  const PATH_N = { A: '⛏️ Pfad A – Der Schnelle Abstieg', B: '👑 Pfad B – Der Ahnenruhm', V: '🏛️ Vermächtnis', R: '🌱 Wurzel' };
  function vAhnen() {
    const s = S(), A = s.ahn, pt = G.ahnPoints();
    let h = `<button class="btn ghost" style="margin-bottom:10px" data-a="gobuch">← Zurück zum Buch</button>
      <div class="card"><h3>⚱️ Ahnenerbe</h3>
      <div class="stat"><span>Ahnensiegel</span><b class="goldtxt">${A.siegel}</b></div>
      <div class="stat"><span>Durchläufe</span><b>${A.runs}</b></div>
      <div class="stat"><span>Ausgegeben</span><b>${G.spentAll()}</b></div>
      <div class="muted small" style="margin-top:6px">Prestige ab Bergbau ${pt.need}: 1 Siegel, dann +1 je ${fmt(G.nextSigEP().per)} weitere Bergbau-EP. Zurückgesetzt wird alles außer Statistik, Sammelbuch, Wochenauswertung, Einstellungen, Talenten und geschützter Ausrüstung.</div>`;
    { const ns = G.nextSigEP(); h += `<div class="stat" style="margin-top:6px"><span>${ns.first ? 'Bis zum ersten Siegel' : 'Bis zum nächsten Siegel'}</span><b>${fmt(Math.ceil(ns.left))} EP</b></div>${ns.first ? '' : `<div class="bar small"><div class="fill" style="width:${(ns.pct * 100).toFixed(1)}%"></div></div>`}`; }
    if (pt.ok) h += `<div style="margin-top:8px">Jetzt würdest du <b class="goldtxt">${pt.total} Siegel</b> bekommen<div class="muted small">${pt.parts.map(p => esc(p[0]) + ': +' + p[1]).join(' · ')}</div></div>
      <button class="btn gold big" style="margin-top:8px;width:100%" data-a="prest">⚱️ Prestige…</button>`;
    else h += `<div class="muted" style="margin-top:8px">🔒 Prestige ab Bergbau ${pt.need} (du: ${pt.L})</div>`;
    if (localStorage.getItem('tiefenwerk_backup_prestige')) h += `<button class="btn ghost tiny" style="margin-top:8px" data-a="prestore">↩︎ Sicherung von vor dem letzten Prestige laden</button>`;
    h += `</div>`;
    ['R', 'A', 'B', 'V'].forEach(p => {
      const lock = (p === 'A' || p === 'B') && A.path && A.path !== p;
      h += `<h2 style="${lock ? 'opacity:.5' : ''}">${PATH_N[p]}${(p === 'A' || p === 'B') ? ` <span class="muted small">(${G.spentIn(p)} Siegel)</span>` : ''}${A.path === p ? ' <span class="oldtag">gewählt</span>' : ''}</h2>`;
      if (p === 'A' && !A.path) h += `<div class="muted small" style="margin:-4px 4px 8px">Das erste Talent in Pfad A oder B entscheidet – der andere Pfad wird gesperrt.</div>`;
      G.TALENTS.filter(t => t.path === p).forEach(t => {
        const st = G.talentState(t.key), full = st.r >= t.max;
        h += `<div class="card shop" style="${lock ? 'opacity:.5' : ''}"><h3>${esc(t.n)}</h3><div class="muted small shopcur">${t.tier ? 'Stufe ' + t.tier + ' · ' : ''}Rang ${st.r}/${t.max} · ${t.cost} Siegel je Rang${t.need ? ' · ab ' + t.need + ' ausgegeben' : ''}</div>
          <div class="eff muted small">${esc(t.d)}</div><div class="btns">${full ? '<span class="check">✓ voll</span>' : st.why ? `<span class="req">🔒 ${esc(st.why)}</span>` : `<button class="btn gold" data-a="tlearn" data-key="${t.key}">Lernen · ${t.cost} Siegel</button>`}</div></div>`;
      });
      if ((p === 'B') && A.path) h += `<div class="card"><div class="muted small">Umschulung: Pfad zurücksetzen, ${Math.round((1 - G.set('umschulVerlust')) * 100)} % der Siegel aus diesem Pfad zurück. Einmal pro Durchlauf.</div><button class="btn tiny ${A.respec === A.runs ? 'ghost' : ''}" style="margin-top:6px" data-a="respec">↺ Umschulung</button></div>`;
    });
    return h;
  }
  function prestigeModal() {
    const s = S(), A = s.ahn, pt = G.ahnPoints();
    let h = `<div class="sheethead"><h2>⚱️ Prestige</h2></div>
      <div class="muted small" style="margin:0 4px 10px">Du bekommst <b class="goldtxt">${pt.total} Siegel</b>. Alles andere fängt von vorn an. Wähle bis zu <b>2 Ausrüstungsplätze</b>, die erhalten bleiben (mit Steinen). 3 Prestiges in Folge derselbe Platz = dauerhaft geschützt 🛡️.</div>`;
    PKEEP = PKEEP.filter(k => !A.perm[k] && s.equip[k] && s.equip[k].t >= 0);
    G.EQ_SLOTS.forEach(([slot, name, icon]) => {
      const e = s.equip[slot], has = e && e.t >= 0;
      if (A.perm[slot]) { h += `<div class="opt on"><span style="font-size:20px">${icon}</span><div class="grow">${esc(name)}${has ? ' · ' + esc(G.eqName(slot, e.t)) : ''}<div class="muted small">🛡️ dauerhaft geschützt</div></div></div>`; return; }
      const on = PKEEP.includes(slot), st = A.streak[slot] || 0;
      h += `<div class="opt ${on ? 'on' : ''}" ${has ? `data-a="pkeep" data-slot="${slot}"` : 'style="opacity:.45"'}><span style="font-size:20px">${icon}</span><div class="grow">${esc(name)}${has ? ' · ' + esc(G.eqName(slot, e.t)) : ' · leer'}<div class="muted small">${st}/3 in Folge${on ? ' → wird ' + (st + 1) + '/3' : ''}</div></div>${on ? '✓' : ''}</div>`;
    });
    h += `<div class="muted small" style="margin:10px 4px">Vorher wird automatisch eine Sicherung gespeichert.</div><button class="btn gold big" style="width:100%" data-a="pgo2">⚱️ Prestige jetzt (${PKEEP.length}/2 gewählt)</button>`;
    openModal(h);
  }
  const VIEWS = { ahnenerbe: vAhnen, stollen: vStollen, rucksack: vRucksack, haendler: vHaendler, auftraege: vAuftraege, buch: vBuch, verwaltung: vVerwaltung, halle: vHalle };

  let lastHtml = '';
  function render(force) {
    lastRev = G.rev;
    const html = VIEWS[tab]();
    if (!force && html === lastHtml) return;
    lastHtml = html;
    const y = window.scrollY, anc = force === 'top' ? [] : anchors(), h0 = view.scrollHeight;
    view.innerHTML = html;
    window.scrollTo(0, y);
    refresh(true);
    keepAnchor(anc, h0);
  }
  /* ---------- Scroll-Anker: was oben im Bild ist, bleibt an derselben Stelle ---------- */
  const ANC_SEL = 'h2, h3, .card, .item, .order, .readyrow, .opt';
  const topEdge = () => { const t = $('#top'); return t ? t.getBoundingClientRect().bottom : 0; };
  function sig(e) {
    const k = e.querySelector('[data-key],[data-id],[data-g],[data-ref]');
    const key = k ? (k.dataset.key || k.dataset.id || k.dataset.g || k.dataset.ref || '') : '';
    return e.tagName + '|' + e.className + '|' + key + '|' + e.textContent.replace(/[\d.,:%×\/+−-]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 50);
  }
  function anchors() {
    const top = topEdge(), out = [], seen = {};
    for (const e of view.querySelectorAll(ANC_SEL)) {
      const s = sig(e); seen[s] = (seen[s] || 0) + 1;
      const r = e.getBoundingClientRect();
      if (r.height === 0 || r.top < top - 1) continue;   // nur was im Bild beginnt (keine großen Behälter darüber)
      out.push({ s, n: seen[s], top: r.top });
      if (out.length >= 8) break;
    }
    return out;
  }
  let padNat = 0;
  function keepAnchor(anc, h0) {
    if (!anc.length) return;
    const all = [...view.querySelectorAll(ANC_SEL)], cnt = {};
    const idx = all.map(e => { const s = sig(e); cnt[s] = (cnt[s] || 0) + 1; return [s, cnt[s], e]; });
    for (const a of anc) {
      const m = idx.find(([s, n]) => s === a.s && n === a.n);
      if (!m) continue;
      const d = m[2].getBoundingClientRect().top - a.top;
      if (Math.abs(d) < 1) return;
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      if (window.scrollY + d > maxY) {   // Seite wurde kürzer: unten Platz lassen, damit nichts nachrückt
        padNat = view.scrollHeight; view.style.minHeight = (view.offsetHeight + (window.scrollY + d - maxY)) + 'px';
      }
      window.scrollBy(0, d);
      return;
    }
  }
  window.addEventListener('scroll', () => {
    if (!view.style.minHeight) return;
    if (window.scrollY + window.innerHeight < view.offsetTop + padNat) { const y = window.scrollY; view.style.minHeight = ''; window.scrollTo(0, y); }
  }, { passive: true });

  /* ---------- Laufende Anzeige ---------- */
  function tripInfo() {
    const tr = S().trip; if (!tr) return null;
    const half = tr.dur / 2;
    return tr.t < half ? { back: false, p: tr.t / half, left: half - tr.t + half } : { back: true, p: (tr.t - half) / half, left: tr.dur - tr.t };
  }
  function slotStatus(i) {
    const sl = S().slots[i];
    if (!sl) return '';
    if (i === 0 && S().trip) { const t = tripInfo(); return (t.back ? '🚶 Auf dem Rückweg' : '🚶 Unterwegs ' + DEST[S().trip.dest]) + ' · noch ' + G.fmtTime(t.left); }
    if (sl.block) return (i === 0 && S().jumping ? '🍺 Springer · ' : '') + '⚠️ ' + sl.block;
    if (!sl.act) return '';
    const d = G.duration(sl.act, i);
    const per = d < 1 ? (1 / d).toFixed(1).replace('.', ',') + ' pro Sekunde' : 'alle ' + d.toFixed(1).replace('.', ',') + ' s';
    return (i === 0 && S().jumping ? '🍺 Springer · ' : '') + per;
  }
  function sellValue() {
    const s = S(); let g = 0;
    for (const id in s.inv) g += G.sellPrice(id) * G.free(id);
    for (const id in s.truhe) g += G.FIND_BY[id].v * G.priceMult() * G.findFree(id);
    return g;
  }
  /* ---------- Gold pro Minute (gleitend, letzte 5 Minuten) ---------- */
  const WIN = 300000, RSTART = Date.now();
  const rate = { prod: [], free: [], auto: [] };
  const push = (arr, v) => { if (v > 0) arr.push([Date.now(), v]); };
  G.hooks.prod = (v, fv) => { push(rate.prod, v); push(rate.free, fv); };
  G.hooks.autosold = g => push(rate.auto, g);
  function perMin(arr) {
    const now = Date.now();
    while (arr.length && arr[0][0] < now - WIN) arr.shift();
    const span = Math.min(WIN, now - RSTART);
    if (span < 20000) return null;
    let sum = 0; for (const x of arr) sum += x[1];
    return sum / span * 60000;
  }
  function rateText(k) {
    const s = S();
    let v;
    if (k === 'prod') v = perMin(rate.prod);
    else v = s.up.transport && s.autoSell ? perMin(rate.auto) : perMin(rate.free);
    if (v == null) return '…';
    return '+' + fmt(v) + '/min';
  }
  function untilMidnight() {
    const n = new Date(), m = new Date(n); m.setHours(24, 0, 0, 0);
    return G.fmtTime((m - n) / 1000);
  }
  function val(k) {
    const s = S();
    const [a, b] = k.split(':');
    switch (a) {
      case 'gold': return fmt(s.gold);
      case 'sack': return G.invCount() + ' / ' + G.capacity();
      case 'inv': return fmt(s.inv[b] || 0);
      case 'truhe': return fmt(s.truhe[b] || 0);
      case 'lvl': return 'Stufe ' + lvlText(G.sk(b));
      case 'xpt': { const L = G.sk(b); return fmt(L.into) + ' / ' + fmt(L.need) + ' EP'; }
      case 'mlv': return String(G.mlvl(b));
      case 'mxp': { const L = G.levelOf((s.mast && s.mast[b]) || 0); return fmt(L.into) + ' / ' + fmt(L.need) + ' EP'; }
      case 'mbon': return mastText(b);
      case 'eff': return effText(b);
      case 'slotst': return slotStatus(+b);
      case 'sellval': return fmt(sellValue());
      case 'tripbtn': return s.trip ? (tripInfo().back ? '🚶 Auf dem Rückweg …' : '🚶 Unterwegs ' + DEST[s.trip.dest] + ' …') : 'Zum Händler gehen · ' + fmt(sellValue()) + ' Gold';
      case 'walk': return G.fmtTime(G.walkTime('haendler'));
      case 'transper': { const t = G.transTrip(); if (!t) return ''; const p = t.dur / G.set('tempo'); return fmt(t.amt) + ' Stück alle ' + (p < 10 ? p.toFixed(1).replace('.', ',') + ' s' : G.fmtTime(p)); }
      case 'trans': { const p = G.transPer(); if (!p) return ''; if (!s.autoSell) return '⏸ Pausiert'; return G.hasSellable() || s.tT < p ? Math.round(3600 / p * G.set('tempo')) + ' pro Std' : 'wartet auf Ware'; }
      case 'ordertime': return untilMidnight();
      case 'rate': return rateText(b);
      case 'give': return fmt(G.giveable(b));
      case 'wl': return fmt(G.weekLoadable(+b));
      case 'wp': { const w = s.weekly && s.weekly.list[+b]; return w && w.pend ? ' · 🚶 ' + fmt(w.pend) + ' unterwegs' : ''; }
      case 'amtrip': { const t = s.amTrip; return t ? '🚶 Der Auftragsmeister ist unterwegs ' + DEST[t.dest || 'koenig'] + ' (noch ' + G.fmtTime((t.dur - t.t) / G.set('tempo')) + ').' : ''; }
      case 'amstat': { const t = s.amTrip; return t ? '🚶 ' + esc(G.amTripText(t)) : '🏠 ' + esc(s.amInfo || 'Wartet – nichts zu tun'); }
      case 'amtime': { const t = s.amTrip; return t ? (t.done ? 'Rückweg' : 'Hinweg') + ' · noch ' + G.fmtTime((t.dur - t.t) / G.set('tempo')) : ''; }
      case 'amhead': { const t = s.amTrip; return t ? '👑🚶 ' + G.fmtTime((t.dur - t.t) / G.set('tempo')) : ''; }
      case 'hact': { const sl = s.slots[+b]; return sl ? (sl.aushilfe ? '🆘 hilft fachfremd bei der Taverne · ' : '') + (sl.act ? actText(sl.act) : sl.wait && sl.managed ? (sl.waitWhy || 'wartet auf Material') : actText(null)) + (sl.fach && sl.fach !== 'all' ? ' · ' + fachText(sl) : '') : ''; }
      case 'mgrinfo': { const m = s.mgrInfo; if (!m) return ''; const b = Object.entries(m.budget || {}).map(([x, n]) => G.item(x).name + ' ' + fmt(s.inv[x] || 0) + '/' + fmt(n)); return `🎒 Platz ${fmt(G.invCount())} / ${fmt(G.capacity())}` + (b.length ? ' · Budget: ' + b.join(' · ') : ''); }
      case 'ginfo': { const g = s.goals[+b]; return g ? g.info || '' : ''; }
      case 'cutinfo': return s.cutInfo || '';
      case 'resstock': return fmt(G.resStock(b)) + ' / ' + fmt(G.resCap(b));
      case 'resact': { const st = s.res && s.res[b]; if (!st) return ''; if (st.full) return '⏸️ Vorrat voll – Pause'; const i = G.resPick(b); return G.RES[b].verb + ' ' + G.RES[b].list[i].n + ' · alle ' + G.fmtTime(G.resDur(b, i)); }
      case 'provinfo': { const p = s.prov; const n = s.slots.length - 1; if (!n) return 'Noch keine Gehilfen.'; return p && p.fed ? '✓ ' + n + ' Gehilfen satt – Bonus aktiv' : '✗ kein Fisch im Vorrat – kein Bonus'; }
      case 'tavinfo': return s.tavInfo || '';
      case 'sellinfo': return s.sellGoal ? s.sellGoal.info || '' : '';
      case 'have': return '× ' + fmt(s.inv[b] || 0);
      case 'pact': return actText(s.slots[0].act, true);
      case 'tvol': return fmt(G.truheUsed()) + ' / ' + fmt(G.truheCap());
      case 'tvalue': case 'tmark': { let g = 0; for (const id in s.truhe) g += G.FIND_BY[id].v * G.priceMult() * (a === 'tvalue' ? s.truhe[id] : G.findFree(id)); return fmt(g); }
      case 'wk': { const w = s.weekly && s.weekly.list[+b]; return w ? fmt(w.got) + ' / ' + fmt(w.n) : ''; }
      case 'weektime': return G.fmtTime(G.weekLeft());
      case 'hl': { const [i, c] = b.split('|'); const sl = s.slots[+i]; return sl ? String(G.hLevel((sl.hx && sl.hx[c]) || 0).L) : ''; }
      case 'research': { const c = s.research.run.find(x => x.key === b); return c ? G.fmtTime((c.dur - c.t) / G.set('tempo')) : ''; }
      case 'build': { const c = s.build; return c ? G.fmtTime((c.dur - c.t) / G.set('tempo')) : ''; }
      case 'lagervol': return fmt(G.lagerUsed()) + ' / ' + fmt(G.lagerCap());
      case 'lag': return fmt(s.lager[b] || 0);
      case 'siegel': return fmt(s.siegel || 0);
      case 'tav': { const a = s.tav.active; if (!a) return ''; return fmt(a.cnt) + ' / ' + fmt(a.n) + ' · noch ' + G.fmtTime(Math.max(0, a.mins * 60 - (s.stats.played - a.start))); }
      case 'q': return qProg(+b);
      case 'goalt': { const g = s.goals[+b]; return g ? (g.ready ? fmt(G.goalN(g)) : fmt(G.goalHave(g))) + ' / ' + fmt(G.goalN(g)) : ''; }
      case 'gsum': { let n = 0; s.goals.forEach(g => { if (g.id === b && !g.wait) n += G.goalN(g); }); return fmt(G.stockOf(b)) + ' / ' + fmt(n); }
      case 'buyable': { const n = buyCache[b] || 0; return n ? n + ' kaufbar' : ''; }
    }
    return '';
  }
  function pct(k) {
    const s = S();
    const [a, b] = k.split(':');
    switch (a) {
      case 'sack': return G.invCount() / G.capacity();
      case 'xp': return G.sk(b).pct;
      case 'tvol': return G.truheUsed() / G.truheCap();
      case 'mast': return G.levelOf((s.mast && s.mast[b]) || 0).pct;
      case 'wk': { const w = s.weekly && s.weekly.list[+b]; return w ? w.got / w.n : 0; }
      case 'hx': { const [i, c] = b.split('|'); const sl = s.slots[+i]; return sl ? G.hLevel((sl.hx && sl.hx[c]) || 0).pct : 0; }
      case 'research': { const c = s.research.run.find(x => x.key === b); return c ? c.t / c.dur : 0; }
      case 'build': { const c = s.build; return c ? c.t / c.dur : 0; }
      case 'lagervol': return G.lagerCap() ? G.lagerUsed() / G.lagerCap() : 0;
      case 'resprog': { const st = s.res && s.res[b]; if (!st || st.full) return 0; return Math.min(1, st.prog / G.resDur(b, G.resPick(b))); }
      case 'amtrip': { const t = s.amTrip; return t ? t.t / t.dur : 0; }
      case 'tav': { const a = s.tav.active; return a ? a.cnt / a.n : 0; }
      case 'goal': { const g = s.goals[+b]; const n = g ? G.goalN(g) : 0; return n ? G.goalHave(g) / n : g ? 1 : 0; }
      case 'slot': {
        const sl = s.slots[+b];
        if (+b === 0 && s.trip) { const t = tripInfo(); return t.back ? 1 - t.p : t.p; }
        if (!sl || !sl.act || sl.block) return sl && sl.block === 'Rucksack voll' ? 1 : 0; return sl.prog / G.duration(sl.act, +b);
      }
    }
    return 0;
  }
  let buyCache = {};
  function canBuy(e, s) {
    if (e.maxed || e.running || e.busy || s.pendBuy[e.key]) return false;
    if (e.siegel && (s.siegel || 0) < e.siegel) return false;
    if (e.truhe && e.truhe.some(([id, n]) => (s.truhe[id] || 0) < n)) return false;
    const smithOk = e.smith && !e.smith.req && (s.inv[e.smith.id] || 0) >= e.smith.n;
    const buyOk = !e.req && s.gold >= e.price && e.mats.every(([id, n]) => (s.inv[id] || 0) >= n);
    return buyOk || smithOk;
  }
  function refresh(instant) {
    const s = S();
    if (document.querySelector('[data-k^="buyable:"]')) {
      buyCache = {};
      G.shopList().forEach(e => { if (canBuy(e, s)) buyCache[e.sec] = (buyCache[e.sec] || 0) + 1; });
    }
    document.querySelectorAll('[data-k]').forEach(el => {
      const v = val(el.dataset.k);
      if (el.dataset.k.startsWith('lvl:')) { if (el.innerHTML !== v) el.innerHTML = v; }
      else if (el.textContent !== v) el.textContent = v;
    });
    document.querySelectorAll('[data-p]').forEach(el => {
      const p = Math.max(0, Math.min(1, pct(el.dataset.p))) * 100;
      const old = parseFloat(el.style.width) || 0;
      if (instant || p < old - 0.5) { el.style.transition = 'none'; el.style.width = p + '%'; void el.offsetWidth; el.style.transition = ''; }
      else el.style.width = p + '%';
    });
    document.querySelectorAll('[data-cost]').forEach(el => el.classList.toggle('cant', s.gold < +el.dataset.cost));
    document.querySelectorAll('[data-need]').forEach(el => {
      const lack = el.dataset.need.split(',').filter(Boolean).some(x => { const [id, n] = x.split(':'); return (s.inv[id] || 0) < +n; });
      el.classList.toggle(el.classList.contains('mat') ? 'lack' : 'cant', !!(lack || (el.dataset.cost && s.gold < +el.dataset.cost)));
    });
    document.querySelectorAll('[data-give]').forEach(el => { const [id, n] = el.dataset.give.split(':'); el.classList.toggle('cant', G.giveable(id) < +n); });
    document.querySelectorAll('[data-wl]').forEach(el => el.classList.toggle('cant', G.weekLoadable(+el.dataset.wl) <= 0));
    document.querySelectorAll('[data-trip]').forEach(el => el.classList.toggle('cant', !!s.trip || !G.hasSellable()));
    document.querySelectorAll('[data-cart]').forEach(el => {
      const tt = G.transTrip(), per = tt ? tt.dur : 0; const p = per ? Math.min(1, s.tT / per) : 0;
      const x = p < 0.5 ? p * 2 : 2 - p * 2;
      el.style.left = (x * 92) + '%';
      el.style.transform = p < 0.5 ? 'scaleX(-1)' : '';
    });
    const sc = $('#scene');
    if (sc) {
      const t = tripInfo();
      sc.classList.toggle('idle', !!s.slots[0].block || !!t);
      sc.classList.toggle('triphin', !!t && !t.back);
      const dw = sc.querySelector('#dwarf');
      if (dw) {
        if (!t) dw.removeAttribute('transform');
        else if (!t.back) dw.setAttribute('transform', `translate(${-240 * t.p} 0) translate(320 0) scale(-1 1)`);
        else dw.setAttribute('transform', `translate(${-240 * (1 - t.p)} 0)`);
      }
    }
  }

  /* ---------- Hinweise ---------- */
  const toastR = (r, ok) => toast(r ? esc(r) : ok, r ? 'warn' : '');
  function toast(html, cls = '') {
    const t = document.createElement('div');
    t.className = 'toast ' + cls; t.innerHTML = html;
    const box = $('#toasts');
    box.appendChild(t);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => t.remove(), 3100);
  }
  function banner(icon, title, sub) {
    const b = $('#banner');
    b.innerHTML = `<div class="lvup"><div class="ic">${icon}</div><div class="big">${title}</div><div class="muted">${sub || ''}</div></div>`;
    clearTimeout(banner.t); banner.t = setTimeout(() => (b.innerHTML = ''), 2700);
    if (navigator.vibrate) navigator.vibrate(40);
  }
  function unlocksAt(skill, L) {
    const out = [];
    for (let i = 0; i < 40; i++) {
      const o = G.ore(i);
      if (o.lvl !== L.lvl || (o.m || 0) !== (L.lvl === 99 ? L.m : 0)) continue;
      if (skill === 'bergbau') out.push(o.n + (G.S.up.lampe < o.lamp ? ' (braucht Lampe)' : ''));
      if (skill === 'schmelzen' && !o.noBar) out.push(o.bar);
      if (skill === 'schmieden' && !o.noBar) out.push(o.ware);
    }
    return out;
  }
  G.hooks.levelUp = (skill, L) => {
    banner(skillIcon(skill), `${skillName(skill)} Stufe ${L.lvl + L.m}!`, '');
    const u = unlocksAt(skill, L);
    if (u.length) setTimeout(() => toast('✨ Neu freigeschaltet: <b>' + esc(u.join(', ')) + '</b>'), 600);
  };
  G.hooks.helperUp = (sl, cat, L, rank) => {
    const c = HCATS.find(x => x[0] === cat);
    if (rank) banner('🧔', `${esc(sl.name)}: ${rank}!`, `${c[2]} Stufe ${L}`);
    else if (L % 5 === 0) toast(`🧔 ${esc(sl.name)}: ${c[1]} ${c[2]} Stufe ${L}`);
  };
  G.hooks.weekly = (W, finds) => {
    banner('🏛️', 'Großauftrag erfüllt!', `+${fmt(W.gold * (1 + 0.05 * S().up.zunft))} Gold · ${finds.map(f => esc(f.n)).join(', ')}`);
  };
  G.hooks.lost = f => toast(`🧰 Truhe voll – <b>${esc(f.n)}</b> verloren!`, 'find');
  G.hooks.queueDone = () => toast('✓ Schichtplan erledigt – du ruhst dich aus');
  // Name einer Forschung – normale Liste oder Bibliothek (adv_…); nie abstürzen
  const resLabel = k => {
    const r = G.RESEARCH.find(x => x.key === k);
    if (r) return r.n;
    if (k && k.startsWith('adv_')) { const a = G.ADV.find(x => x.key === k.slice(4)); if (a) return a.n + ' (Stufe ' + G.advLv(a.key) + ')'; }
    return 'Forschung';
  };
  G.hooks.research = k => {
    banner('📜', `${esc(resLabel(k))} erforscht!`, String(k).startsWith('adv_') ? 'Bibliothek-Forschung abgeschlossen' : 'Neue Funktion freigeschaltet');
  };
  G.hooks.mastery = (id, L) => {
    banner('🏅', `${esc(G.item(id).name)}: Meisterschaft ${L}!`, 'Meilenstein erreicht');
  };
  G.hooks.find = f => toast(`${dot({ kind: f.kind, c: f.c || '#d9c7a3' })} Fund: <b>${esc(f.n)}</b>!`, 'find');
  G.hooks.sold = g => toast(`+${fmt(g)} Gold`, 'gold');
  G.hooks.order = (o, extra) => {
    toast(`👑 Auftrag erfüllt: +${fmt(o.xp)} EP${o.gold ? ' · +' + fmt(o.gold) + ' Gold' : ''}${o.find ? ' · ' + esc(o.find.n) + (o.find.lost ? ' (Truhe voll!)' : '') : ''}`, 'gold');
    if (extra) setTimeout(() => banner('🎁', 'Bonustruhe!', `${extra.gold ? '+' + fmt(extra.gold) + ' Gold · ' : ''}${extra.find ? esc(extra.find.n) : ''}`), 500);
  };
  let lastFloat = 0;
  G.hooks.gain = (slot, id, n) => {
    if (slot !== 0 || tab !== 'stollen' || document.hidden) return;
    const sc = $('#scene'); if (!sc) return;
    const now = Date.now(); if (now - lastFloat < 300) return; lastFloat = now;
    const it = G.item(id);
    const f = document.createElement('div');
    f.className = 'floater';
    f.style.left = '64%'; f.style.top = '40%'; f.style.color = it.c;
    f.textContent = '+' + n + ' ' + it.name;
    sc.appendChild(f); setTimeout(() => f.remove(), 1400);
    for (let k = 0; k < 6; k++) {
      const sp = document.createElement('div');
      sp.className = 'spark';
      sp.style.left = '66%'; sp.style.top = '76%';
      sp.style.setProperty('--dx', (Math.random() * 50 - 25) + 'px');
      sp.style.setProperty('--dy', (-Math.random() * 40 - 5) + 'px');
      sc.appendChild(sp); setTimeout(() => sp.remove(), 520);
    }
  };

  /* ---------- Modal ---------- */
  let keepTop = null;
  function openModal(html) {
    const sh = $('#sheet');
    openedFlag = true;
    sh.innerHTML = '<div class="grab"></div>' + html;
    sh.style.transition = ''; sh.style.transform = '';
    $('#modal').classList.remove('hidden'); $('#modal').style.background = '';
    sh.scrollTop = keepTop != null ? keepTop : 0;   // aufgefrischtes Fenster behält seine Position
    keepTop = null;
  }
  function closeModal() { $('#modal').classList.add('hidden'); $('#sheet').style.transform = ''; backStack.length = 0; curFn = null; curRe = null; }
  /* ---------- Zurück zum vorherigen Fenster ---------- */
  let curRe = null, curFn = null, openedFlag = false, restoring = false, restoreTop = null;
  const backStack = [];
  function regModal(fn) {
    const w = function (...args) {
      const wasOpen = !$('#modal').classList.contains('hidden');
      const prevRe = curRe, prevFn = curFn, prevTop = $('#sheet').scrollTop;
      if (wasOpen && prevFn === fn && !restoring) keepTop = prevTop;
      if (restoring && restoreTop != null) { keepTop = restoreTop; }
      openedFlag = false;
      const r = fn.apply(this, args);
      keepTop = null;
      if (openedFlag) {
        if (!restoring) {
          if (!wasOpen) backStack.length = 0;
          else {
            let k = -1; backStack.forEach((x, i) => { if (x.fn === fn) k = i; });
            if (k >= 0) backStack.length = k;   // Fenster liegt schon darunter: dorthin zurück statt neu stapeln
            else if (prevFn && prevFn !== fn && prevRe) backStack.push({ fn: prevFn, re: prevRe, top: prevTop });
          }
        }
        curFn = fn; curRe = () => w(...args);
      }
      return r;
    };
    return w;
  }
  // vom Spieler geschlossen (Wischen, daneben tippen, ✕): zurück zum vorherigen Fenster, sonst zu
  function dismissModal() {
    if (backStack.length) { const b = backStack.pop(); restoring = true; restoreTop = b.top; try { b.re(); } finally { restoring = false; restoreTop = null; } $('#modal').style.background = ''; return; }
    closeModal();
  }
  // Fenster durch Herunterziehen schließen
  (() => {
    const sh = $('#sheet'), md = $('#modal');
    let y0 = 0, t0 = 0, dy = 0, drag = false, fromGrab = false;
    sh.addEventListener('touchstart', e => {
      y0 = e.touches[0].clientY; t0 = Date.now(); dy = 0;
      fromGrab = !!e.target.closest('.grab, .sheethead');
      drag = fromGrab || sh.scrollTop <= 0;
    }, { passive: true });
    sh.addEventListener('touchmove', e => {
      if (!drag) return;
      dy = e.touches[0].clientY - y0;
      if (dy <= 0 || (!fromGrab && sh.scrollTop > 0)) { if (dy <= 0 && !fromGrab) drag = sh.scrollTop <= 0; sh.style.transform = ''; return; }
      e.preventDefault();
      sh.style.transition = 'none';
      sh.style.transform = `translateY(${dy}px)`;
      md.style.background = `rgba(0,0,0,${Math.max(0, 0.67 - dy / 600)})`;
    }, { passive: false });
    sh.addEventListener('touchend', () => {
      if (!drag || dy <= 0) return;
      const v = dy / Math.max(1, Date.now() - t0);
      sh.style.transition = 'transform .22s ease-out';
      if (dy > 110 || (v > 0.6 && dy > 40)) {
        sh.style.transform = 'translateY(110%)';
        setTimeout(() => { sh.style.transition = ''; dismissModal(); md.style.background = ''; }, 220);
      } else { sh.style.transform = ''; md.style.background = ''; }
      drag = false; dy = 0;
    });
  })();
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') dismissModal(); });

  function pickModal(idx, forQueue) {
    const s = S(), sl = s.slots[idx];
    const best = G.bestOre();
    const cur = sl.act || {};
    const secs = d => d < 10 ? d.toFixed(1).replace('.', ',') + ' s' : G.fmtTime(d);
    const possible = it => {
      let n = Infinity, lim = null;
      for (const k in it.inp) { const c = Math.floor((s.inv[k] || 0) / it.inp[k]); if (c < n) { n = c; lim = k; } }
      if (n <= 0) return `<span class="bad">möglich: 0 – es fehlt ${esc(G.item(lim).name)}</span>`;
      const cnt = Object.keys(it.inp).length;
      return `<span class="good">möglich: ${fmt(n)}×</span>${cnt > 1 ? ` · ${esc(G.item(lim).name)} reicht nur für ${fmt(n)}` : ''}`;
    };
    const opt = (type, i, title, sub, it) => {
      const r = G.actReq({ type, i });
      const on = cur.type === type && cur.i === i;
      let info = '';
      if (!r) {
        const d = G.duration({ type, i }, idx);
        if (type === 'mine') {
          const space = Math.max(0, G.capacity() - G.invCount());
          info = `<span class="${space ? 'good' : 'bad'}">Platz für ${fmt(space)}</span> · ca. ${(60 / d * (1 + (idx === 0 ? G.doubleChance('o' + i) : G.hBonus(sl, 'abbau').extra))).toFixed(1).replace('.', ',')}/min · ${secs(d)} pro Schlag`;
        } else if (type === 'cut') { const n = s.truhe['g' + i] || 0; info = (n ? `<span class="good">möglich: ${fmt(n)}×</span>` : `<span class="bad">möglich: 0 – kein Rohstein in der Truhe</span>`) + ` · ${secs(d)} pro Stück`; }
        else info = possible(it) + ` · ${secs(d)} pro Stück`;
      }
      return `<div class="opt ${on ? 'on' : ''} ${r ? 'locked' : ''}" data-a="${forQueue ? 'qpick' : 'assign'}" data-slot="${idx}" data-type="${type}" data-i="${i}">
        ${dot(it)}<div class="grow"><div>${esc(title)}</div><div class="muted small">${r ? '🔒 ' + esc(r) : esc(sub)}</div>${info ? `<div class="small poss">${info}</div>` : ''}${r ? '' : mastBar(type, i)}</div>${on ? '✓' : ''}</div>`;
    };
    let h = `<div class="sheethead"><h2>${forQueue ? 'Neuer Eintrag' : idx === 0 ? 'Was machst du?' : esc(sl.name) + ' soll …'}</h2></div>`;
    h += `<h3 style="margin:10px 4px">⛏️ Bergbau</h3>`;
    for (let i = 0; i <= best + 2; i++) {
      const o = G.ore(i), it = G.item('o' + i);
      h += opt('mine', i, o.n + ' abbauen', `${G.layerName(i)} · ${String(o.xp).replace('.', ',')} EP · ${fmt(G.sellPrice('o' + i))} Gold`, it);
    }
    h += `<h3 style="margin:14px 4px 6px">🔥 Schmelzen</h3>`;
    for (let i = 0; i <= best + 1; i++) {
      if (G.ore(i).noBar) continue;
      const it = G.item('b' + i);
      const inp = Object.entries(it.inp).map(([k, n]) => n + '× ' + G.item(k).name).join(' + ');
      h += opt('smelt', i, it.name, `${inp} · ${fmt(it.xp)} EP · ${fmt(G.sellPrice('b' + i))} Gold`, it);
    }
    h += `<h3 style="margin:14px 4px 6px">⚒️ Schmieden</h3>`;
    for (let i = 0; i <= best + 1; i++) {
      if (G.ore(i).noBar) continue;
      const it = G.item('w' + i);
      const inp = Object.entries(it.inp).map(([k, n]) => n + '× ' + G.item(k).name).join(' + ');
      h += opt('smith', i, it.name, `${inp} · ${fmt(it.xp)} EP · ${fmt(G.sellPrice('w' + i))} Gold`, it);
    }
    h += `<h3 style="margin:14px 4px 6px">💍 Schleifen</h3>`;
    const sl2 = G.sk('schleifen'), sLv = sl2.lvl + sl2.m;
    G.CUTS.forEach((c, k) => {
      if (c.lvl > sLv && G.CUTS.slice(0, k).some(x => x.lvl > sLv)) return;
      h += opt('cut', +c.id.slice(1), G.FIND_BY[c.raw].n + ' schleifen', `1× Roh-${G.FIND_BY[c.raw].n} → ${c.n} · ${fmt(G.cutXp(+c.id.slice(1)))} EP · ${fmt(c.v * G.priceMult())} Gold`, G.item(c.id));
    });
    h += `<div class="muted small" style="margin:12px 4px 0">Schleifen nimmt Rohsteine aus der Schatztruhe. Schmelzen und Schmieden nehmen das Material aus dem Rucksack. Stell es mit 🔒 auf „behalten“, damit es nicht verkauft wird.</div>`;
    openModal(h);
  }

  function mastText(id) {
    const b = G.mBonus(id), pct = x => '+' + (Math.round(x * 1000) / 10).toString().replace('.', ',') + '\u00a0%';
    const parts = [`Tempo ${pct(b.speed - 1)}`, `Preis ${pct(b.price - 1)}`];
    if (id[0] === 'o') parts.push(`Doppelt ${pct(b.dbl)}`); else parts.push(`Ersparnis ${pct(b.save)}`);
    return parts.join(' · ');
  }
  function mastBar(type, i) {
    const id = G.P(type) + i;
    return `<div class="mrow small"><span>🏅 <span data-k="mlv:${id}"></span></span><div class="bar small grow"><div class="fill" data-p="mast:${id}"></div></div></div>`;
  }
  function masteryModal() {
    const s = S();
    const ids = Object.keys(s.mast || {}).filter(id => s.mast[id] > 0 || s.seen[id]);
    let h = `<div class="sheethead"><h2>🏅 Meisterschaft</h2></div>
      <div class="muted small" style="margin:0 4px 8px">Jeder Gegenstand levelt für sich. Die Boni gelten nur für genau diesen Gegenstand. Meilensteine bei 10, 25, 50, 75, 100 und danach alle 25 Stufen.</div>`;
    if (!ids.length) h += `<div class="card muted">Noch keine Meisterschaft. Bau etwas ab oder stell etwas her.</div>`;
    [['ore', 'Erze'], ['bar', 'Barren'], ['ware', 'Waren'], ['cut', 'Geschliffene Steine']].forEach(([kind, title]) => {
      const list = ids.filter(id => G.item(id).kind === kind).sort((a, b) => +a.slice(1) - +b.slice(1));
      if (!list.length) return;
      h += `<h3 style="margin:14px 4px 6px">${title}</h3><div class="card">`;
      list.forEach(id => {
        const it = G.item(id), L = G.mlvl(id), nm = G.nextMilestone(L);
        h += `<div class="item" style="display:block">
          <div class="row">${dot(it)}<div class="grow">${esc(it.name)}</div><span class="goldtxt">Stufe <span data-k="mlv:${id}"></span></span></div>
          <div class="bar small" style="margin:6px 0 3px"><div class="fill" data-p="mast:${id}"></div></div>
          <div class="row muted small"><span class="grow" data-k="mbon:${id}"></span><span class="num" data-k="mxp:${id}"></span></div>
          <div class="small uses">Nächster Meilenstein: ${nm.lvl} (${esc(nm.d)})</div></div>`;
      });
      h += `</div>`;
    });
    openModal(h);
  }
  /* ---------- Gehilfen ---------- */
  const HCATS = [['abbau', '⛏️', 'Abbau', 'im Abbau'], ['schmelzen', '🔥', 'Schmelzen', 'im Schmelzen'], ['schmieden', '⚒️', 'Schmieden', 'im Schmieden'], ['schleifen', '💍', 'Schleifen', 'im Schleifen']];
  const FACH = { all: ['🔄', 'Alles'], abbau: ['⛏️', 'Abbau'], schmelzen: ['🔥', 'Schmelzen'], schmieden: ['⚒️', 'Schmieden'], schleifen: ['💍', 'Schleifen'] };
  const EINSATZ = { frei: ['🧑', 'Frei – du teilst ihn selbst ein'], lager: ['📦', 'Lagerziele'], tag: ['👑', 'Tagesaufträge'], gross: ['🏛️', 'Großauftrag'], alles: ['🔄', 'Alles verwalten'] };
  function einsatzModal(i) {
    const s = S(), sl = s.slots[i], cur = sl.einsatz || 'frei';
    let h = `<div class="sheethead"><h2>Einsatz: ${esc(sl.name)}</h2></div>
      <div class="muted small" style="margin:0 4px 10px">Wofür der Lagerverwalter ihn einsetzt. Ist in seinem Bereich nichts zu tun, hilft er anderswo aus – zuerst in seiner stärksten Tätigkeit. Sein Fach gilt dabei weiter.</div>`;
    Object.entries(EINSATZ).forEach(([e, [ic, n]]) => {
      h += `<div class="opt ${cur === e ? 'on' : ''}" data-a="seteinsatz" data-i="${i}" data-e="${e}"><span style="font-size:20px">${ic}</span><div class="grow">${n}</div>${cur === e ? '✓' : ''}</div>`;
    });
    openModal(h);
  }
  function fachModal(i) {
    const s = S(), sl = s.slots[i], cur = sl.fach || 'all';
    let h = `<div class="sheethead"><h2>Fach: ${esc(sl.name)}</h2></div>
      <div class="muted small" style="margin:0 4px 10px">Der Lagerverwalter gibt ihm nur Aufträge aus seinem Fach. Hauer bauen sonst das beste Erz ab, Schmelzer/Schmiede/Schleifer warten auf Material. „Alles“ springt überall ein, kommt aber erst nach den Fachkräften dran.</div>`;
    Object.entries(FACH).forEach(([f, [ic, n]]) => {
      const L = f === 'all' ? '' : ' · Stufe ' + G.hLevel((sl.hx && sl.hx[f]) || 0).L;
      h += `<div class="opt ${cur === f ? 'on' : ''}" data-a="setfach" data-i="${i}" data-f="${f}"><span style="font-size:20px">${ic}</span><div class="grow">${n}<span class="muted small">${L}</span></div>${cur === f ? '✓' : ''}</div>`;
    });
    if (G.researched('zweitfach') && cur !== 'all') {
      const c2 = sl.fach2 || '';
      h += `<h3 style="margin:14px 4px 4px">Zweitfach</h3><div class="muted small" style="margin:0 4px 8px">Gibt es in beiden Fächern Arbeit, nimmt er das Fach mit der höheren Stufe.</div>`;
      h += `<div class="opt ${!c2 ? 'on' : ''}" data-a="setfach2" data-i="${i}" data-f=""><span style="font-size:20px">–</span><div class="grow">Kein Zweitfach</div>${!c2 ? '✓' : ''}</div>`;
      Object.entries(FACH).forEach(([f, [ic, n]]) => {
        if (f === 'all' || f === cur) return;
        const L = ' · Stufe ' + G.hLevel((sl.hx && sl.hx[f]) || 0).L;
        h += `<div class="opt ${c2 === f ? 'on' : ''}" data-a="setfach2" data-i="${i}" data-f="${f}"><span style="font-size:20px">${ic}</span><div class="grow">${n}<span class="muted small">${L}</span></div>${c2 === f ? '✓' : ''}</div>`;
      });
    }
    openModal(h);
  }
  function fachText(sl) {
    if (!sl.fach || sl.fach === 'all') return 'Fach Alles';
    const L = f => G.hLevel((sl.hx && sl.hx[f]) || 0).L;
    if (!G.fach2On(sl)) return 'Fach ' + FACH[sl.fach][1];
    const fs = [sl.fach, sl.fach2].sort((a, b) => L(b) - L(a));
    return 'Fach ' + fs.map(f => FACH[f][0] + ' ' + FACH[f][1] + ' (' + L(f) + ')').join(' + ');
  }
  function helperTitle(sl) {
    let best = HCATS[0], bl = 0;
    HCATS.forEach(c => { const L = G.hLevel((sl.hx && sl.hx[c[0]]) || 0).L; if (L > bl) { bl = L; best = c; } });
    return G.hRank(bl) + ' ' + best[3];
  }
  /* ---------- Schichtplan ---------- */
  const MODE_TXT = (e) => e.mode === 'n' ? fmt(e.n) + ' Stück' : e.mode === 't' ? e.n + ' min' : (e.type === 'mine' ? 'bis Rucksack voll' : 'bis Material leer');
  function entryName(e) {
    if (e.type === 'mine') return G.ore(e.i).n + ' abbauen';
    if (e.type === 'cut') return G.FIND_BY['g' + e.i].n + ' schleifen';
    return G.item((e.type === 'smelt' ? 'b' : 'w') + e.i).name + (e.type === 'smelt' ? ' schmelzen' : ' schmieden');
  }
  function qProg(k) {
    const s = S(), e = s.queue[k]; if (!e) return '';
    if (k < s.qIdx) return '✓ fertig';
    if (k > s.qIdx) return 'wartet';
    if (s.qDone) return '✓ fertig';
    if (e.mode === 'n') return fmt(e.cnt) + ' / ' + fmt(e.n);
    if (e.mode === 't') return G.fmtTime(e.sec) + ' / ' + e.n + ' min';
    return 'läuft';
  }
  function queueCard() {
    const s = S(), max = G.qSlots();
    let h = `<h2>📋 Schichtplan</h2><div class="card">`;
    if (!s.queue.length) h += `<div class="muted small">Noch leer. Leg fest, was du nacheinander machen sollst – z. B. 50× Kupfer abbauen, dann 10 min Kupferbarren schmelzen.</div>`;
    s.queue.forEach((e, k) => {
      const it = G.item(G.P(e.type) + e.i);
      h += `<div class="qrow ${k === s.qIdx ? 'on' : ''}">
        <span class="qn">${k + 1}</span>${dot(it)}
        <div class="grow"><div>${esc(entryName(e))}</div><div class="muted small">${esc(MODE_TXT(e))} · <span data-k="q:${k}"></span></div></div>
        <button class="lock" data-a="qup" data-q="${k}">▲</button><button class="lock" data-a="qdown" data-q="${k}">▼</button><button class="lock" data-a="qdel" data-q="${k}">✕</button></div>`;
    });
    h += `<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">
      ${s.queue.length < max ? `<button class="btn" data-a="qnew">+ Eintrag (${s.queue.length}/${max})</button>` : `<span class="muted small">Plan voll (${max}/${max}). Mehr Plätze beim Händler.</span>`}
      ${s.queue.length ? '<button class="btn ghost" data-a="qreset">↺ Von vorn</button>' : ''}
      ${G.researched('endlosschicht') ? `<button class="btn ${s.qLoop ? 'gold' : 'ghost'}" data-a="qloop">🔁 Wiederholen: ${s.qLoop ? 'An' : 'Aus'}</button>` : ''}</div>
      <div class="muted small" style="margin-top:8px">Ist ein Eintrag fertig oder blockiert (z. B. Rucksack voll, Material leer), geht es mit dem nächsten weiter. Nach dem letzten Eintrag hörst du auf – mit 🔁 Endlosschicht beginnt er wieder von vorn. Leerer Plan = du arbeitest wie gewohnt.</div></div>`;
    return h;
  }
  function qCondModal(type, i) {
    const it = G.item(G.P(type) + i);
    const e = { type, i };
    openModal(`<div class="sheethead"><h2>Wie lange?</h2></div>
      <div class="row" style="margin:6px 4px 12px">${dot(it)}<b>${esc(entryName(e))}</b></div>
      <div class="seg">
        <button class="qmode on" data-a="qmode" data-mode="n">Anzahl</button>
        <button class="qmode" data-a="qmode" data-mode="t">Minuten</button>
        <button class="qmode" data-a="qmode" data-mode="b">${type === 'mine' ? 'bis voll' : 'bis leer'}</button>
      </div>
      <div class="minrow" id="qnum" style="margin-top:12px">
        <button class="btn" data-a="qstep" data-step="-10">−10</button>
        <button class="btn" data-a="qstep" data-step="-1">−1</button>
        <input id="qval" type="number" inputmode="numeric" min="1" value="50">
        <button class="btn" data-a="qstep" data-step="1">+1</button>
        <button class="btn" data-a="qstep" data-step="10">+10</button>
      </div>
      <button class="btn gold big" style="margin-top:14px" data-a="qadd" data-type="${type}" data-i="${i}">Hinzufügen</button>`);
  }
  /* ---------- Lagerverwalter ---------- */
  const TAG = g => g.src === 'order' ? ' <span class="oldtag">👑 Tagesauftrag</span>' : g.src === 'week' ? ' <span class="oldtag">🏛️ Großauftrag</span>' : g.src === 'shop' ? ` <span class="oldtag">🛒 für ${esc(g.title || '')}</span>` : g.once ? ' <span class="oldtag">📋 einmalig</span>' : '';
  function goalRow(g, k, n) {
    const it = G.item(g.id), s = S();
    const multi = s.goals.filter(x => x.id === g.id && !x.wait).length > 1;
    return `<div class="item" style="display:block;${g.off || g.wait ? 'opacity:.5' : ''}">
      <div class="row"><span class="qn">${g.wait ? '⏳' : n}</span>${dot(it)}<div class="grow">${esc(it.name)}${TAG(g)}
        <div class="muted small oneline">${g.wait ? 'Warteliste – rückt nach, sobald ein Platz frei ist' : `<span data-k="ginfo:${k}"></span>`}</div>
        ${multi && !g.wait ? `<div class="resline">${esc(it.name)} gesamt: <span data-k="gsum:${g.id}"></span></div>` : ''}</div><span class="num muted small" data-k="goalt:${k}"></span>
      ${g.src === 'shop' && G.researched('auftragsmeister') ? `<button class="lock ${g.auto ? 'on' : ''}" data-a="gauto" data-ref="${g.ref}">👑</button>` : ''}
      <button class="lock" data-a="gup" data-g="${k}">▲</button><button class="lock" data-a="gdown" data-g="${k}">▼</button><button class="lock" data-a="gdel" data-g="${k}">✕</button></div>
      <div class="bar small" style="margin-top:6px"><div class="fill" data-p="goal:${k}"></div></div></div>`;
  }
  function amCard() {
    const s = S();
    return `<h2>👑 Auftragsmeister</h2><div class="card">
      <div data-k="amstat"></div>
      <div class="bar small" style="margin:6px 0"><div class="fill" data-p="amtrip"></div></div>
      <div class="muted small" data-k="amtime"></div>
      <div class="btns" style="margin-top:8px">
        <button class="btn tiny ${s.amDaily ? 'gold' : 'ghost'}" data-a="amdaily">👑 Tagesaufträge: ${s.amDaily ? 'An' : 'Aus'}</button>
        <button class="btn tiny ${s.weekly && s.weekly.am ? 'gold' : 'ghost'}" data-a="wam">🏛️ Großauftrag: ${s.weekly && s.weekly.am ? 'An' : 'Aus'}${s.weekly && s.weekly.done ? ' (diese Woche erledigt)' : ''}</button>
        ${G.hallLv('lager') ? `<button class="btn tiny ${s.amFetch !== false ? 'gold' : 'ghost'}" data-a="amfetch">📦 Aus dem Lager holen: ${s.amFetch !== false ? 'An' : 'Aus'}</button>
        <button class="btn tiny ${s.amStore ? 'gold' : 'ghost'}" data-a="amstore">📦 Überschuss einlagern: ${s.amStore ? 'An' : 'Aus'}</button>` : ''}
      </div></div>`;
  }
  function goalCard() {
    const s = S();
    const managed = s.slots.filter((sl, i) => i > 0 && sl.managed).length;
    const oMax = G.orderSlots(), sMax = G.goalSlots(), oN = G.orderCount(), sN = G.stockCount();
    let h = `<h2>📦 Lagerverwalter</h2><div class="card">
      <div class="small mgrinfo" data-k="mgrinfo"></div>
      <div class="muted small" style="margin-bottom:6px">Gehilfen mit Einsatzbereich (${managed} von ${s.slots.length - 1}) teilt er selbst ein: erst 📋 Aufträge, dann 💍 Schleifen, dann 📦 Lagervorrat, dann 💰 Herstellen &amp; verkaufen – jeweils von oben nach unten. Er baut im richtigen Verhältnis ab, nur so viel wie passt, und nimmt höheren Zielen nichts weg. Zutaten aktiver Ziele werden nicht verkauft.${G.researched('auftragsmeister') ? ' 👑 Der Auftragsmeister gibt fertige Aufträge selbst ab' + (G.hallLv('lager') ? ' und holt Benötigtes aus dem Lagerhaus.' : '.') : ' Fertige Aufträge gibst du selbst ab.'}</div>`;
    const wS = G.waitSlots(), wN = G.waitCount();
    h += `<h3 style="margin:12px 0 4px">📋 Aufträge <span class="muted small">(einmalig · ${oN}/${oMax} Plätze${wS ? ' · Warteliste ' + wN + '/' + wS : ''})</span>${oN >= oMax ? ' <span class="voll small">voll</span>' : ''}</h3>`;
    let n = 0;
    const ta = s.tav && s.tav.active;
    if (ta) h += `<div class="item" style="display:block"><div class="row"><span class="qn">🍺</span>${dot(G.item(G.P(ta.type) + ta.i))}<div class="grow">${esc(tavName(ta))} <span class="oldtag">Taverne</span>
        <div class="muted small oneline" data-k="tavinfo"></div></div><span class="num muted small" data-k="tav"></span></div>
        <div class="bar small" style="margin-top:6px"><div class="fill" data-p="tav"></div></div></div>`;
    s.goals.forEach((g, k) => { if (G.isOrder(g) && !g.ready && !g.wait) h += goalRow(g, k, ++n); });
    if (!n) h += `<div class="muted small">Keine offenen Aufträge.</div>`;
    s.goals.forEach((g, k) => { if (g.wait) h += goalRow(g, k, 0); });
    const ready = s.goals.map((g, k) => [g, k]).filter(([g]) => G.isOrder(g) && g.ready && G.goalN(g) > 0);
    if (ready.length) {
      h += `<div class="muted small" style="margin-top:8px">✓ Fertig &amp; reserviert:</div>`;
      ready.forEach(([g, k]) => { const it = G.item(g.id); h += `<div class="readyrow">${dot(it)}<span class="grow">${fmt(G.goalN(g))}× ${esc(it.name)} <span class="muted">→ ${esc(G.goalLabel(g))}</span></span><button class="lock" data-a="gdel" data-g="${k}">✕</button></div>`; });
    }
    h += `<div class="row" style="gap:8px;margin-top:8px">${oN < oMax || wN < wS ? `<button class="btn tiny" data-a="onew">+ Auftrag (einmalig)${oN >= oMax ? ' → Warteliste' : ''}</button>` : `<span class="voll small">Lagerliste voll – mehr Plätze mit dem Auftragsbuch${G.researched('wartebuch') ? '' : ' oder dem Wartebuch'}.</span>`}</div>`;
    h += `<h3 style="margin:16px 0 4px">📦 Lagervorrat <span class="muted small">(dauerhaft · ${sN}/${sMax} Plätze)</span>${sN >= sMax ? ' <span class="voll small">voll</span>' : ''}</h3>`;
    n = 0;
    s.goals.forEach((g, k) => { if (!G.isOrder(g)) h += goalRow(g, k, ++n); });
    if (!n) h += `<div class="muted small">Kein Vorrat festgelegt.</div>`;
    h += `<div class="row" style="gap:8px;margin-top:8px">${sN < sMax ? `<button class="btn tiny" data-a="gnew">+ Vorrat</button>` : `<span class="voll small">Vorrat voll – mehr Plätze mit dem Lagerbuch.</span>`}</div>`;
    h += `<div class="row" style="margin:16px 0 4px;align-items:center"><h3 class="grow" style="margin:0">💍 Schleifen lassen</h3><button class="btn tiny ${s.autoCut ? 'gold' : 'ghost'}" data-a="autocut">${s.autoCut ? 'An' : 'Aus'}</button></div>
      <div class="muted small oneline" data-k="cutinfo"></div>
      <div class="muted small">Kommt direkt nach den Aufträgen: Gehilfen schleifen die ausgewählten Rohsteine aus der Truhe – den höchsten zuerst, höchstens einer pro Stein.</div><div class="btns" style="margin-top:6px">`;
    const gems = G.FINDS.filter(f => f.kind === 'gem' && s.seen[f.id] != null);
    if (!gems.length) h += `<span class="muted small">Noch keine Rohsteine gefunden.</span>`;
    gems.forEach(f => { const on = !!(s.cutSel && s.cutSel[f.id]); h += `<button class="lock ${on ? 'on okbox' : ''}" data-a="cutsel" data-id="${f.id}">${on ? '✓ ' : ''}${esc(f.n)} <span class="muted small">${fmt(s.truhe[f.id] || 0)}</span></button>`; });
    h += `</div>`;
    h += `<h3 style="margin:16px 0 4px">💰 Herstellen &amp; verkaufen <span class="muted small">(laufend · 1 Platz)</span></h3>`;
    if (s.sellGoal) {
      const it = G.item(s.sellGoal.id);
      h += `<div class="item"><span class="qn">💰</span>${dot(it)}<div class="grow">${esc(it.name)}<div class="muted small oneline" data-k="sellinfo"></div></div>
        <span class="num muted small" data-k="have:${s.sellGoal.id}"></span><button class="lock" data-a="sellset">⇄</button><button class="lock" data-a="selldel">✕</button></div>
        <div class="muted small">Wird laufend hergestellt, wenn für Aufträge und Vorrat nichts zu tun ist. Der Transport und dein Gang zum Händler verkaufen es mit${s.keep[s.sellGoal.id] ? ' – <b>aber es ist mit 🔒 gesperrt</b>' : s.minKeep[s.sellGoal.id] ? ' (erst über dem Mindestbestand)' : ''}.</div>`;
    } else h += `<div class="muted small">Eine Ware, die ständig hergestellt und verkauft wird.</div><button class="btn tiny" style="margin-top:8px" data-a="sellset">+ Ware wählen</button>`;
    h += `</div>`;
    return h;
  }
  let GP_ONCE = false;
  let GP_SELL = false;
  function goalPickModal(once, sell) {
    GP_ONCE = !!once; GP_SELL = !!sell;
    const s = S();
    const ids = Object.keys(s.seen).filter(id => 'obw'.includes(id[0]) && (sell ? !(s.sellGoal && s.sellGoal.id === id) : once ? true : !s.goals.some(g => g.id === id && !G.isOrder(g))))
      .sort((a, b) => ('obw'.indexOf(a[0]) - 'obw'.indexOf(b[0])) || (+a.slice(1) - +b.slice(1)));
    let h = `<div class="sheethead"><h2>${GP_SELL ? '💰 Herstellen &amp; verkaufen' : GP_ONCE ? 'Neuer Auftrag (einmalig)' : 'Neuer Lagervorrat'}</h2></div>`;
    if (!ids.length) h += `<div class="muted">Du kannst nur Dinge wählen, die du schon einmal hattest.</div>`;
    ids.forEach(id => { const it = G.item(id), rf = GP_ONCE ? G.reservedFor(id).filter(x => x.t !== 'Mindestbestand') : []; h += `<div class="opt" data-a="gpick" data-id="${id}">${dot(it)}<div class="grow">${esc(it.name)}<div class="muted small">Im Rucksack: ${fmt(s.inv[id] || 0)}</div>${rf.length ? `<div class="resline">schon ${rf.map(x => fmt(x.n) + ' für ' + esc(x.t)).join(' · ')}</div>` : ''}</div></div>`; });
    openModal(h);
  }
  function goalAmountModal(id) {
    const it = G.item(id);
    openModal(`<div class="sheethead"><h2>Lagerziel</h2></div>
      <div class="row" style="margin:6px 4px 12px">${dot(it)}<b>${esc(it.name)}</b></div>
      <div class="muted small" style="margin:0 4px 10px">${GP_ONCE ? 'So viele sollen einmal hergestellt werden – danach verschwindet der Auftrag.' : 'So viele sollen immer vorrätig sein (Rucksack + Lagerhaus).'}</div>
      <div class="minrow">
        <button class="btn" data-a="minstep" data-step="-10">−10</button>
        <button class="btn" data-a="minstep" data-step="-1">−1</button>
        <input id="minval" type="number" inputmode="numeric" min="1" value="20">
        <button class="btn" data-a="minstep" data-step="1">+1</button>
        <button class="btn" data-a="minstep" data-step="10">+10</button>
      </div>
      <button class="btn gold big" style="margin-top:14px" data-a="gadd" data-id="${id}">Speichern</button>`);
  }

  const DEST = { haendler: 'zum Händler', koenig: 'zum König', halle: 'zur Zwergenhalle', lager: 'zum Lagerhaus' };
  G.hooks.resUp = (r, L) => toast((r === 'holz' ? '🪓 Holzfäller' : '🎣 Fischer') + ' erreicht Stufe ' + L, 'gold');
  G.hooks.built = k => { const h = G.HALL.find(x => x.key === k); banner(h.icon, h.n + ' Stufe ' + G.hallLv(k) + '!', 'Fertig gebaut'); };
  G.hooks.tavern = (a, ok) => toast(ok ? `🍺 Taverne-Aufgabe geschafft: +${fmt(a.xp)} EP ${skillName(a.skill)}` : '🍺 Taverne-Aufgabe nicht geschafft – Zeit abgelaufen', ok ? 'gold' : '');
  /* ---------- Zwergenhalle (Tab) ---------- */
  function vHalle() {
    const s = S();
    if (!G.researched('zwergenhalle')) return `<div class="card"><h3>🏠 Zwergenhalle</h3><div class="muted">Noch nicht erforscht. Die Forschung „Zwergenhalle“ findest du beim Händler unter 📜 Forschung (ab Bergbau 35).</div></div>`;
    let h = `<div class="card"><h3>🏠 Zwergenhalle</h3><div class="muted small">Gebaut wird immer nur ein Gebäude gleichzeitig. Gold und Material müssen hingebracht werden (Weg ca. ${G.fmtTime(G.walkTime('halle'))}).</div>`;
    if (s.build) { const hb = G.HALL.find(x => x.key === s.build.key); h += `<div style="margin-top:8px">${hb.icon} <b>${esc(hb.n)}</b> wird gebaut · noch <span data-k="build"></span></div><div class="bar" style="margin-top:4px"><div class="fill" data-p="build"></div></div>`; }
    h += `</div>`;
    G.HALL.forEach(hb => {
      const e = G.hallEntry('hall_' + hb.key), L = e.L;
      h += `<div class="card shop"><div class="row"><span class="eqic">${hb.icon}</span><div class="grow"><h3>${esc(hb.n)}</h3><div class="muted small">${L ? 'Stufe ' + L : 'noch nicht gebaut'}</div></div></div>
        <div class="eff muted small">${esc(hb.d)}</div>`;
      if (s.pendBuy['hall_' + hb.key]) h += `<div class="muted">🚶 Material wird hingebracht …</div>`;
      else if (s.build && s.build.key === hb.key) h += `<div class="muted">🔨 Wird gerade gebaut.</div>`;
      else {
        h += `<div class="muted small">Nächste Stufe ${L + 1} · Bauzeit ${G.fmtTime(e.dur / G.set('tempo'))}</div>`;
        if (!e.req) h += `<div class="mats">${matHtml(e.mats)}</div>`;
        h += `<div class="btns">`;
        if (e.req) h += `<span class="req">🔒 Braucht ${esc(e.req)}</span>`;
        else if (e.busy) h += `<span class="muted small">Es wird schon gebaut.</span>`;
        else h += `<button class="btn gold" data-a="buy" data-key="hall_${hb.key}" data-cost="${e.price}" data-need="${e.mats.map(m => m.join(':')).join(',')}">🔨 Bauen · ${fmt(e.price)} Gold</button>`;
        h += orderBtn({ key: 'hall_' + hb.key, mats: e.mats }) + `</div>`;
      }
      h += `</div>`;
      if (hb.key === 'lager' && L) h += lagerCard();
      if (hb.key === 'taverne' && L) h += tavCard();
      if (hb.key === 'zunft' && L) h += `<div class="card"><div class="stat"><span>🏛️ Zunftsiegel</span><b class="goldtxt" data-k="siegel"></b></div><div class="muted small">1 Siegel pro erfülltem Tagesauftrag, 2 extra für die Bonustruhe. Damit änderst du den Großauftrag (Aufträge-Tab). ${G.dailyCount()} Tagesaufträge am Tag.</div></div>`;
      if ((hb.key === 'holz' || hb.key === 'fischerei') && L) h += resCard(hb.key === 'holz' ? 'holz' : 'fisch');
      if (hb.key === 'bibliothek' && L) h += `<div class="card muted small">📚 ${G.resLanes()} Forschungen gleichzeitig. Die fortgeschrittenen Forschungen findest du beim Händler unter 📜 Forschung.</div>`;
    });
    return h;
  }
  function resCard(r) {
    const s = S(), R = G.RES[r], st = (s.res && s.res[r]) || { xp: 0, sel: null }, L = G.resLv(r), i = G.resPick(r);
    let h = `<div class="card"><div class="row"><b class="grow">${r === 'holz' ? '🪓' : '🎣'} ${R.worker} · Stufe ${L}</b><span class="num small" data-k="resstock:${r}"></span></div>
      <div class="muted small" data-k="resact:${r}"></div>
      <div class="bar small" style="margin:6px 0"><div class="fill" data-p="resprog:${r}"></div></div>
      <div class="muted small">Arbeitet ununterbrochen, auch offline. Jede eigene Stufe +1 % Tempo. Vorrat voll = Pause. Holz und Fisch brauchen keinen Rucksackplatz.</div>
      <div class="btns" style="margin-top:8px"><button class="lock ${st.sel == null ? 'on okbox' : ''}" data-a="ressel" data-r="${r}" data-i="">⭐ beste</button>`;
    R.list.forEach((x, k) => { const ok = x.lvl <= L; h += `<button class="lock ${st.sel === k ? 'on okbox' : ''}" ${ok ? `data-a="ressel" data-r="${r}" data-i="${k}"` : 'style="opacity:.4"'}>${esc(x.n)}${ok ? '' : ' 🔒' + x.lvl}</button>`; });
    h += `</div><div style="margin-top:8px">`;
    R.list.forEach((x, k) => { const id = R.pre + k; if (!(s.inv[id] > 0) && s.seen[id] == null) return;
      h += `<div class="item">${dot(G.item(id))}<div class="grow">${esc(x.n)} <span class="goldtxt num">× ${fmt(s.inv[id] || 0)}</span><div class="muted small">${fmt(x.v * G.priceMult())} Gold pro Stück</div></div>
        <button class="lock ${s.fsell[id] ? 'on' : ''}" data-a="fsell" data-id="${id}">${s.fsell[id] ? '💰 mit' : '💰'}</button></div>`; });
    h += `</div>`;
    if (r === 'fisch') {
      const p = s.prov || { mode: 'tempo', at: 0 }, wait = p.at + G.set('provUmschaltH') * 3600000 - Date.now(), bon = Math.round(G.set('provBonus') * 100);
      h += `<div style="margin-top:10px"><b>🍲 Proviant</b><div class="muted small" data-k="provinfo"></div>
        <div class="btns" style="margin-top:6px"><button class="btn tiny ${p.mode === 'tempo' ? 'gold' : 'ghost'}" data-a="prov" data-m="tempo">⚡ +${bon} % Tempo</button><button class="btn tiny ${p.mode === 'ep' ? 'gold' : 'ghost'}" data-a="prov" data-m="ep">📚 +${bon} % Gehilfen-EP</button></div>
        <div class="muted small" style="margin-top:4px">${wait > 0 ? 'Umschalten wieder in ' + G.fmtTime(wait / 1000) : 'Umschalten möglich (danach ' + G.set('provUmschaltH') + ' Std gesperrt)'}</div></div>`;
    }
    return h + `</div>`;
  }
  function lagerCard() {
    const s = S();
    let h = `<div class="card"><div class="row"><b class="grow">📦 Lagerhaus</b><span class="num" data-k="lagervol"></span></div>
      <div class="bar small" style="margin:6px 0"><div class="fill" data-p="lagervol"></div></div>
      <div class="muted small">Einlagern im Rucksack mit „→ Lager“. Abholen hier. Jeder Gang dauert ca. ${G.fmtTime(G.walkTime('lager'))}.</div>`;
    const ids = Object.keys(s.lager).sort((a, b) => ('obw'.indexOf(a[0]) - 'obw'.indexOf(b[0])) || (+a.slice(1) - +b.slice(1)));
    if (!ids.length) h += `<div class="muted small" style="margin-top:6px">Leer.</div>`;
    ids.forEach(id => { const it = G.item(id); h += `<div class="item">${dot(it)}<div class="grow">${esc(it.name)} <span class="goldtxt num">× <span data-k="lag:${id}"></span></span></div><button class="btn tiny" data-a="lmove" data-id="${id}" data-dir="fetch">→ Rucksack</button></div>`; });
    if (G.researched('auftragsmeister')) h += `<button class="btn tiny ${s.amStore ? 'gold' : 'ghost'}" style="margin-top:8px" data-a="amstore">👑 Überschuss automatisch einlagern: ${s.amStore ? 'An' : 'Aus'}</button>`;
    return h + `</div>`;
  }
  function lagerModal(id, dir) {
    const s = S(), it = G.item(id), max = dir === 'store' ? Math.min(s.inv[id] || 0, Math.max(0, G.lagerCap() - G.lagerUsed())) : (s.lager[id] || 0);
    let h = `<div class="sheethead"><h2>${dir === 'store' ? 'Einlagern' : 'Abholen'}</h2></div>
      <div class="row" style="margin:6px 4px 12px">${dot(it)}<b>${esc(it.name)}</b><span class="muted small" style="margin-left:auto">${dir === 'store' ? 'im Rucksack' : 'im Lager'}: ${fmt(max)}</span></div>
      <div class="minrow"><button class="btn" data-a="minstep" data-step="-10">−10</button><button class="btn" data-a="minstep" data-step="-1">−1</button>
        <input id="minval" type="number" inputmode="numeric" min="1" value="${max}"><button class="btn" data-a="minstep" data-step="1">+1</button><button class="btn" data-a="minstep" data-step="10">+10</button></div>
      <div class="opt" style="margin-top:12px" data-a="lgo" data-id="${id}" data-dir="${dir}" data-who="self"><span style="font-size:22px">🚶</span><div class="grow">Selbst gehen<div class="muted small">ca. ${G.fmtTime(G.walkTime('lager'))} – in der Zeit gräbst du nicht</div></div></div>`;
    if (G.researched('auftragsmeister')) h += `<div class="opt" data-a="lgo" data-id="${id}" data-dir="${dir}" data-who="am"><span style="font-size:22px">👑</span><div class="grow">Auftragsmeister schicken<div class="muted small">ca. ${G.fmtTime(G.walkTime('lager', 'am'))} – du arbeitest weiter</div></div></div>`;
    openModal(h);
  }
  function tavCard() {
    const s = S(), a = s.tav.active;
    let h = `<div class="card"><b>🍺 Taverne</b><div class="muted small" style="margin:2px 0 6px">Neue Angebote jede volle Stunde. Du und deine Gehilfen zählen mit.${G.researched('lagerverwalter') ? ' Eine angenommene Aufgabe kommt beim Lagerverwalter ganz nach oben.' : ''}</div>
      <button class="btn tiny ${s.tavJump ? 'gold' : 'ghost'}" style="margin-bottom:8px" data-a="tavjump">🧔 Selbst als Springer mitmachen: ${s.tavJump ? 'An' : 'Aus'}</button>`;
    if (a) h += `<div class="order"><b>${fmt(a.n)}× ${esc(tavName(a))}</b> in ${a.mins} min<div class="muted small">+${fmt(a.xp)} EP ${skillName(a.skill)} · <span data-k="tav"></span></div><div class="bar small" style="margin-top:4px"><div class="fill" data-p="tav"></div></div></div>`;
    (s.tav.offers || []).forEach((o, k) => {
      h += `<div class="item">${dot(G.item(G.P(o.type) + o.i))}<div class="grow">${fmt(o.n)}× ${esc(tavName(o))} in ${o.mins} min<div class="muted small">+${fmt(o.xp)} EP ${skillName(o.skill)}</div></div>
        ${a ? '' : `<button class="btn tiny gold" data-a="tavok" data-t="${k}">Annehmen</button>`}</div>`;
    });
    if (!a && !(s.tav.offers || []).length) h += `<div class="muted small">Gerade keine Angebote – zur vollen Stunde kommen neue.</div>`;
    return h + `</div>`;
  }
  const tavName = o => o.type === 'fish' ? G.FISH[o.i].n + ' fangen (Fischer)' : o.type === 'mine' ? G.ore(o.i).n + ' abbauen' : G.item(G.P(o.type) + o.i).name + (o.type === 'smelt' ? ' schmelzen' : ' schmieden');

  /* ---------- Kaufen = Gang zum Händler ---------- */
  function purchase(key, viaSmith) {
    if (!G.researched('auftragsmeister')) {
      const r = G.startPurchase(key, 'self', viaSmith); toastR(r, '🚶 Du gehst los – in der Zeit gräbst du nicht');
      if (!r && key.startsWith('eq_')) closeModal();
      return;
    }
    const sm = viaSmith ? '1' : '0', dest = key.startsWith('hall_') ? 'halle' : 'haendler';
    openModal(`<div class="sheethead"><h2>Wer bringt es ${DEST[dest]}?</h2></div>
      <div class="opt" data-a="pgo" data-key="${key}" data-who="self" data-sm="${sm}"><span style="font-size:22px">🚶</span><div class="grow">Selbst gehen<div class="muted small">ca. ${G.fmtTime(G.walkTime(dest))} – in der Zeit gräbst du nicht</div></div></div>
      <div class="opt" data-a="pgo" data-key="${key}" data-who="am" data-sm="${sm}"><span style="font-size:22px">👑</span><div class="grow">Auftragsmeister schicken<div class="muted small">ca. ${G.fmtTime(G.walkTime(dest, 'am'))} – du arbeitest weiter${S().amTrip ? ' (ist gerade unterwegs)' : ''}</div></div></div>`);
  }
  G.hooks.bought = key => {
    if (key.startsWith('res_')) { toast('📜 Forschung gestartet', 'gold'); return; }
    if (key.startsWith('eq_')) { toast('⚒️ ' + esc(G.eqName(key.slice(3), S().equip[key.slice(3)].t)) + ' ist fertig!', 'gold'); return; }
    const e = G.shopList().find(x => x.key === key);
    toast('✔ ' + esc(e ? e.title : 'Kauf') + ' ist da!', 'gold');
  };

  /* ---------- Produktionsketten ---------- */
  const CH = { id: null, qty: 1, stock: true };
  function chainPickModal() {
    const s = S(), best = G.bestOre();
    let h = `<div class="sheethead"><h2>🔗 Produktionsketten</h2></div>
      <div class="muted small" style="margin:0 4px 8px">Wähle, was du herstellen willst.</div>`;
    [['b', 'Barren'], ['w', 'Waren']].forEach(([k, t]) => {
      h += `<h3 style="margin:12px 4px 6px">${t}</h3>`;
      for (let i = 0; i <= best + 1; i++) {
        if (G.ore(i).noBar) continue;
        const it = G.item(k + i), r = G.actReq(G.actOf(k + i));
        h += `<div class="opt ${r ? 'locked' : ''}" data-a="chain" data-id="${k + i}">${dot(it)}<div class="grow">${esc(it.name)}${r ? `<div class="muted small">🔒 ${esc(r)}</div>` : ''}</div>›</div>`;
      }
    });
    openModal(h);
  }
  function chainTree(id, mult, depth) {
    const it = G.item(id), r = id[0] === 'o' ? G.actReq({ type: 'mine', i: +id.slice(1) }) : G.actReq(G.actOf(id));
    let h = `<div class="tnode" style="padding-left:${depth * 16}px">${depth ? '<span class="tl">└</span>' : ''}${dot(it)}<span>${depth ? fmt(mult) + '× ' : ''}${esc(it.name)}</span>${r ? ' <span class="bad small">🔒</span>' : ''}</div>`;
    if (it.inp) for (const x in it.inp) h += chainTree(x, it.inp[x], depth + 1);
    return h;
  }
  const shortT = t => t < 60 ? Math.round(t) + ' s' : t < 3600 ? Math.round(t / 60) + ' min' : (t / 3600).toFixed(1).replace('.', ',') + ' Std';
  function chainModal() {
    const s = S(), id = CH.id, it = G.item(id);
    const { gross, make } = G.chain(id, CH.qty, CH.stock);
    let h = `<div class="sheethead"><h2>🔗 ${esc(it.name)}</h2><button class="btn ghost tiny" data-a="chains">Liste</button></div>
      <div class="card"><div class="muted small" style="margin-bottom:4px">Woraus es besteht (für 1 Stück):</div>${chainTree(id, 1, 0)}</div>
      <div class="card"><div class="row"><b class="grow">Zielmenge</b></div>
      <div class="minrow" style="margin-top:8px">
        <button class="btn" data-a="chq" data-step="-10">−10</button><button class="btn" data-a="chq" data-step="-1">−1</button>
        <input id="chqty" type="number" inputmode="numeric" min="1" value="${CH.qty}">
        <button class="btn" data-a="chq" data-step="1">+1</button><button class="btn" data-a="chq" data-step="10">+10</button>
      </div>
      <button class="btn tiny ${CH.stock ? 'gold' : 'ghost'}" style="margin-top:10px" data-a="chstock">Bestand anrechnen: ${CH.stock ? 'An' : 'Aus'}</button></div>`;
    let totalT = 0;
    const order = Object.keys(gross).sort((a, b) => ('wbo'.indexOf(a[0]) - 'wbo'.indexOf(b[0])) || (+b.slice(1) - +a.slice(1)));
    h += `<div class="card"><div class="ctab ctab-h"><span>Zutat</span><span>Bedarf</span><span>hast</span><span>${CH.stock ? 'noch' : 'herstellen'}</span><span>Zeit</span></div>`;
    [['w', 'Waren'], ['b', 'Barren'], ['o', 'Erze']].forEach(([k, t]) => {
      const ids = order.filter(x => x[0] === k); if (!ids.length) return;
      h += `<div class="muted small" style="margin:8px 0 2px">${t}</div>`;
      ids.forEach(x => {
        const xi = G.item(x), a = G.actOf(x), r = G.actReq(a);
        const need = Math.ceil(make[x] || 0);
        const per = r ? 0 : G.duration(a, 0) / (a.type === 'mine' ? 1 + G.doubleChance(x) : 1);
        const t2 = need * per; totalT += t2;
        h += `<div class="ctab"><span>${dot(xi)} ${esc(xi.name)}${r ? ' <span class="bad">🔒</span>' : ''}</span><span class="num">${fmt(gross[x])}</span><span class="num muted">${fmt(s.inv[x] || 0)}</span>
          <span class="num ${need ? 'goldtxt' : 'good'}">${need ? fmt(need) : '✓'}</span><span class="num muted">${need && !r ? shortT(t2) : '–'}</span></div>`;
      });
    });
    h += `<div class="stat" style="margin-top:8px"><span>Gesamtzeit allein (ca.)</span><b>${G.fmtTime(totalT)}</b></div>
      <div class="muted small">Zeit mit deinem aktuellen Tempo, nacheinander gerechnet. Gehilfen arbeiten parallel und schaffen es schneller.</div></div>`;
    if (G.researched('lagerverwalter')) h += `<div class="row" style="gap:8px"><button class="btn gold big" data-a="chgoal" data-once="1">📋 Einmal ${fmt(CH.qty)}× herstellen lassen</button><button class="btn big" data-a="chgoal" data-once="0">📦 Als Vorrat halten</button></div>`;
    openModal(h);
  }

  /* ---------- Ausrüstung ---------- */
  const FX_LBL = { xp: 'EP', find: 'Fundchance', price: 'Verkaufspreis', smelt: 'Schmelztempo', mine: 'Abbau-Tempo', craft: 'Schmelz- & Schmiedetempo', mast: 'Meisterschafts-EP', dbl: 'Doppelte Ausbeute', cap: 'Rucksack', way: 'Weg zum Händler' };
  function fxText(fx) {
    const out = [];
    for (const k in FX_LBL) {
      const v = fx[k]; if (!v) continue;
      if (k === 'way') out.push(`Weg −${Math.round((1 - 1 / (1 + v)) * 100)}\u00a0%`);
      else out.push(`${FX_LBL[k]} +${(Math.round(v * 1000) / 10).toString().replace('.', ',')}\u00a0%`);
    }
    return out.join(' · ');
  }
  function equipModal() {
    const s = S();
    let h = `<div class="sheethead"><h2>🛡️ Ausrüstung</h2></div>
      <div class="card"><b>Alle Boni zusammen</b><div class="muted small" style="margin-top:4px">${fxText(G.eqStats()) || 'Noch keine Ausrüstung. Schmiede dein erstes Teil aus Kupferbarren.'}</div></div>`;
    const bs = G.bundState();
    h += `<div class="card"><b>💎 Steinbünde</b><div class="muted small" style="margin:2px 0 6px">Bestimmte Steine irgendwo in deiner Ausrüstung geben einen Zusatzbonus.</div>`;
    bs.forEach(x => {
      const what = x.b.g && x.b.g.length > 1 ? x.b.g.map(g => G.FIND_BY[g].n.replace(/^Geschliffene[rs]? /, '')).join(' + ') + ' → ' + fxText(x.b.fx) : x.b.d;
      const miss = x.on ? '' : x.miss.length ? 'fehlt: ' + x.miss.map(g => G.FIND_BY[g].n.replace(/^Geschliffene[rs]? /, '')).join(', ') : 'erst ' + x.kinds + ' von ' + x.b.kinds + ' Sorten';
      h += `<div class="readyrow"><span class="grow ${x.on ? 'good' : ''}">${x.on ? '✓ ' : ''}${esc(x.b.n)}<div class="muted small">${esc(what)}${miss ? ' · <span class="bad">' + esc(miss) + '</span>' : ''}</div></span></div>`;
    });
    h += `</div>`;
    G.EQ_SLOTS.forEach(([slot, name, icon]) => {
      const e = s.equip[slot], t = e.t, nt = t + 1, rc = G.eqRecipe(slot, nt);
      h += `<div class="card eq"><div class="row"><span class="eqic">${icon}</span><div class="grow"><b>${t < 0 ? name : esc(G.eqName(slot, t))}</b>
        <div class="muted small">${t < 0 ? 'nicht angelegt' : 'Stufe ' + (t + 1) + ' · ' + fxText(G.eqBase(slot, t))}</div>
        ${slot === 'handschuhe' && s.up.handschuhe ? `<div class="muted small">dazu alte Arbeitshandschuhe: Bergbau-EP +${s.up.handschuhe}\u00a0%</div>` : ''}</div></div>`;
      if (t >= 0) {
        const fi = G.fasInfo(e), sn = n => G.FIND_BY[n].n.replace(/^Geschliffene[rs]? /, '');
        h += `<div class="socks">`;
        for (let k = 0; k < G.eqSockets(t); k++) {
          const g = e.gems && e.gems[k], wish = k < G.baseSockets(t) && e.fas ? e.fas[k] : null, ok = g && wish && g === wish;
          const tag = wish ? `<span class="wish ${ok ? 'good' : ''}">${ok ? '✓' : '⭐'} ${esc(sn(wish))}</span>` : `<span class="wish muted">frei</span>`;
          h += g ? `<button class="sock full" data-a="eqsock" data-slot="${slot}" data-s="${k}">${dot(G.item(g))}<span>${esc(sn(g))}${wish && !ok ? ' ✗' : ''}</span>${tag}</button>`
            : `<button class="sock" data-a="eqsock" data-slot="${slot}" data-s="${k}">+ Stein${tag}</button>`;
        }
        h += `</div><div class="muted small" style="margin-top:4px">Fassung ${fi.m}/${fi.n}${fi.bonus ? ' · Grundwert <b class="good">+' + Math.round(fi.bonus * 100) + ' %</b>' : ''} <button class="btn ghost tiny" style="margin-left:6px" data-a="fasroll" data-slot="${slot}">🎲 Neu würfeln · ${fmt(G.fasCost(e))} Gold + 1 Stein</button></div>`;
      }
      const moreSock = G.eqSockets(nt) > G.eqSockets(t) ? ` · ${G.eqSockets(nt)} Sockel` : '';
      h += `<div class="muted small" style="margin-top:8px">Nächste Stufe: <b>${esc(rc.name)}</b> – ${fxText(G.eqBase(slot, nt))}${moreSock}</div>`;
      if (s.pendBuy['eq_' + slot]) h += `<div class="muted" style="margin-top:6px">🚶 wird geschmiedet und gebracht …</div>`;
      else if (rc.req || rc.lamp) h += `<div class="mats" style="margin-top:6px">${matHtml(rc.mats)}</div><div class="btns"><span class="req">🔒 Braucht ${esc(rc.req || rc.lamp)}</span>${orderBtn({ key: 'eq_' + slot, mats: rc.mats })}</div>`;
      else h += `<div class="mats" style="margin-top:6px">${matHtml(rc.mats)}</div>
        <div class="btns"><button class="btn" data-a="eqcraft" data-slot="${slot}" data-need="${rc.mats.map(m => m.join(':')).join(',')}">⚒️ Schmieden</button>${orderBtn({ key: 'eq_' + slot, mats: rc.mats })}</div>`;
      h += `</div>`;
    });
    h += `<div class="muted small" style="margin:6px 4px">Steine schleifst du unter „Was machst du?“ → 💍 Schleifen. Ersetzt du einen Stein im Sockel, wird der alte zerstört. Bei einem neuen Teil wandern die Steine mit.</div>`;
    openModal(h);
  }
  function gemModal(slot, k) {
    const s = S();
    const cur = s.equip[slot].gems && s.equip[slot].gems[k];
    const e0 = s.equip[slot], wish = k < G.baseSockets(e0.t) && e0.fas ? e0.fas[k] : null;
    const ids = G.CUTS.map(c => c.id).filter(id => s.truhe[id] > 0).sort((a, b) => (b === wish) - (a === wish));
    let h = `<div class="sheethead"><h2>Stein einsetzen</h2><button class="btn ghost tiny" data-a="equip">Zurück</button></div>`;
    h += `<div class="muted small" style="margin:0 4px 8px">${wish ? 'Wunschstein für diesen Sockel: <b>⭐ ' + esc(G.FIND_BY[wish].n) + '</b> – passt er, steigt der Grundwert des Teils.' + (s.truhe[wish] > 0 ? '' : ' (gerade keiner in der Truhe)') : 'Freier Sockel ohne Wunschstein.'}</div>`;
    if (cur) h += `<div class="card small">Jetzt: <b>${esc(G.FIND_BY[cur].n)}</b> – ${fxText(G.GEM_FX[cur])}<div class="bad small" style="margin-top:4px">Wird beim Ersetzen zerstört.</div></div>`;
    if (!ids.length) h += `<div class="card muted">Keine geschliffenen Steine in der Truhe. Schleif zuerst einen Rohstein.</div>`;
    ids.forEach(id => {
      h += `<div class="opt ${id === wish ? 'on' : ''}" data-a="eqput" data-slot="${slot}" data-s="${k}" data-id="${id}">${dot(G.item(id))}<div class="grow">${id === wish ? '⭐ ' : ''}${esc(G.FIND_BY[id].n)} <span class="muted">× ${fmt(s.truhe[id])}</span>
        <div class="muted small">${fxText(G.GEM_FX[id])}</div></div></div>`;
    });
    openModal(h);
  }

  /* ---------- 🗺️ Übersicht: Schnitt durch den Berg ---------- */
  let OVSEL = null, OVJUMP = false;
  function overviewModal() {
    const s = S(), W = 360, SURF = 250, LH = 92, best = G.bestOre(), nL = best + 2, SX = 326;
    const H = SURF + 66 + nL * LH + 34;
    const where = {}, shop = [];
    s.slots.forEach((sl, i) => {
      const nm = i === 0 ? 'Du' : sl.name, a = sl.act;
      if (i === 0 && s.trip) return;
      if (!a) return;
      if (a.type === 'mine') (where[a.i] = where[a.i] || []).push([nm, i === 0, sl.block]);
      else shop.push([nm, i === 0, a.type, sl.block]);
    });
    // kleiner Zwerg im Stil des Stollenbilds (Helm mit Lampe, Bart, Spitzhacke)
    const dwarf = (x, y, me, warn, tool) => `<g transform="translate(${x},${y})">
      <rect x="-5" y="2" width="4" height="7" rx="1" fill="#3b2a1f"/><rect x="1" y="2" width="4" height="7" rx="1" fill="#3b2a1f"/>
      <path d="M-7,3 Q-7,-8 -2,-10 H2 Q7,-8 7,3 Z" fill="${me ? '#3d6fb4' : '#7a4524'}" stroke="#2a160a" stroke-width=".8"/>
      <rect x="-7" y="-2" width="14" height="2" fill="#2b1a10"/>
      <circle cx="0" cy="-14" r="5" fill="#e0b088"/>
      <path d="M-5,-14 Q-5,-4 0,-2 Q5,-4 5,-14 Q2,-11 0,-11 Q-2,-11 -5,-14Z" fill="${me ? '#e9b64b' : '#c9732e'}"/>
      <path d="M-6,-16 Q-6,-22 0,-22 Q6,-22 6,-16Z" fill="#8a9098" stroke="#3c4046" stroke-width=".8"/>
      <circle cx="0" cy="-20" r="1.6" fill="#ffe08a"/>
      ${tool ? `<g><animateTransform attributeName="transform" type="rotate" values="20 6 -8;-35 6 -8;20 6 -8" dur="${0.8 + Math.random() * .4}s" repeatCount="indefinite"/>
        <line x1="5" y1="-7" x2="14" y2="-16" stroke="#7a5130" stroke-width="2" stroke-linecap="round"/>${tool === 'mine' ? '<path d="M10,-21 Q15,-18 18,-12" stroke="#9aa1a8" stroke-width="2.2" fill="none"/>' : '<rect x="11" y="-20" width="6" height="5" rx="1" fill="#7d8389"/>'}</g>` : ''}
      ${warn ? '<text x="7" y="-22" font-size="9">⚠️</text>' : ''}</g>`;
    const label = (x, y, t, fill, anchor) => `<text x="${x}" y="${y}" font-family="Georgia,serif" font-size="11" fill="${fill || '#f3dcb5'}" text-anchor="${anchor || 'start'}" style="paint-order:stroke" stroke="#000a" stroke-width="2.5">${esc(t)}</text>`;
    let g = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;border-radius:14px" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="ovSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140f1f"/><stop offset=".55" stop-color="#3a2a3a"/><stop offset="1" stop-color="#a0603a"/></linearGradient>
        <linearGradient id="ovRock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2a1d"/><stop offset=".3" stop-color="#2a1d14"/><stop offset="1" stop-color="#0e0906"/></linearGradient>
        <radialGradient id="ovLamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".5"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>
        <radialGradient id="ovFire" cx=".5" cy=".9" r=".9"><stop offset="0" stop-color="#fff2a8"/><stop offset=".4" stop-color="#ff9a2e"/><stop offset="1" stop-color="#c2360f"/></radialGradient>
        <linearGradient id="ovTun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a110b"/><stop offset="1" stop-color="#2b1e14"/></linearGradient>
      </defs>
      <rect width="${W}" height="${SURF}" fill="url(#ovSky)"/>
      ${[[30, 20], [80, 44], [140, 16], [210, 38], [260, 12], [300, 50], [120, 60]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#fff" opacity=".7"/>`).join('')}
      <circle cx="300" cy="40" r="13" fill="#f3e2b0" opacity=".9"/><circle cx="295" cy="37" r="13" fill="#3a2a3a" opacity=".25"/>
      <path d="M-10,${SURF - 40} L50,${SURF - 110} L90,${SURF - 80} L170,${SURF - 190} L240,${SURF - 100} L300,${SURF - 140} L370,${SURF - 60} V${SURF} H-10Z" fill="#2a2230"/>
      <path d="M150,${SURF - 163} L170,${SURF - 190} L190,${SURF - 163} L180,${SURF - 168} L170,${SURF - 158} L160,${SURF - 168}Z" fill="#e8e2d8" opacity=".85"/>
      <path d="M-10,${SURF - 30} L40,${SURF - 70} L110,${SURF - 50} L200,${SURF - 95} L280,${SURF - 55} L370,${SURF - 80} V${SURF} H-10Z" fill="#1f2a22"/>
      ${[[12, 0], [26, 6], [312, 2], [300, 8], [146, 4]].map(([x, d]) => `<path d="M${x},${SURF - 24 + d} l8,-26 l8,26z" fill="#18301f"/>`).join('')}
      <rect y="${SURF - 22}" width="${W}" height="22" fill="#2f3d24"/><rect y="${SURF - 22}" width="${W}" height="3" fill="#44582f"/>
      <rect y="${SURF}" width="${W}" height="${H - SURF}" fill="url(#ovRock)"/>`;
    // Gesteinsstruktur
    for (let k = 0; k < Math.floor((H - SURF) / 26); k++) {
      const y = SURF + 10 + k * 26 + ((k * 37) % 13), x = (k * 83) % (SX - 40);
      g += `<path d="M${x},${y} q12,-6 24,0 q-10,8 -24,0Z" fill="#000" opacity=".18"/><path d="M${(x + 140) % (SX - 30)},${y + 12} l18,-3 l10,5 l-14,4Z" fill="#4a3a2c" opacity=".35"/>`;
    }
    // Zwergenhalle
    const B = [['lager', 4], ['taverne', 54], ['bibliothek', 104], ['zunft', 154], ['holz', 204], ['fischerei', 256]];
    const deco = (k, x, y) => ({
      lager: `<rect x="${x + 6}" y="${y - 14}" width="10" height="10" fill="#8a6a3e" stroke="#3a2a14"/><rect x="${x + 28}" y="${y - 12}" width="10" height="8" fill="#8a6a3e" stroke="#3a2a14"/>`,
      taverne: `<ellipse cx="${x + 40}" cy="${y - 5}" rx="5" ry="6" fill="#7a4a24" stroke="#3a2010"/><line x1="${x + 35}" y1="${y - 7}" x2="${x + 45}" y2="${y - 7}" stroke="#2a1a10"/>`,
      bibliothek: `<rect x="${x + 16}" y="${y - 28}" width="12" height="9" fill="#ffcf7a" opacity=".85"/><line x1="${x + 19}" y1="${y - 28}" x2="${x + 19}" y2="${y - 19}" stroke="#7a4a24"/><line x1="${x + 24}" y1="${y - 28}" x2="${x + 24}" y2="${y - 19}" stroke="#7a4a24"/>`,
      zunft: `<rect x="${x + 21}" y="${y - 50}" width="2" height="14" fill="#5a4330"/><path d="M${x + 23},${y - 50} l10,4 l-10,4Z" fill="#c33"/>`,
      holz: `<g fill="#9a6a3a" stroke="#3a2010" stroke-width=".8"><circle cx="${x + 40}" cy="${y - 4}" r="3.5"/><circle cx="${x + 46}" cy="${y - 4}" r="3.5"/><circle cx="${x + 43}" cy="${y - 10}" r="3.5"/></g><path d="M${x - 8},${y} l7,-24 l7,24z" fill="#1d3a24"/>`,
      fischerei: `<ellipse cx="${x + 30}" cy="${y + 12}" rx="28" ry="6" fill="#2b5c7a"/><rect x="${x + 36}" y="${y + 4}" width="16" height="2.5" fill="#6a4a2a"/><path d="M${x + 22},${y + 12} q6,4 12,0" stroke="#8a6a3e" stroke-width="3" fill="none"/>`,
    })[k] || '';
    if (G.researched('zwergenhalle')) {
      B.forEach(([k, x]) => {
        const hb = G.HALL.find(h => h.key === k); if (!hb) return;
        const L = G.hallLv(k), building = s.build && s.build.key === k, y = SURF - 22;
        if (!L && !building) {
          g += `<g data-a="ovh" style="cursor:pointer" opacity=".45"><path d="M${x + 2},${y} V${y - 26} L${x + 22},${y - 44} L${x + 42},${y - 26} V${y}" fill="none" stroke="#d9c7a3" stroke-dasharray="3 3"/>${label(x + 22, y - 8, hb.icon, '#fff', 'middle')}</g>`;
          return;
        }
        g += `<g data-a="ovh" style="cursor:pointer">
          ${deco(k, x, y)}
          <rect x="${x + 2}" y="${y - 10}" width="40" height="10" fill="#6b6460" stroke="#2a2420"/>
          <path d="M${x + 6},${y - 10} h8 M${x + 20},${y - 10} v10 M${x + 30},${y - 5} h10" stroke="#4a4440" stroke-width=".8"/>
          <rect x="${x + 4}" y="${y - 30}" width="36" height="20" fill="#7a5a3a" stroke="#2a1a10"/>
          <path d="M${x},${y - 30} L${x + 22},${y - 48} L${x + 44},${y - 30}Z" fill="#5a2e1c" stroke="#2a1a10"/>
          <path d="M${x + 6},${y - 33} L${x + 22},${y - 45} L${x + 38},${y - 33}" stroke="#7a3e26" stroke-width="1" fill="none"/>
          ${k !== 'bibliothek' ? `<rect x="${x + 9}" y="${y - 25}" width="8" height="7" fill="#ffcf7a"><animate attributeName="opacity" values=".95;.7;.95" dur="${2 + (x % 7) / 3}s" repeatCount="indefinite"/></rect>` : ''}
          <rect x="${x + 25}" y="${y - 22}" width="9" height="12" rx="4" fill="#3a2414"/>
          <rect x="${x + 12}" y="${y - 58}" width="20" height="11" rx="2" fill="#8a6a3e" stroke="#3a2a14"/>
          <text x="${x + 22}" y="${y - 49.5}" text-anchor="middle" font-size="8.5" font-family="Georgia,serif" fill="#1a120c">${hb.icon}${L}</text>
          ${building ? `<g stroke="#c9a46a" stroke-width="1.5"><line x1="${x}" y1="${y}" x2="${x}" y2="${y - 52}"/><line x1="${x + 44}" y1="${y}" x2="${x + 44}" y2="${y - 52}"/><line x1="${x}" y1="${y - 26}" x2="${x + 44}" y2="${y - 26}"/><line x1="${x}" y1="${y}" x2="${x + 44}" y2="${y - 26}"/></g>
            <rect x="${x}" y="${y + 4}" width="44" height="4" rx="2" fill="#0009"/><rect x="${x}" y="${y + 4}" width="${44 * Math.min(1, s.build.t / s.build.dur)}" height="4" rx="2" fill="#e9b64b"/>` : ''}
        </g>`;
      });
    } else g += label(170, SURF - 40, 'Hier entsteht einmal die Zwergenhalle', '#f3dcb5', 'middle');
    // Förderturm & Schacht
    g += `<g><line x1="${SX - 16}" y1="${SURF - 22}" x2="${SX - 4}" y2="${SURF - 78}" stroke="#6a4423" stroke-width="4"/><line x1="${SX + 16}" y1="${SURF - 22}" x2="${SX + 4}" y2="${SURF - 78}" stroke="#6a4423" stroke-width="4"/>
      <line x1="${SX - 12}" y1="${SURF - 46}" x2="${SX + 12}" y2="${SURF - 46}" stroke="#5b3a1e" stroke-width="3"/>
      <g transform="translate(${SX},${SURF - 80})"><circle r="10" fill="none" stroke="#8a6a3e" stroke-width="3"/><g><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="4s" repeatCount="indefinite"/><line x1="-10" y1="0" x2="10" y2="0" stroke="#8a6a3e" stroke-width="2"/><line x1="0" y1="-10" x2="0" y2="10" stroke="#8a6a3e" stroke-width="2"/></g></g></g>
      <rect x="${SX - 9}" y="${SURF - 22}" width="18" height="${H - SURF - 10}" fill="#0b0705"/>
      <rect x="${SX - 11}" y="${SURF - 22}" width="3" height="${H - SURF - 10}" fill="#5b3a1e"/><rect x="${SX + 8}" y="${SURF - 22}" width="3" height="${H - SURF - 10}" fill="#5b3a1e"/>
      <g><animateTransform attributeName="transform" type="translate" values="0,0;0,${66 + best * LH};0,${66 + best * LH};0,0;0,0" keyTimes="0;0.42;0.54;0.96;1" dur="25s" repeatCount="indefinite"/>
        <line x1="${SX}" y1="${SURF - 80}" x2="${SX}" y2="${SURF - 10}" stroke="#aaa" stroke-width="1"/>
        <rect x="${SX - 7}" y="${SURF - 10}" width="14" height="12" fill="#8a6a3e" stroke="#3a2a14"/><rect x="${SX - 5}" y="${SURF - 14}" width="10" height="5" fill="${G.ore(best).c}"/></g>`;
    // Werkstatt
    const wy = SURF + 8;
    g += `<g><path d="M8,${wy + 46} V${wy + 14} Q8,${wy + 2} 22,${wy + 2} H${SX - 30} Q${SX - 18},${wy + 2} ${SX - 18},${wy + 14} V${wy + 46}Z" fill="url(#ovTun)" stroke="#120c08" stroke-width="2"/>
      <path d="M40,${wy + 46} V${wy + 22} Q52,${wy + 10} 64,${wy + 22} V${wy + 46}Z" fill="#5a4d42" stroke="#2a221c"/><path d="M45,${wy + 46} V${wy + 28} Q52,${wy + 18} 59,${wy + 28} V${wy + 46}Z" fill="url(#ovFire)"><animate attributeName="opacity" values="1;.75;1" dur="1.3s" repeatCount="indefinite"/></path>
      <path d="M86,${wy + 36} H108 Q112,${wy + 36} 112,${wy + 40} L102,${wy + 41} V${wy + 46} H92 V${wy + 41} Q86,${wy + 41} 86,${wy + 36}Z" fill="#55565e"/>
      <circle cx="${SX - 50}" cy="${wy + 36}" r="9" fill="#8a8f96" stroke="#3a3d40" stroke-width="2"><animateTransform attributeName="transform" type="rotate" from="0 ${SX - 50} ${wy + 36}" to="360 ${SX - 50} ${wy + 36}" dur="2s" repeatCount="indefinite"/></circle>
      ${label(14, wy + 16, 'Werkstatt')}</g>`;
    shop.forEach(([nm, me, t, bl], k) => { const x = 130 + k * 32; g += dwarf(x, wy + 37, me, !!bl, t === 'mine' ? 'mine' : 'ham') + `<text x="${x}" y="${wy + 14}" text-anchor="middle" font-size="7.5" fill="#f3dcb5">${esc(nm)}</text>`; });
    // Sohlen als Stollen – jede Sohle sieht etwas anders aus (fest je Sohle), tiefer = dunkler
    const rnd = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < nL; i++) {
      const o = G.ore(i), y = SURF + 66 + i * LH, open = i <= best, sel = OVSEL === i;
      const dark = Math.min(0.72, i * 0.055);
      const x0 = 10 + Math.round(rnd(i, 1) * 46), ty = y + 22 + Math.round(rnd(i, 2) * 10), th = 32 + Math.round(rnd(i, 3) * 14);
      const slope = Math.round((rnd(i, 4) - 0.5) * 10), x1 = SX - 12, fl = ty + th, fl0 = fl + slope;   // Boden links (fl0) bis rechts (fl)
      const roof = Math.floor(rnd(i, 5) * 3);
      g += `<g data-a="ovl" data-i="${i}" style="cursor:pointer"><rect x="0" y="${y}" width="${SX - 9}" height="${LH}" fill="#000" opacity="${dark}"/>`;
      const nv = 4 + Math.floor(rnd(i, 6) * 5);
      for (let k = 0; k < nv; k++) { const vx = 14 + rnd(i, 10 + k) * (SX - 50), vy = y + 4 + rnd(i, 30 + k) * (LH - 10), sz = 0.7 + rnd(i, 50 + k) * 0.9;
        if (vy > ty - 4 && vy < fl + 4 && vx > x0 - 6) continue;
        g += `<path transform="translate(${vx},${vy}) scale(${sz})" d="M0,0 l7,-3 l6,4 l-5,4 l-8,-1Z" fill="${o.c}" opacity="${open ? .9 : .3}" stroke="#0006" stroke-width=".6"/>`; }
      if (open) {
        let top;
        if (roof === 0) top = `M${x0},${fl0} V${ty + 10} Q${x0},${ty} ${x0 + 12},${ty} H${x1}`;
        else if (roof === 1) top = `M${x0},${fl0} V${ty + 6} L${x0 + 8},${ty} H${x0 + (x1 - x0) * .45} L${x0 + (x1 - x0) * .55},${ty + 4} H${x1}`;
        else { top = `M${x0},${fl0} V${ty + 8}`; for (let xx = x0; xx < x1; xx += 14) top += ` L${xx + 7},${ty + (rnd(i, 70 + xx) * 6 | 0)} L${xx + 14},${ty + 2}`; }
        const path = `${top} V${fl} L${x0},${fl0}Z`;
        g += `<path d="${path}" fill="url(#ovTun)" stroke="${sel ? '#e9b64b' : '#0d0805'}" stroke-width="${sel ? 2 : 1.5}"/>
          <path d="${path}" fill="#000" opacity="${dark * 0.8}"/>
          <path d="M${x0},${fl0} L${x1},${fl}" stroke="#0d0805" stroke-width="4"/>
          <path d="M${x0 + 4},${fl0 - 3} L${x1 - 2},${fl - 3}" stroke="#6b6460" stroke-width="1.1" opacity="${1 - dark * .6}"/>`;
        if (roof === 2) for (let k = 0; k < 3; k++) { const sx = x0 + 30 + rnd(i, 90 + k) * (x1 - x0 - 60); g += `<path d="M${sx},${ty + 1} l3,${6 + rnd(i, 95 + k) * 6} l3,${-6 - rnd(i, 95 + k) * 6}Z" fill="#3a2a1d"/>`; }
        const gap = 40 + Math.round(rnd(i, 7) * 34), tilt = Math.floor(rnd(i, 8) * 4);
        let n = 0;
        for (let bx = x0 + 14 + Math.round(rnd(i, 9) * 10); bx < x1 - 12; bx += gap, n++) {
          const fy = fl0 + (fl - fl0) * ((bx - x0) / (x1 - x0)), rot = n === tilt ? (rnd(i, 11) > .5 ? 7 : -7) : 0;
          g += `<g transform="rotate(${rot} ${bx + 2} ${fy})"><rect x="${bx}" y="${ty + 3}" width="4" height="${fy - ty - 5}" fill="#5b3a1e"/><rect x="${bx - 6}" y="${ty + 1}" width="16" height="4" fill="#6a4423"/></g>`;
        }
        const lx = x0 + 50 + rnd(i, 12) * (x1 - x0 - 90), floorAt = x => fl0 + (fl - fl0) * ((x - x0) / (x1 - x0));
        g += `<circle cx="${lx}" cy="${ty + 12}" r="${22 + dark * 14}" fill="url(#ovLamp)"><animate attributeName="opacity" values="1;.6;1" dur="${1.4 + i % 3 * .3}s" repeatCount="indefinite"/></circle>
          <rect x="${lx - 3}" y="${ty + 7}" width="6" height="8" rx="1.5" fill="#ffcc66" stroke="#3a2a1c"/>`;
        const cx = x0 + 70 + rnd(i, 13) * (x1 - x0 - 110), cy = floorAt(cx) - 6;
        g += `<g transform="translate(${cx},${cy})"><rect x="-9" y="-7" width="18" height="8" fill="#5a4330" stroke="#2a1a10"/><rect x="-7" y="-10" width="14" height="4" fill="${o.c}"/><circle cx="-5" cy="2" r="2" fill="#222"/><circle cx="5" cy="2" r="2" fill="#222"/></g>`;
        // Kleinigkeiten (1–2 je Sohle)
        const ex = [Math.floor(rnd(i, 14) * 6), Math.floor(rnd(i, 15) * 8)];
        ex.forEach((e, k) => {
          const ex_x = x0 + 20 + rnd(i, 16 + k) * (x1 - x0 - 50), ef = floorAt(ex_x);
          if (e === 0) g += `<path d="M${ex_x - 12},${ty} V${ty - 12} Q${ex_x},${ty - 20} ${ex_x + 12},${ty - 12} V${ty}Z" fill="#1a110b" stroke="#0d0805"/>`;                     // Nische
          else if (e === 1) g += `<g stroke="#8a6a3e" stroke-width="1.5"><line x1="${ex_x}" y1="${ty + 2}" x2="${ex_x}" y2="${ef}"/><line x1="${ex_x + 7}" y1="${ty + 2}" x2="${ex_x + 7}" y2="${ef}"/>${[6, 13, 20, 27].map(d => `<line x1="${ex_x}" y1="${ty + d}" x2="${ex_x + 7}" y2="${ty + d}"/>`).join('')}</g>`; // Leiter
          else if (e === 2) g += `<rect x="${ex_x}" y="${ef - 9}" width="9" height="9" fill="#8a6a3e" stroke="#3a2a14"/><rect x="${ex_x + 9}" y="${ef - 6}" width="7" height="6" fill="#7a5a34" stroke="#3a2a14"/>`; // Kisten
          else if (e === 3) g += `<ellipse cx="${ex_x}" cy="${ef - 1}" rx="10" ry="2" fill="#2b5c7a" opacity=".7"/>`;                                                          // Pfütze
          else if (e === 4) g += `<path d="M${ex_x},${ef} l3,-7 l3,7Z M${ex_x + 8},${ef} l2,-5 l2,5Z" fill="#4a3a2c"/>`;                                                       // Tropfsteine
          else if (e === 5) g += `<g fill="#c9b07a"><circle cx="${ex_x}" cy="${ef - 3}" r="2.5"/><circle cx="${ex_x + 5}" cy="${ef - 2}" r="2"/></g><g fill="#6be0b0" opacity=".6"><circle cx="${ex_x}" cy="${ef - 4}" r="1"/></g>`; // Pilze
        });
        (where[i] || []).forEach(([nm, me, bl], k) => { const x = x0 + 26 + k * 38; g += dwarf(x, floorAt(x) - 11, me, !!bl, 'mine') + `<text x="${x}" y="${ty + 9}" text-anchor="middle" font-size="7.5" fill="#f3dcb5">${esc(nm)}</text>`; });
      } else {
        g += `<path d="M${x1},${fl} V${ty + 8} H${x1 - 40} L${x1 - 52},${fl}Z" fill="#0d0805" stroke="#1a110b"/>
          <path d="M${x1 - 60},${fl} l10,-14 l12,4 l8,10Z M${x1 - 40},${fl} l8,-10 l10,6 l4,4Z" fill="#4a3a2c"/>`;
      }
      g += label(14, y + 14, G.layerName(i) + ' · ' + (i + 1) * 40 + ' m · ' + o.n, open ? '#f3dcb5' : '#9c8a70');
      if (!open) g += label(14, ty + 26, '🔒 ' + (G.actReq({ type: 'mine', i }) || ''), '#ff8a80');
      g += `<rect x="${SX - 12}" y="${fl - 4}" width="12" height="4" fill="#5b3a1e"/></g>`;
    }
    const way = (t, nm, me, row) => { if (!t) return; const p = Math.min(1, t.t / t.dur), q = p < .5 ? p * 2 : 2 - p * 2, x = 20 + q * 270 + row * 6;
      g += dwarf(x, SURF - 4, me, false, null) + label(x, SURF + 9 + row * 10, nm + ' → ' + ({ haendler: 'Händler', koenig: 'König', halle: 'Halle', lager: 'Lager' }[t.dest || 'koenig'] || ''), '#fff', 'middle'); };
    way(s.trip, 'Du', true, 0); way(s.amTrip, '👑', false, 1);
    g += label(14, H - 12, '… tiefer liegt unerforschtes Gestein', '#7a6a55') + `</svg>`;
    let info = '';
    if (OVSEL != null) {
      const o = G.ore(OVSEL), ws = (where[OVSEL] || []).map(x => x[0]), req = G.actReq({ type: 'mine', i: OVSEL });
      info = `<div class="card small" style="margin-bottom:8px"><b>${esc(G.layerName(OVSEL))} · ${esc(o.n)}</b><div class="muted small">${req ? '🔒 ' + esc(req) : 'ab Bergbau ' + (o.lvl + (o.m || 0))} · Wert ${fmt(o.v)} Gold${o.noBar ? '' : ' · Barren: ' + esc(o.bar)}</div>
        <div class="small" style="margin-top:4px">${ws.length ? '⛏️ ' + ws.map(esc).join(', ') : 'Gerade arbeitet hier niemand.'}</div></div>`;
    }
    openModal(`<div class="sheethead"><h2>🗺️ Übersicht</h2></div>${info}<div id="ovwrap">${g}</div>`);
    if (OVJUMP) { OVJUMP = false; const me = s.slots[0].act, i = me && me.type === 'mine' ? me.i : 0; const sh = $('#sheet'); const svg = sh.querySelector('svg'); if (svg) { const sc = svg.getBoundingClientRect().width / W; sh.scrollTop = Math.max(0, (SURF + 66 + i * LH) * sc - 160); } }
  }
  function gemKeepModal(id) {
    const s = S(), f = G.FIND_BY[id], cur = s.gemKeep && s.gemKeep[id];
    openModal(`<div class="sheethead"><h2>Steine behalten</h2></div>
      <div class="row" style="margin:6px 4px 12px">${dot({ kind: f.kind, c: f.c || '#d9c7a3' })}<div class="grow"><b>${esc(f.n)}</b><div class="muted small">In der Truhe: ${fmt(s.truhe[id] || 0)}</div></div></div>
      <div class="muted small" style="margin:0 4px 10px">So viele bleiben in der Truhe. Alles darüber verkauft der Transport bzw. du beim Händler. 0 = alle verkaufen.</div>
      <div class="minrow"><button class="btn" data-a="minstep" data-step="-10">−10</button><button class="btn" data-a="minstep" data-step="-1">−1</button>
        <input id="minval" type="number" inputmode="numeric" min="0" value="${cur != null ? cur : 5}"><button class="btn" data-a="minstep" data-step="1">+1</button><button class="btn" data-a="minstep" data-step="10">+10</button></div>
      <div class="row" style="gap:8px;margin-top:12px"><button class="btn gold big" data-a="gksave" data-id="${id}">Speichern</button>
        ${cur != null ? `<button class="btn ghost" data-a="gkclear" data-id="${id}">Entfernen</button>` : ''}</div>`);
  }
  function minModal(id) {
    const s = S(), it = G.item(id);
    openModal(`<div class="sheethead"><h2>Mindestbestand</h2></div>
      <div class="row" style="margin:6px 4px 12px">${dot(it)}<div class="grow"><b>${esc(it.name)}</b><div class="muted small">Im Rucksack: ${fmt(s.inv[id] || 0)}</div></div></div>
      <div class="muted small" style="margin:0 4px 10px">So viele bleiben immer im Rucksack. Verkauft wird nur, was darüber liegt. Schmelzen, Schmieden, Aufträge und Verbesserungen dürfen das Material trotzdem verbrauchen.</div>
      <div class="minrow">
        <button class="btn" data-a="minstep" data-step="-10">−10</button>
        <button class="btn" data-a="minstep" data-step="-1">−1</button>
        <input id="minval" type="number" inputmode="numeric" min="0" value="${s.minKeep[id] || 0}">
        <button class="btn" data-a="minstep" data-step="1">+1</button>
        <button class="btn" data-a="minstep" data-step="10">+10</button>
      </div>
      <div class="row" style="gap:8px;margin-top:14px">
        <button class="btn gold big" data-a="minsave" data-id="${id}">Speichern</button>
        ${s.minKeep[id] ? `<button class="btn ghost" data-a="minclear" data-id="${id}">Entfernen</button>` : ''}
      </div>`);
  }

  function reportModal(r) {
    const s = S();
    let h = `<h2>Während du weg warst …</h2>
      <div class="muted">Du warst ${G.fmtTime(r.elapsed)} weg.${r.capped ? ` Gezählt werden höchstens ${G.offlineCapH()} Std (Offline-Grenze).` : ''}</div>`;
    if (r.stuckAt != null) h += `<div class="card" style="margin-top:10px;border-color:#a8402c">⚠️ Nach ${G.fmtTime(r.stuckAt)} war ${s.up.transport ? 'nichts mehr zu tun' : 'dein Rucksack voll'} – danach stand die Arbeit still.</div>`;
    h += `<div class="card" style="margin-top:10px">`;
    let any = false;
    G.SKILLS.forEach(sk => {
      const x = r.xp[sk.id]; if (!x) return; any = true;
      const lv = r.lv[sk.id];
      h += `<div class="stat"><span>${sk.icon} ${sk.n}</span><span class="num">+${fmt(x)} EP${lv ? ` · <b class="goldtxt">${lvlText(lv.from)} → ${lvlText(lv.to)}</b>` : ''}</span></div>`;
    });
    if (!any) h += `<div class="muted">Keine EP gesammelt.</div>`;
    h += `</div>`;
    const items = Object.entries(r.items);
    if (items.length) {
      h += `<div class="card">`;
      items.forEach(([id, n]) => { const it = G.item(id); h += `<div class="stat"><span>${dot(it)} ${esc(it.name)}</span><span class="num">+${fmt(n)}</span></div>`; });
      h += `</div>`;
    }
    if (r.gold > 0) h += `<div class="card"><div class="stat"><span>💰 Verkauft für</span><span class="goldtxt num">${fmt(r.gold)} Gold</span></div></div>`;
    const ms = Object.entries(r.mast || {});
    const lost = Object.entries(r.lost || {});
    if (lost.length) h += `<div class="card" style="border-color:#a8402c">🧰 Truhe war voll – verloren: ${lost.map(([id, n]) => n + '× ' + esc(G.FIND_BY[id].n)).join(', ')}</div>`;
    if (r.qdone) h += `<div class="card">✓ Dein Schichtplan wurde erledigt.</div>`;
    if (r.built) { const hb = G.HALL.find(x => x.key === r.built); h += `<div class="card">${hb.icon} ${esc(hb.n)} fertig gebaut.</div>`; }
    if (r.tav) h += `<div class="card">🍺 ${r.tav} Taverne-Aufgabe${r.tav > 1 ? 'n' : ''} geschafft.</div>`;
    if (r.research) h += `<div class="card">📜 Forschung abgeschlossen: <b>${esc(resLabel(r.research))}</b></div>`;
    if (ms.length) {
      h += `<div class="card">`;
      ms.forEach(([id, L]) => { h += `<div class="stat"><span>🏅 ${esc(G.item(id).name)}</span><span class="goldtxt">Meisterschaft ${L}</span></div>`; });
      h += `</div>`;
    }
    const finds = Object.entries(r.finds);
    if (finds.length) {
      h += `<div class="card">`;
      finds.forEach(([id, n]) => { const f = G.FIND_BY[id]; h += `<div class="stat"><span>${dot({ kind: f.kind, c: f.c || '#d9c7a3' })} ${esc(f.n)}</span><span class="num">+${n}</span></div>`; });
      h += `</div>`;
    }
    h += `<button class="btn gold big" data-a="close">Weiter graben</button>`;
    openModal(h);
  }

  function introModal() {
    openModal(`<h2>Willkommen im Tiefenwerk</h2>
      <p>Du bist ein junger Zwerg mit einem eigenen Stollen. Der Berg ist tief – sehr tief.</p>
      <div class="card">
        <div class="stat"><span>⛏️ Du baust automatisch ab, was du auswählst.</span></div>
        <div class="stat"><span>🎒 Ist der Rucksack voll, stoppt die Arbeit. Dann geh zum Händler – der Weg kostet Zeit.</span></div>
        <div class="stat"><span>⚒️ Mit Gold kaufst du bessere Werkzeuge, Lampen und Helfer.</span></div>
        <div class="stat"><span>🌙 Auch wenn die App zu ist, wird weitergegraben – bis zur Offline-Grenze.</span></div>
      </div>
      <button class="btn gold big" data-a="close">Ab in den Stollen</button>`);
  }

  /* ---------- Aktionen ---------- */
  function download(name, text) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function action(b) {
    const s = S(), d = b.dataset;
    switch (d.a) {
      case 'close': dismissModal(); break;
      case 'pick': pickModal(+d.i); break;
      case 'assign': {
        const act = { type: d.type, i: +d.i };
        const r = G.actReq(act);
        if (r) { toast('🔒 ' + esc(r), 'warn'); return; }
        G.assign(+d.slot, act); closeModal(); break;
      }
      case 'sellall': { const r = G.startTrip(); if (r) toast(esc(r), 'warn'); break; }
      case 'min': minModal(d.id); break;
      case 'minstep': { const el = $('#minval'); el.value = Math.max(0, (parseInt(el.value, 10) || 0) + +d.step); break; }
      case 'minsave': {
        const v = Math.max(0, parseInt($('#minval').value, 10) || 0);
        if (v) s.minKeep[d.id] = v; else delete s.minKeep[d.id];
        G.bump(); closeModal(); break;
      }
      case 'minclear': delete s.minKeep[d.id]; G.bump(); closeModal(); break;
      case 'keep': s.keep[d.id] = !s.keep[d.id]; if (!s.keep[d.id]) delete s.keep[d.id]; G.bump(); break;
      case 'fsell': s.fsell[d.id] = !s.fsell[d.id]; if (!s.fsell[d.id]) delete s.fsell[d.id]; G.bump(); break;
      case 'fsellall': {
        const ids = G.TREASURE.map(f => f.id).filter(id => s.truhe[id] || s.seen[id]);
        const allOn = ids.every(id => s.fsell[id]);
        ids.forEach(id => { if (allOn) delete s.fsell[id]; else s.fsell[id] = true; });
        G.bump(); break;
      }
      case 'mastery': masteryModal(); break;
      case 'gobuch': tab = 'buch'; window.scrollTo(0, 0); render('top'); break;
      case 'goahn': tab = 'ahnenerbe'; document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === 'buch')); window.scrollTo(0, 0); view.style.minHeight = ''; render('top'); break;
      case 'tlearn': { const r = G.learnTalent(d.key); toastR(r, '⚱️ Talent gelernt'); break; }
      case 'respec': { if (!confirm2(d)) break; const r = G.respec(); toastR(r, '⚱️ Pfad zurückgesetzt – Siegel gutgeschrieben'); break; }
      case 'prest': prestigeModal(); break;
      case 'pkeep': { const k = d.slot, i = PKEEP.indexOf(k); if (i >= 0) PKEEP.splice(i, 1); else if (PKEEP.length < 2) PKEEP.push(k); else { toast('Nur 2 Plätze wählbar', 'warn'); break; } prestigeModal(); break; }
      case 'pgo2': {
        try { localStorage.setItem('tiefenwerk_backup_prestige', G.exportCode()); } catch (e) {}
        const pts = G.ahnPoints().total, r = G.prestige(PKEEP.slice()); closeModal();
        if (r) { toast(esc(r), 'warn'); break; }
        tab = 'ahnenerbe'; window.scrollTo(0, 0); render('top'); banner('⚱️', 'Ahnenerbe!', '+' + pts + ' Ahnensiegel – ein neuer Durchlauf beginnt'); break;
      }
      case 'prestore': { const c = localStorage.getItem('tiefenwerk_backup_prestige'); if (!c) { toast('Keine Sicherung vorhanden', 'warn'); break; } if (!confirm2(d)) break; G.importCode(c); render('top'); toast('Sicherung von vor dem Prestige geladen'); break; }
      case 'goverw': tab = 'verwaltung'; document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === 'buch')); window.scrollTo(0, 0); view.style.minHeight = ''; render('top'); break;
      case 'lmove': lagerModal(d.id, d.dir); break;
      case 'lgo': { const n = Math.max(1, parseInt($('#minval').value, 10) || 1); const r = d.dir === 'store' ? G.startLager([[d.id, n]], [], d.who) : G.startLager([], [[d.id, n]], d.who); closeModal(); toastR(r, d.who === 'am' ? '👑 Auftragsmeister geht zum Lagerhaus' : '🚶 Du gehst zum Lagerhaus'); break; }
      case 'amstore': s.amStore = !s.amStore; G.bump(); break;
      case 'tavok': { const r = G.tavAccept(+d.t); toastR(r, '🍺 Aufgabe angenommen'); break; }
      case 'wmod': { const r = G.weekMod(d.kind, +d.w); toastR(r, '🏛️ Großauftrag geändert'); break; }
      case 'chains': chainPickModal(); break;
      case 'chain': CH.id = d.id; CH.qty = CH.qty || 1; chainModal(); break;
      case 'chq': CH.qty = Math.max(1, CH.qty + +d.step); chainModal(); break;
      case 'chstock': CH.stock = !CH.stock; chainModal(); break;
      case 'chgoal': { const r = G.addGoal(CH.id, CH.qty, d.once === '1'); if (r === 'wait') toast('⏳ Auf die Warteliste gesetzt'); else toastR(r, d.once === '1' ? '📋 Auftrag angelegt' : '📦 Als Vorrat übernommen'); break; }
      case 'equip': equipModal(); break;
      case 'eqcraft': purchase('eq_' + d.slot, false); break;
      case 'eqsock': gemModal(d.slot, +d.s); break;
      case 'eqput': { const r = G.eqSocket(d.slot, +d.s, d.id); if (r) toast(esc(r), 'warn'); else { toast('💍 Eingesetzt'); equipModal(); } break; }
      case 'wdeliver': { const r = G.startDelivery('week', +d.w); toastR(r, '🚶 Ware unterwegs zum König'); break; }
      case 'amup': G.amMove(d.q, -1); break;
      case 'amdn': G.amMove(d.q, 1); break;
      case 'wam': if (s.weekly) { s.weekly.am = !s.weekly.am; G.bump(); } break;
      case 'amfetch': s.amFetch = s.amFetch === false; G.bump(); break;
      case 'amdaily': s.amDaily = !s.amDaily; G.bump(); toast(s.amDaily ? '👑 Neue Tagesaufträge kommen automatisch in die Lagerliste' : '👑 Tagesaufträge wieder per Hand'); break;
      case 'qnew': pickModal(0, true); break;
      case 'qpick': { const r = G.actReq({ type: d.type, i: +d.i }); if (r) { toast('🔒 ' + esc(r), 'warn'); return; } qCondModal(d.type, +d.i); break; }
      case 'qmode': {
        document.querySelectorAll('.qmode').forEach(x => x.classList.toggle('on', x === b));
        const v = $('#qval'); $('#qnum').style.display = d.mode === 'b' ? 'none' : '';
        if (d.mode === 't' && +v.value === 50) v.value = 10; if (d.mode === 'n' && +v.value === 10) v.value = 50;
        break;
      }
      case 'qstep': { const el = $('#qval'); el.value = Math.max(1, (parseInt(el.value, 10) || 0) + +d.step); break; }
      case 'qadd': {
        if (s.queue.length >= G.qSlots()) { toast('Schichtplan ist voll', 'warn'); return; }
        const mode = document.querySelector('.qmode.on').dataset.mode;
        const n = Math.max(1, parseInt($('#qval').value, 10) || 1);
        s.queue.push({ type: d.type, i: +d.i, mode, n: mode === 'b' ? 0 : n, cnt: 0, sec: 0 });
        if (s.queue.length === 1) G.qReset(); else G.qResume();
        G.bump(); closeModal(); toast('📋 Eintrag hinzugefügt'); break;
      }
      case 'qup': case 'qdown': {
        const k = +d.q, j = d.a === 'qup' ? k - 1 : k + 1;
        if (j < 0 || j >= s.queue.length) return;
        const cur = s.queue[s.qIdx];
        [s.queue[k], s.queue[j]] = [s.queue[j], s.queue[k]];
        s.qIdx = s.queue.indexOf(cur); G.qSync(); G.bump(); break;
      }
      case 'qdel': {
        const k = +d.q;
        s.queue.splice(k, 1);
        if (k < s.qIdx) s.qIdx--;
        else if (k === s.qIdx && s.queue.length) { if (s.qIdx >= s.queue.length) s.qIdx = s.queue.length - 1; const c = s.queue[s.qIdx]; c.cnt = 0; c.sec = 0; }
        if (!s.queue.length) s.qIdx = 0;
        G.qSync(); G.bump(); break;
      }
      case 'qreset': G.qReset(); toast('↺ Schichtplan startet von vorn'); break;
      case 'einsatz': einsatzModal(+d.i); break;
      case 'seteinsatz': { const sl = s.slots[+d.i]; sl.einsatz = d.e; sl.managed = d.e !== 'frei'; sl.fin = true; sl.wait = false; if (!sl.managed && !sl.act) sl.act = { type: 'mine', i: G.bestOre() }; G.bump(); closeModal(); toast(`🧔 ${esc(sl.name)}: ${EINSATZ[d.e][1]}`); break; }
      case 'gnew': goalPickModal(false); break;
      case 'glink': { const r = G.linkGoal(d.kind, +d.r); if (r === 'removed') toast('📦 Vom Lagerverwalter entfernt'); else if (r === 'wait') toast('⏳ Auf die Warteliste gesetzt'); else toastR(r, '📦 Lagerverwalter produziert dafür'); break; }
      case 'gpick': if (GP_SELL) { const r = G.setSell(d.id); closeModal(); toastR(r, '💰 Wird jetzt laufend hergestellt und verkauft'); } else goalAmountModal(d.id); break;
      case 'sellset': goalPickModal(false, true); break;
      case 'selldel': G.setSell(null); break;
      case 'markview': s.ui = s.ui || { open: {} }; s.ui.markView = !s.ui.markView; window.scrollTo(0, 0); view.style.minHeight = ''; render('top'); break;
      case 'mark': { s.ui = s.ui || { open: {} }; const m = s.ui.marks = s.ui.marks || []; const i = m.indexOf(d.key); if (i >= 0) m.splice(i, 1); else { m.push(d.key); toast('⭐ Auf die Merkliste gesetzt (Platz ' + m.length + ')'); } render(true); break; }
      case 'mup': case 'mdown': { const m = s.ui.marks, i = m.indexOf(d.key), j = d.a === 'mup' ? i - 1 : i + 1; if (i < 0 || j < 0 || j >= m.length) return; [m[i], m[j]] = [m[j], m[i]]; render(true); break; }
      case 'onlybuy': s.ui = s.ui || { open: {} }; s.ui.onlyBuy = !s.ui.onlyBuy; window.scrollTo(0, 0); view.style.minHeight = ''; render('top'); break;
      case 'tavjump': s.tavJump = !s.tavJump; G.bump(); break;
      case 'fasroll': { if (!confirm2(Object.assign({ key: d.slot }, d))) break; const r = G.fasReroll(d.slot); toastR(r, '🎲 Neue Fassung gewürfelt'); if (!r) equipModal(); break; }
      case 'gkeep': gemKeepModal(d.id); break;
      case 'gksave': { const n = Math.max(0, parseInt($('#minval').value, 10) || 0); s.gemKeep = s.gemKeep || {}; s.gemKeep[d.id] = n; G.bump(); closeModal(); toast('💎 Behält ' + fmt(n) + ' – der Rest wird verkauft'); break; }
      case 'gkclear': { if (s.gemKeep) delete s.gemKeep[d.id]; G.bump(); closeModal(); break; }
      case 'ressel': { s.res = s.res || {}; s.res[d.r] = s.res[d.r] || { xp: 0, prog: 0, sel: null }; s.res[d.r].sel = d.i === '' ? null : +d.i; s.res[d.r].prog = 0; G.bump(); break; }
      case 'prov': { const r = G.provSwitch(d.m); toastR(r, '🍲 Proviant: ' + (d.m === 'tempo' ? 'Tempo' : 'Gehilfen-EP')); break; }
      case 'overview': OVSEL = null; OVJUMP = true; overviewModal(); break;
      case 'ovl': OVSEL = OVSEL === +d.i ? null : +d.i; overviewModal(); break;
      case 'ovh': closeModal(); tab = 'halle'; document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === 'halle')); window.scrollTo(0, 0); render('top'); break;
      case 'autocut': s.autoCut = !s.autoCut; G.bump(); break;
      case 'cutsel': s.cutSel = s.cutSel || {}; s.cutSel[d.id] = !s.cutSel[d.id]; G.bump(); break;
      case 'gadd': { const n = Math.max(1, parseInt($('#minval').value, 10) || 1); const r = G.addGoal(d.id, n, GP_ONCE); if (r === 'wait') { closeModal(); toast('⏳ Auf die Warteliste gesetzt'); } else if (r) toast(esc(r), 'warn'); else closeModal(); break; }
      case 'onew': goalPickModal(true); break;
      case 'gdel': s.goals.splice(+d.g, 1); G.bump(); break;
      case 'gup': case 'gdown': {
        const k = +d.g, same = x => G.isOrder(x) === G.isOrder(s.goals[k]) && !x.ready;
        let j = k; do { j += d.a === 'gup' ? -1 : 1; } while (j >= 0 && j < s.goals.length && !same(s.goals[j]));
        if (j < 0 || j >= s.goals.length) return;
        [s.goals[k], s.goals[j]] = [s.goals[j], s.goals[k]]; G.bump(); break;
      }
      case 'fach': fachModal(+d.i); break;
      case 'setfach': { const sl = s.slots[+d.i]; sl.fach = d.f; if (d.f === 'all' || sl.fach2 === d.f) sl.fach2 = ''; sl.fin = true; G.bump();
        if (G.researched('zweitfach') && d.f !== 'all') { fachModal(+d.i); toast(`🧔 ${esc(sl.name)}: Fach ${FACH[d.f][1]} – jetzt noch ein Zweitfach wählen?`); }
        else { closeModal(); toast(`🧔 ${esc(sl.name)}: Fach ${FACH[d.f][1]}`); } break; }
      case 'setfach2': { const sl = s.slots[+d.i]; sl.fach2 = d.f; sl.fin = true; G.bump(); closeModal(); toast(`🧔 ${esc(sl.name)}: ${fachText(sl)}`); break; }
      case 'fold': s.ui = s.ui || { open: {} }; s.ui.open[d.sec] = !s.ui.open[d.sec]; G.bump(); break;
      case 'buy': purchase(d.key, false); break;
      case 'smith': purchase(d.key, true); break;
      case 'pgo': { const r = G.startPurchase(d.key, d.who, d.sm === '1'); closeModal(); toastR(r, d.who === 'am' ? '👑 Auftragsmeister ist unterwegs zum Händler' : '🚶 Du gehst zum Händler'); break; }
      case 'oshop': { const r = G.orderShop(d.key); if (r === 'removed') toast('📦 Bestellung entfernt'); else if (r === 'wait') toast('⏳ Materialien stehen auf der Warteliste'); else toastR(r, '📦 Materialien stehen auf der Lagerliste'); if (!$('#modal').classList.contains('hidden') && d.key.startsWith('eq_')) equipModal(); break; }
      case 'gauto': { const on = !s.goals.find(g => g.src === 'shop' && g.ref === d.ref).auto; s.goals.forEach(g => { if (g.src === 'shop' && g.ref === d.ref) g.auto = on; }); G.bump(); toast(on ? '👑 Wird automatisch gekauft, sobald alles da ist' : 'Automatisch kaufen aus'); break; }
      case 'qloop': s.qLoop = !s.qLoop; G.bump(); break;
      case 'foreman': s.autoBest = !s.autoBest; G.bump(); break;
      case 'autosell': s.autoSell = !s.autoSell; G.bump(); toast(s.autoSell ? '🛒 Automatischer Verkauf an' : '⏸ Automatischer Verkauf aus'); break;
      case 'deliver': { const r = G.startDelivery('order', +d.ord); toastR(r, '🚶 Ware unterwegs zum König'); break; }
      case 'saveset':
        document.querySelectorAll('[data-set]').forEach(inp => {
          const v = inp.value.trim().replace(',', '.');
          if (v === '' || isNaN(+v)) delete s.settings[inp.dataset.set]; else s.settings[inp.dataset.set] = +v;
        });
        G.save(); G.bump(); render(true); toast('Gespeichert'); break;
      case 'defset': s.settings = {}; G.save(); G.bump(); render(true); toast('Standardwerte gesetzt'); break;
      case 'export': $('#code').value = G.exportCode(); toast('Code erstellt'); break;
      case 'copy': {
        const t = $('#code').value || G.exportCode(); $('#code').value = t;
        (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Kopiert'), () => { $('#code').select(); document.execCommand('copy'); toast('Kopiert'); });
        break;
      }
      case 'download': download('Tiefenwerk-Spielstand-' + G.todayStr() + '.txt', G.exportCode()); break;
      case 'import':
        try { G.importCode($('#code').value); render(true); toast('Spielstand geladen'); } catch (e) { toast('⚠️ Ungültiger Code'); }
        break;
      case 'reset':
        if (confirm('Wirklich den kompletten Fortschritt löschen?') && confirm('Ganz sicher? Das lässt sich nicht rückgängig machen.')) { G.reset(); render(true); toast('Neues Spiel gestartet'); }
        break;
    }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-a]');
    if (b) action(b);
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'chqty') { CH.qty = Math.max(1, parseInt(e.target.value, 10) || 1); chainModal(); return; }
    if (e.target.id !== 'file' || !e.target.files[0]) return;
    const fr = new FileReader();
    fr.onload = () => { try { G.importCode(fr.result); render(true); toast('Spielstand geladen'); } catch (err) { toast('⚠️ Ungültige Datei'); } };
    fr.readAsText(e.target.files[0]);
    e.target.value = '';
  });
  document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => {
    tab = b.dataset.tab;
    document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b));
    window.scrollTo(0, 0); view.style.minHeight = '';
    render('top');
  }));

  /* ---------- Start & Schleife ---------- */
  G.init();
  const first = G.update();
  render(true);
  if (!S().intro) { S().intro = true; introModal(); }
  else if (first && first.elapsed >= 60) reportModal(first);

  let lastBuyChk = 0, lastBuySig = '';
  function loop() {
    const r = G.update();
    if (r && r.elapsed >= 60) reportModal(r);
    if (G.rev !== lastRev && tab !== 'verwaltung') render();
    else if (tab === 'haendler' && S().ui && (S().ui.onlyBuy || S().ui.markView) && Date.now() - lastBuyChk > 1000) {   // Liste „Nur kaufbare“ aktuell halten
      lastBuyChk = Date.now();
      const sig = G.shopList().filter(e => canBuy(e, S())).map(e => e.key).join() + (S().ui.markView ? '|' + S().gold : '');
      if (sig !== lastBuySig) { lastBuySig = sig; render(); }
    }
    refresh(false);
    if (Date.now() - lastSave > 10000) { G.save(); lastSave = Date.now(); }
  }
  pickModal = regModal(pickModal); masteryModal = regModal(masteryModal); einsatzModal = regModal(einsatzModal); fachModal = regModal(fachModal);
  qCondModal = regModal(qCondModal); goalPickModal = regModal(goalPickModal); goalAmountModal = regModal(goalAmountModal); lagerModal = regModal(lagerModal);
  chainPickModal = regModal(chainPickModal); chainModal = regModal(chainModal); equipModal = regModal(equipModal); gemModal = regModal(gemModal);
  minModal = regModal(minModal); purchase = regModal(purchase); gemKeepModal = regModal(gemKeepModal); overviewModal = regModal(overviewModal);
  setInterval(loop, 250);
  document.addEventListener('visibilitychange', () => { if (document.hidden) G.save(); else loop(); });
  window.addEventListener('pagehide', () => G.save());
  window.__twOK = true;   // Start geklappt – Notfall-Anzeige wird nicht gebraucht

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
