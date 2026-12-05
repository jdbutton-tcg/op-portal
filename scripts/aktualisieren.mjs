// Aktualisiert das Kartenportal (läuft automatisch per GitHub Action, geht aber auch lokal mit: node scripts/aktualisieren.mjs)
// 1. Holt den Bestand aus der veröffentlichten Google-Tabelle (falls in einstellungen.json eingetragen) → data/bestand.csv
// 2. Holt den öffentlichen Cardmarket-Preisguide für One Piece (Spiel-ID 18) → data/preise.json (nur Karten aus dem Bestand)
// 3. Schreibt den kompletten Cardmarket-Katalog als Hilfe zum Erfassen → data/katalog.csv
import fs from 'node:fs/promises';

const CM = 'https://downloads.s3.cardmarket.com/productCatalog';
const URL_PRODUKTE = process.env.CM_PRODUKTE || `${CM}/productList/products_singles_18.json`;
const URL_PREISE = process.env.CM_PREISE || `${CM}/priceGuide/price_guide_18.json`;

const cfg = JSON.parse(await fs.readFile('einstellungen.json', 'utf8'));
let fehler = 0;

async function holen(quelle, art) {
  if (!/^https?:/.test(quelle)) { const t = await fs.readFile(quelle, 'utf8'); return art === 'json' ? JSON.parse(t) : t; }
  const r = await fetch(quelle, { headers: { 'User-Agent': 'op-tcg-kartenportal (privat, 1x taeglich)' }, redirect: 'follow' });
  if (!r.ok) throw new Error(`${quelle} → HTTP ${r.status}`);
  return art === 'json' ? r.json() : r.text();
}
const ersteListe = (o) => Array.isArray(o) ? o : (Object.values(o || {}).find(Array.isArray) || []);

// ---------- 1. Bestand ----------
if (cfg.bestandCsvUrl) {
  try {
    const csv = await holen(cfg.bestandCsvUrl, 'text');
    const kopf = csv.replace(/^﻿/, '').split(/\r?\n/)[0].toLowerCase();
    if (!/code|nummer/.test(kopf) || /<html/i.test(csv.slice(0, 500))) throw new Error('Antwort sieht nicht nach der Bestands-Tabelle aus (Spalte "Code" fehlt).');
    await fs.writeFile('data/bestand.csv', csv);
    console.log('✓ Bestand aus Google-Tabelle übernommen');
  } catch (e) { fehler++; console.error('✗ Bestand:', e.message, '– alte data/bestand.csv bleibt erhalten'); }
} else console.log('• Keine bestandCsvUrl eingetragen – data/bestand.csv wird nicht überschrieben');

// Codes aus dem Bestand (für eine kleine preise.json)
function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const d = first.split(';').length > first.split(',').length ? ';' : ',';
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === d) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ''));
}
function codesAusBestand(csv) {
  const rows = parseCSV(csv);
  const i = rows[0].map((h) => h.trim().toLowerCase()).findIndex((h) => ['code', 'nummer', 'kartennummer', 'nr'].includes(h));
  return new Set(rows.slice(1).map((r) => (r[i] || '').trim().toUpperCase()).filter(Boolean));
}

// ---------- 2. + 3. Cardmarket ----------
try {
  const [prodJson, preisJson] = await Promise.all([holen(URL_PRODUKTE, 'json'), holen(URL_PREISE, 'json')]);
  const produkte = ersteListe(prodJson), guides = ersteListe(preisJson);
  if (!produkte.length || !guides.length) throw new Error('Cardmarket-Dateien leer oder unbekanntes Format');
  const preisVon = new Map(guides.map((g) => [g.idProduct, g]));
  const wert = (g, k) => { for (const f of [k, `${k}-foil`, `${k}-holo`]) if (typeof g?.[f] === 'number' && g[f] > 0) return Math.round(g[f] * 100) / 100; return null; };

  const nachCode = new Map();
  for (const p of produkte) {
    const name = String(p.name || '');
    const m = name.match(/\(((?:[A-Z]{1,5}\d{0,3}|P)-\d{2,4}[A-Z]?)\)/);
    if (!m) continue;
    const code = m[1];
    const v = name.match(/\(V\.?\s*(\d+)\)/i);
    const g = preisVon.get(p.idProduct);
    const trend = wert(g, 'trend') ?? wert(g, 'avg');
    const eintrag = [v ? +v[1] : 1, p.idProduct, trend, wert(g, 'low'), wert(g, 'avg30'), name];
    if (!nachCode.has(code)) nachCode.set(code, []);
    nachCode.get(code).push(eintrag);
  }
  // Einträge ohne (V.n) aber mit Geschwistern: nach Produkt-ID durchnummerieren
  for (const liste of nachCode.values()) {
    liste.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const ohneV = liste.filter((e) => !/\(V\.?\s*\d+\)/i.test(e[5]));
    if (liste.length > 1 && ohneV.length === liste.length) liste.forEach((e, i) => { e[0] = i + 1; });
  }

  const codes = codesAusBestand(await fs.readFile('data/bestand.csv', 'utf8'));
  const karten = {};
  for (const c of [...codes].sort()) if (nachCode.has(c)) karten[c] = nachCode.get(c);
  const stand = preisJson.createdAt || new Date().toISOString();
  await fs.writeFile('data/preise.json', JSON.stringify({ stand, quelle: 'Cardmarket Price Guide (One Piece)', karten }));
  console.log(`✓ Preise für ${Object.keys(karten).length} von ${codes.size} Codes aus dem Bestand (Stand ${stand})`);

  // Katalog: gleiche Spalten wie der Bestand → Zeilen können direkt kopiert werden
  const q = (s) => { s = String(s ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const de = (n) => n == null ? '' : n.toFixed(2).replace('.', ',');
  const kopf = ['Code', 'Name', 'Version', 'Seltenheit', 'Zustand', 'Anzahl', 'Typ', 'Richtpreis', 'Karten je Einheit', 'Cardmarket-ID', 'Cardmarket-Link', 'Bild', 'Notiz', 'CM-Trend', 'CM-Ab', 'Versionen gesamt'];
  const zeilen = [kopf.join(';')];
  const sortiert = [...nachCode.keys()].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  for (const c of sortiert) {
    const liste = nachCode.get(c);
    for (const e of liste) {
      const name = e[5].replace(/\s*\([^)]*\)\s*/g, ' ').trim();
      zeilen.push([c, name, e[0], '', 'NM', '', 'Karte', '', '', e[1], '', '', '', de(e[2]), de(e[3]), liste.length].map(q).join(';'));
    }
  }
  await fs.writeFile('data/katalog.csv', '﻿' + zeilen.join('\n') + '\n');
  console.log(`✓ Katalog mit ${zeilen.length - 1} Karten geschrieben (data/katalog.csv)`);
} catch (e) { fehler++; console.error('✗ Cardmarket:', e.message, '– alte Preise bleiben erhalten'); }

process.exitCode = fehler === 2 ? 1 : 0;
