/* One Piece TCG – Kartenportal
   Lädt einstellungen.json, data/bestand.csv und data/preise.json,
   zeigt die Karten, verwaltet die Auswahl und verschickt Preisvorschläge über FormSubmit. */
{
  const $ = (s) => document.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = (n) => (n == null || isNaN(n)) ? '–' : n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  const num = (s) => { if (s == null) return null; const t = String(s).trim().replace(/€/g, '').replace(/\s/g, ''); if (!t) return null; const n = parseFloat(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); return isNaN(n) ? null : n; };
  const safeUrl = (u) => (typeof u === 'string' && /^https:\/\//i.test(u.trim())) ? u.trim() : '';
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

  const SEITE = 60;
  let cfg = {}, items = [], gefiltert = [], zeige = SEITE;
  let auswahl = new Map(Object.entries(store.get('op-auswahl') || {}));

  /* ---------- CSV ---------- */
  function parseCSV(text) {
    text = text.replace(/^﻿/, '');
    const first = text.split(/\r?\n/)[0] || '';
    const d = (first.split(';').length > first.split(',').length) ? ';' : ',';
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === d) { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows.filter((r) => r.some((x) => x.trim() !== ''));
  }
  const SPALTEN = {
    code: ['code', 'nummer', 'kartennummer', 'nr'], name: ['name', 'karte', 'kartenname'], version: ['version', 'v'],
    rar: ['seltenheit', 'rarity'], zustand: ['zustand', 'condition'], anzahl: ['anzahl', 'menge', 'stück', 'stueck'],
    typ: ['typ', 'art'], richtpreis: ['richtpreis', 'preis', 'festpreis'], proEinheit: ['karten je einheit', 'karten pro einheit', 'stück je einheit'],
    cmId: ['cardmarket-id', 'cardmarket id', 'cm-id', 'idproduct'], cmLink: ['cardmarket-link', 'cardmarket link', 'link'],
    bild: ['bild', 'bild-url', 'foto'], notiz: ['notiz', 'bemerkung', 'hinweis'], sprache: ['sprache']
  };
  function zuObjekten(rows) {
    const head = rows[0].map((h) => h.trim().toLowerCase());
    const idx = {};
    for (const [k, al] of Object.entries(SPALTEN)) idx[k] = head.findIndex((h) => al.includes(h));
    return rows.slice(1).map((r) => { const o = {}; for (const k in idx) o[k] = idx[k] >= 0 ? (r[idx[k]] || '').trim() : ''; return o; });
  }

  /* ---------- Daten ---------- */
  async function laden() {
    const get = async (u, art) => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(u); return art === 'json' ? r.json() : r.text(); };
    const [c, csv, preise] = await Promise.all([
      get('einstellungen.json', 'json'),
      get('data/bestand.csv', 'text'),
      get('data/preise.json', 'json').catch(() => ({ karten: {} }))
    ]);
    cfg = c;
    const k = preise.karten || {};
    items = zuObjekten(parseCSV(csv)).map((o, i) => {
      const code = o.code.toUpperCase();
      const ver = parseInt(o.version, 10) || 1;
      const bulk = /bulk/i.test(o.typ);
      const anzahl = parseInt(o.anzahl, 10);
      const liste = k[code] || [];
      let p = null;
      if (o.cmId) p = liste.find((e) => String(e[1]) === o.cmId);
      if (!p) p = liste.find((e) => e[0] === ver) || (liste.length === 1 && ver === 1 ? liste[0] : null);
      const richt = num(o.richtpreis);
      const set = bulk ? 'Bulk' : (code.match(/^([A-Z]+\d*)-/) || [])[1] || (code.startsWith('P-') ? 'P' : '');
      return {
        id: [code, ver, o.zustand, o.name, i].join('|').replace(/\|\d+$/, '') || 'z' + i,
        code, name: o.name || (p && p[5] ? p[5].replace(/\s*\(.*$/, '') : code), ver, rar: o.rar, zustand: o.zustand,
        anzahl: isNaN(anzahl) ? 0 : anzahl, bulk, set, notiz: o.notiz,
        bild: safeUrl(o.bild) || (/^[\w\-./]+\.(jpe?g|png|webp)$/i.test(o.bild) && !o.bild.includes('..') ? o.bild : ''),
        proEinheit: Math.max(1, parseInt(o.proEinheit, 10) || 1),
        trend: richt ?? (p ? p[2] : null), low: richt != null ? null : (p ? p[3] : null), richt: richt != null,
        cmLink: safeUrl(o.cmLink) || (bulk ? '' : 'https://www.cardmarket.com/de/OnePiece/Products/Search?searchString=' + encodeURIComponent(code)),
        mehrVersionen: liste.length > 1
      };
    }).filter((it) => it.anzahl > 0 && (it.code || it.name));
    // doppelte IDs vermeiden
    const seen = new Set(); for (const it of items) { let id = it.id, n = 2; while (seen.has(id)) id = it.id + '#' + n++; it.id = id; seen.add(id); }
    for (const id of [...auswahl.keys()]) { const it = items.find((x) => x.id === id); if (!it) auswahl.delete(id); else if (auswahl.get(id) > it.anzahl) auswahl.set(id, it.anzahl); }

    $('#shopName').textContent = cfg.shopName || 'One Piece TCG';
    document.title = (cfg.shopName || 'One Piece TCG') + ' – Kartenportal';
    $('#untertitel').textContent = cfg.untertitel || '';
    $('#banner').hidden = !cfg.vorschau;
    const stueck = items.reduce((s, x) => s + x.anzahl, 0);
    $('#stat').textContent = `${items.length.toLocaleString('de-DE')} Angebote · ${stueck.toLocaleString('de-DE')} Stück · ${cfg.kartenSprache || 'Englisch'}e Karten`;
    $('#preisStand').textContent = 'Preise: Cardmarket-Trendpreis' + (preise.stand ? ', Stand ' + standText(preise.stand) : '') + '. Nur zur Orientierung, keine Verbindung zu Cardmarket. Bulk mit eigenem Richtpreis.';
    $('#rechtshinweis').textContent = cfg.rechtshinweis || '';
    $('#rechtsDlg').textContent = cfg.rechtshinweis || '';
    $('#zahlung').textContent = cfg.zahlung || 'nach Absprache';
    filterFuellen();
    highlights();
    versandTabelle();
    anwenden();
    leiste();
  }
  const standText = (s) => { const d = new Date(s); return isNaN(d) ? s : d.toLocaleDateString('de-DE'); };

  /* ---------- Filter & Liste ---------- */
  function filterFuellen() {
    const sets = [...new Set(items.map((x) => x.set).filter(Boolean))].sort((a, b) => a === 'Bulk' ? 1 : b === 'Bulk' ? -1 : a.localeCompare(b, 'de', { numeric: true }));
    $('#fSet').insertAdjacentHTML('beforeend', sets.map((s) => `<option>${esc(s)}</option>`).join(''));
    const rars = [...new Set(items.map((x) => x.rar).filter(Boolean))].sort();
    $('#fRar').insertAdjacentHTML('beforeend', rars.map((s) => `<option>${esc(s)}</option>`).join(''));
    const f = store.get('op-filter') || {};
    for (const k of ['q', 'fSet', 'fRar', 'fTyp', 'fSort']) if (f[k] != null && $('#' + k)) $('#' + k).value = f[k];
  }
  function anwenden() {
    const q = $('#q').value.trim().toLowerCase(), set = $('#fSet').value, rar = $('#fRar').value, typ = $('#fTyp').value, sort = $('#fSort').value;
    store.set('op-filter', { q, fSet: set, fRar: rar, fTyp: typ, fSort: sort });
    gefiltert = items.filter((x) =>
      (!q || (x.name + ' ' + x.code + ' ' + (x.rar || '')).toLowerCase().includes(q)) &&
      (!set || x.set === set) && (!rar || x.rar === rar) &&
      (!typ || (typ === 'bulk') === x.bulk));
    const p = (x) => x.trend ?? -1;
    const cmp = { 'preis-ab': (a, b) => p(b) - p(a), 'preis-auf': (a, b) => (a.trend ?? 1e9) - (b.trend ?? 1e9), nummer: (a, b) => a.code.localeCompare(b.code, 'de', { numeric: true }) || a.ver - b.ver, name: (a, b) => a.name.localeCompare(b.name, 'de') }[sort];
    gefiltert.sort(cmp);
    zeige = SEITE;
    rendern();
  }
  /* ---------- Kartenbilder ---------- */
  function bildUrls(x) {
    if (x.bild) return [x.bild];
    const kb = cfg.kartenbilder || {};
    if (x.bulk || !kb.offiziell || !safeUrl(kb.basis) || !/^[A-Z0-9]+-\d+[A-Z]?$/.test(x.code)) return [];
    const basis = kb.basis.replace(/\/?$/, '/');
    return x.ver > 1 ? [`${basis}${x.code}_p${x.ver - 1}.png`, `${basis}${x.code}.png`] : [`${basis}${x.code}.png`];
  }
  const RAR = (r) => { r = (r || '').toUpperCase();
    if (/MANGA/.test(r)) return 'manga'; if (/SP/.test(r)) return 'sp'; if (/SEC|TR/.test(r)) return 'sec';
    if (/PARALLEL|AA/.test(r)) return 'aa'; if (/^L/.test(r)) return 'l'; if (/SR/.test(r)) return 'sr';
    if (/^R/.test(r)) return 'r'; if (/UC/.test(r)) return 'uc'; return 'c'; };
  function platzhalter(x) {
    if (x.bulk) return `<div class="ph bulk"><i></i><i></i><i></i><span class="ph-n">${esc(x.proEinheit)}</span><span class="ph-t">Karten</span></div>`;
    return `<div class="ph r-${RAR(x.rar)}"><span class="ph-top"><span>${esc(x.code)}</span><span>${esc(x.rar || '')}</span></span><span class="ph-name">${esc(x.name)}</span></div>`;
  }
  function kartenbild(x, cls = '') {
    const urls = bildUrls(x);
    const img = urls.length ? `<img src="${esc(urls[0])}" data-alt="${esc(urls.slice(1).join(' '))}" alt="${esc(x.name + ' ' + x.code)}" loading="lazy" decoding="async">` : '';
    return `<div class="art ${cls}${urls.length ? ' hat-bild' : ''}">${platzhalter(x)}${img}</div>`;
  }
  // Bild nicht ladbar → nächste Quelle versuchen, sonst Platzhalter zeigen
  document.addEventListener('error', (e) => {
    const im = e.target; if (!(im instanceof HTMLImageElement) || !im.closest('.art')) return;
    const rest = (im.dataset.alt || '').split(' ').filter(Boolean);
    if (rest.length) { im.dataset.alt = rest.slice(1).join(' '); im.src = rest[0]; }
    else { im.closest('.art').classList.remove('hat-bild'); im.remove(); }
  }, true);
  document.addEventListener('load', (e) => { if (e.target instanceof HTMLImageElement && e.target.closest('.art')) e.target.closest('.art').classList.add('geladen'); }, true);

  function zeile(x) {
    const n = auswahl.get(x.id) || 0;
    const badges = [
      x.bulk ? '<span class="tag bulk">Bulk</span>' : '',
      x.rar ? `<span class="tag r-${RAR(x.rar)}">${esc(x.rar)}</span>` : '',
      !x.bulk && x.mehrVersionen ? `<span class="tag">V${x.ver}</span>` : ''
    ].join('');
    const meta = [x.bulk ? `je ${x.proEinheit} Karten` : esc(x.code), x.zustand ? esc(x.zustand) : '', `${x.anzahl}× da`].filter(Boolean).join(' · ');
    const preis = x.trend != null
      ? `<b>${eur(x.trend)}</b><small>${x.richt ? 'Richtpreis' : 'CM-Trend' + (x.low != null ? ' · ab ' + eur(x.low) : '')}</small>`
      : '<b>–</b><small>kein Preis</small>';
    const link = x.cmLink ? `<a class="cm" href="${esc(x.cmLink)}" target="_blank" rel="noopener">Cardmarket ↗</a>` : '';
    const act = n
      ? `<div class="stepper"><button type="button" class="icon" data-a="minus" data-id="${esc(x.id)}" aria-label="eins weniger">−</button><span class="qty">${n}</span><button type="button" class="icon" data-a="plus" data-id="${esc(x.id)}" aria-label="eins mehr" ${n >= x.anzahl ? 'disabled' : ''}>+</button></div>`
      : `<button type="button" class="pick" data-a="plus" data-id="${esc(x.id)}">Auswählen</button>`;
    return `<article class="tile${n ? ' sel' : ''}">
      <button type="button" class="zoom" data-zoom="${esc(x.id)}" aria-label="${esc(x.name)} groß ansehen">${kartenbild(x)}${n ? `<span class="stamp">${n}</span>` : ''}</button>
      <div class="info"><div class="badges">${badges}</div><h3>${esc(x.name)}</h3><div class="meta">${meta}</div>${x.notiz ? `<div class="note">${esc(x.notiz)}</div>` : ''}</div>
      <div class="price">${preis}${link}</div>${act}</article>`;
  }
  function highlights() {
    const top = items.filter((x) => !x.bulk && x.trend != null).sort((a, b) => b.trend - a.trend).slice(0, 5);
    $('#fan').innerHTML = top.map((x, i) => `<button type="button" class="fan-card f${i}" data-zoom="${esc(x.id)}" aria-label="${esc(x.name)} ansehen">${kartenbild(x)}<span class="fan-price">${eur(x.trend)}</span></button>`).join('');
    $('#fan').hidden = !top.length;
  }
  function zoom(id) {
    const x = items.find((i) => i.id === id); if (!x) return;
    $('#zoomBody').innerHTML = `${kartenbild(x, 'gross')}<div class="zoom-info"><h2>${esc(x.name)}</h2><p>${esc(x.bulk ? 'Bulk · je ' + x.proEinheit + ' Karten' : x.code + (x.mehrVersionen ? ' · Version ' + x.ver : ''))}${x.rar ? ' · ' + esc(x.rar) : ''}${x.zustand ? ' · Zustand ' + esc(x.zustand) : ''}</p>
      <p><b>${eur(x.trend)}</b> ${x.richt ? 'Richtpreis' : 'Cardmarket-Trend'} · ${x.anzahl} verfügbar</p>${x.notiz ? `<p>${esc(x.notiz)}</p>` : ''}
      <p class="zoom-act"><button type="button" class="primary" data-a="plus" data-id="${esc(x.id)}" data-close="1">Auswählen</button> ${x.cmLink ? `<a href="${esc(x.cmLink)}" target="_blank" rel="noopener">Auf Cardmarket ansehen ↗</a>` : ''}</p>
      <p class="hint">${(cfg.kartenbilder || {}).offiziell && !x.bild && !x.bulk ? 'Abbildung: offizielles Kartenbild. Bei Alt-Arts kann das gezeigte Motiv abweichen – im Zweifel frag nach einem Foto.' : ''}</p></div>`;
    $('#zoomDlg').showModal();
  }

  function rendern() {
    const sicht = gefiltert.slice(0, zeige);
    $('#liste').innerHTML = sicht.length ? sicht.map(zeile).join('') : '<div class="empty">Keine passenden Karten gefunden. Schreib mir gern über „Anfrage ohne Auswahl“ – vielleicht habe ich sie noch nicht eingetragen.</div>';
    $('#count').textContent = `${gefiltert.length.toLocaleString('de-DE')} Treffer`;
    $('#mehr').hidden = gefiltert.length <= zeige;
  }

  /* ---------- Auswahl ---------- */
  function aendern(id, d) {
    const it = items.find((x) => x.id === id); if (!it) return;
    const n = Math.min(it.anzahl, Math.max(0, (auswahl.get(id) || 0) + d));
    if (n) auswahl.set(id, n); else auswahl.delete(id);
    store.set('op-auswahl', Object.fromEntries(auswahl));
    rendern(); leiste();
    if ($('#dlg').open) dialogFuellen();
  }
  function summen() {
    let stueck = 0, karten = 0, cm = 0, ohnePreis = 0;
    for (const [id, n] of auswahl) {
      const it = items.find((x) => x.id === id); if (!it) continue;
      stueck += n; karten += n * it.proEinheit;
      if (it.trend != null) cm += n * it.trend; else ohnePreis += n;
    }
    return { stueck, karten, cm, ohnePreis, pos: auswahl.size };
  }
  function leiste() {
    const s = summen();
    $('#bar').classList.toggle('show', s.pos > 0);
    $('#barText').textContent = `${s.stueck} ausgewählt · Wert laut Cardmarket ${eur(s.cm)}`;
  }

  /* ---------- Versand ---------- */
  function porto(a) {
    if (typeof a.porto === 'number') return a.porto;
    const heute = new Date().toISOString().slice(0, 10);
    const daten = Object.keys(a.porto || {}).sort();
    let p = null; for (const d of daten) if (d <= heute) p = a.porto[d];
    return p ?? (daten.length ? a.porto[daten[0]] : null);
  }
  const kosten = (a) => Math.round(((porto(a) || 0) + (cfg.versand?.verpackung || 0)) * 100) / 100;
  function versandTabelle() {
    const v = cfg.versand || {};
    $('#versandHinweis').textContent = v.hinweis || '';
    $('#versandTab tbody').innerHTML = (v.arten || []).map((a) =>
      `<tr><td data-l="Versandart">${esc(a.name)}</td><td data-l="Geeignet für">${esc(a.info || '')}</td><td class="num" data-l="Porto + Verpackung">${eur(kosten(a))}</td></tr>`).join('') +
      `<tr><td data-l="Versandart">Höher versicherter Versand</td><td data-l="Geeignet für">Warenwert über ${eur(Math.max(0, ...(v.arten || []).map((a) => a.maxWert || 0)))}</td><td class="num" data-l="Kosten">nach Absprache</td></tr>`;
    const links = (v.links || []).filter((l) => safeUrl(l.url)).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.text)}</a>`).join(' · ');
    $('#versandFuss').innerHTML = `Enthalten ist eine Verpackungspauschale von ${eur(v.verpackung || 0)}. Die Versandart richtet sich nach Kartenanzahl und Warenwert (der höhere Wert aus Cardmarket-Preis und Preisvorschlag). Offizielle Preise: ${links}`;
  }
  function passendeVersandarten(karten, wert) {
    return (cfg.versand?.arten || []).filter((a) => karten <= (a.maxKarten ?? Infinity) && wert <= (a.maxWert ?? Infinity)).sort((a, b) => kosten(a) - kosten(b));
  }

  /* ---------- Dialog ---------- */
  function dialogFuellen() {
    const s = summen();
    $('#dlgTitle').textContent = s.pos ? 'Dein Preisvorschlag' : 'Anfrage';
    $('#selList').innerHTML = s.pos ? [...auswahl].map(([id, n]) => {
      const it = items.find((x) => x.id === id); if (!it) return '';
      return `<div class="sel-item">${kartenbild(it, 'mini')}<div><b>${esc(it.name)}</b> <span class="p">${esc(it.bulk ? 'Bulk' : it.code)}${it.mehrVersionen ? ' · V' + it.ver : ''}${it.zustand ? ' · ' + esc(it.zustand) : ''}</span></div>
        <span class="p">${n} × ${eur(it.trend)}</span>
        <div class="act"><button type="button" class="icon" data-a="minus" data-id="${esc(id)}" aria-label="eins weniger">−</button><button type="button" class="icon" data-a="plus" data-id="${esc(id)}" aria-label="eins mehr" ${n >= it.anzahl ? 'disabled' : ''}>+</button></div></div>`;
    }).join('') : '<p class="hint">Du hast keine Karten ausgewählt. Du kannst mir trotzdem schreiben, z. B. nach Karten fragen, die noch nicht gelistet sind, oder nach Bulk.</p>';
    $('#angebot').closest('.two').hidden = !s.pos;
    rechnen();
  }
  function rechnen() {
    const s = summen();
    const angebot = num($('#angebot').value);
    const wert = Math.max(angebot || 0, s.cm);
    const arten = passendeVersandarten(s.karten, wert);
    const sel = $('#versandart'), vorher = sel.value;
    sel.innerHTML = arten.length
      ? arten.map((a) => `<option value="${esc(a.id)}">${esc(a.name)} – ${eur(kosten(a))}</option>`).join('')
      : '<option value="absprache">Versicherter Versand – nach Absprache</option>';
    if ([...sel.options].some((o) => o.value === vorher)) sel.value = vorher;
    const a = arten.find((x) => x.id === sel.value);
    $('#versandInfo').textContent = a ? (a.info || '') : (cfg.versand?.ueberHoechstwert || '');
    const vk = a ? kosten(a) : null;
    if (!s.pos) { $('#sum').hidden = true; return; }
    $('#sum').hidden = false;
    $('#sum').innerHTML = `<div><span>${s.pos} Position(en), ${s.karten} Karte(n) · Wert laut Cardmarket</span><span>${eur(s.cm)}</span></div>
      ${s.ohnePreis ? `<div><span class="hint">${s.ohnePreis} Stück ohne hinterlegten Preis</span><span></span></div>` : ''}
      <div><span>Dein Preisvorschlag</span><span>${angebot ? eur(angebot) : '–'}</span></div>
      <div><span>Versand</span><span>${vk != null ? eur(vk) : 'nach Absprache'}</span></div>
      <div class="total"><span>Gesamt</span><span>${angebot ? (vk != null ? eur(angebot + vk) : eur(angebot) + ' + Versand') : '–'}</span></div>`;
  }
  function oeffnen() { $('#status').hidden = true; $('#senden').disabled = false; dialogFuellen(); $('#dlg').showModal(); }

  function mailText(nr) {
    const s = summen(); const angebot = num($('#angebot').value);
    const a = (cfg.versand?.arten || []).find((x) => x.id === $('#versandart').value);
    const zeilen = [...auswahl].map(([id, n]) => {
      const it = items.find((x) => x.id === id); if (!it) return '';
      return `${n} × ${it.bulk ? 'Bulk' : it.code}${it.mehrVersionen ? ' V' + it.ver : ''} ${it.name}${it.rar ? ' [' + it.rar + ']' : ''}${it.zustand ? ' (' + it.zustand + ')' : ''} – je ${eur(it.trend)}`;
    }).filter(Boolean);
    return {
      'Angebots-Nr': nr,
      'Name': $('#name').value.trim(),
      'email': $('#email').value.trim(),
      'Auswahl': zeilen.length ? zeilen.join('\n') : '(keine Karten ausgewählt)',
      'Wert laut Cardmarket': s.pos ? eur(s.cm) : '–',
      'Preisvorschlag': angebot ? eur(angebot) : '–',
      'Versand': a ? `${a.name} – ${eur(kosten(a))}` : (s.pos ? 'versicherter Versand nach Absprache' : '–'),
      'Gesamt inkl. Versand': angebot && a ? eur(angebot + kosten(a)) : '–',
      'Nachricht': $('#nachricht').value.trim() || '–'
    };
  }
  async function senden(e) {
    e.preventDefault();
    const st = $('#status'); const fehler = (t) => { st.className = 'status err'; st.textContent = t; st.hidden = false; };
    const s = summen(); const angebot = num($('#angebot').value);
    if ($('#honey').value) return;
    if (s.pos && !(angebot > 0)) return fehler('Bitte gib einen Preisvorschlag ein.');
    if (!s.pos && !$('#nachricht').value.trim()) return fehler('Bitte schreib eine Nachricht oder wähle Karten aus.');
    if (!$('#name').value.trim()) return fehler('Bitte gib deinen Namen an.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($('#email').value.trim())) return fehler('Bitte gib eine gültige E-Mail-Adresse an.');
    if (!$('#dsgvo').checked) return fehler('Bitte bestätige den Datenschutzhinweis.');
    const d = new Date();
    const nr = 'A' + d.toISOString().slice(2, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    const daten = mailText(nr);
    if (cfg.vorschau) {
      st.className = 'status ok'; st.hidden = false;
      st.innerHTML = '<b>Vorschau:</b> Diese E-Mail würde an dich gehen:<pre class="preview"></pre>';
      st.querySelector('pre').textContent = Object.entries(daten).map(([k, v]) => `${k === 'email' ? 'E-Mail' : k}: ${v}`).join('\n');
      return;
    }
    const ziel = cfg.formsubmitAdresse || cfg.email;
    $('#senden').disabled = true; st.className = 'status'; st.textContent = 'Wird gesendet …'; st.hidden = false;
    try {
      const r = await fetch('https://formsubmit.co/ajax/' + encodeURIComponent(ziel), {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          _subject: s.pos ? `Preisvorschlag ${nr}: ${s.stueck} Stück für ${eur(angebot)}` : `Anfrage ${nr} von ${daten.Name}`,
          _template: 'table', _captcha: 'false',
          _autoresponse: `Hallo ${daten.Name}, danke für deine Nachricht (${nr}). Ich melde mich so schnell wie möglich per E-Mail. Viele Grüße, ${cfg.shopName || ''}`,
          ...daten
        })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || String(j.success) === 'false') throw new Error(j.message || 'Fehler');
      st.className = 'status ok';
      st.textContent = `Danke! Dein ${s.pos ? 'Preisvorschlag' : 'Anfrage'} (${nr}) ist angekommen. Du bekommst gleich eine Bestätigung per E-Mail, meine Antwort folgt persönlich.`;
      auswahl.clear(); store.set('op-auswahl', {}); rendern(); leiste();
      $('#selList').innerHTML = ''; $('#sum').hidden = true; $('#angebot').value = ''; $('#nachricht').value = '';
    } catch (err) {
      $('#senden').disabled = false;
      fehler(`Das Senden hat leider nicht geklappt. Bitte schreib mir direkt an ${cfg.email}.`);
    }
  }

  /* ---------- Ereignisse ---------- */
  let t; $('#q').addEventListener('input', () => { clearTimeout(t); t = setTimeout(anwenden, 150); });
  for (const id of ['#fSet', '#fRar', '#fTyp', '#fSort']) $(id).addEventListener('change', anwenden);
  $('#mehr').addEventListener('click', () => { zeige += SEITE; rendern(); });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]');
    if (b) { aendern(b.dataset.id, b.dataset.a === 'plus' ? 1 : -1); if (b.dataset.close) $('#zoomDlg').close(); return; }
    const z = e.target.closest('[data-zoom]'); if (z) zoom(z.dataset.zoom);
  });
  $('#zoomClose').addEventListener('click', () => $('#zoomDlg').close());
  $('#zoomDlg').addEventListener('click', (e) => { if (e.target === $('#zoomDlg')) $('#zoomDlg').close(); });
  $('#barBtn').addEventListener('click', oeffnen);
  $('#anfrageLink').addEventListener('click', (e) => { e.preventDefault(); oeffnen(); });
  $('#dlgClose').addEventListener('click', () => $('#dlg').close());
  $('#angebot').addEventListener('input', rechnen);
  $('#versandart').addEventListener('change', rechnen);
  $('#form').addEventListener('submit', senden);

  laden().catch((err) => { console.error(err); $('#stat').textContent = 'Die Kartenliste konnte nicht geladen werden.'; });
}
