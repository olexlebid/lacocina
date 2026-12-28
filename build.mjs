// Baut index.html aus src/index.html und data/angebot.json. Aufruf: node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import * as B from './assets/js/bon.js';

const D = JSON.parse(readFileSync('data/angebot.json', 'utf8'));
const kurs = Object.fromEntries(D.kurse.map((k) => [k.slug, k]));
const start = { was: 'querbeet', ort: 'Hannover', wann: 'wochenende' };
const treffer = D.termine.filter((t) => B.passt(t, kurs[t[2]], start));
const naechster = (slug, ort) => D.termine.find((t) => t[2] === slug && (!ort || t[3] === ort));
const ZEICHEN = ['raute', 'bogen', 'kreis', 'viertel', 'doppelraute', 'schale', 'kreuz'];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

const gruppen = [['asien', 'Asien und Orient'], ['feuer', 'Feuer, Fleisch, Fisch'], ['europa', 'Europa und Amerika'], ['gruen', 'Grün'], ['handwerk', 'Handwerk'], ['anlass', 'Anlass und Saison']];
const karte = gruppen.map(([id, titel]) => `<section class="gang" aria-labelledby="gang-${id}"><h3 id="gang-${id}">${titel}</h3><ul>${D.kurse.filter((k) => k.gruppe === id).map((k) => `
<li><a class="gericht" href="${B.SHOP}/produkt/${k.slug}/" data-slug="${k.slug}" data-gericht="${esc(k.gericht)}"><img src="assets/img/kurse/${k.slug}-160.webp" alt="" width="160" height="160" loading="lazy" decoding="async"><span class="gericht-name">${k.name}</span><span class="gericht-punkte" aria-hidden="true"></span><span class="gericht-preis">${k.preis} €</span><span class="gericht-termin">ab ${B.kurzdatum(naechster(k.slug)[0])}</span></a></li>`).join('')}</ul></section>`).join('\n');

const monate = [...new Set(D.termine.map((t) => t[0].slice(0, 7)))];
const opt = (v, l, sel) => `<option value="${v}"${v === sel ? ' selected' : ''}>${l}</option>`;
const optWas = `<optgroup label="Nach Lust und Laune">${B.THEMEN.map(([v, l]) => opt(v, l, start.was)).join('')}</optgroup><optgroup label="Ein bestimmter Kurs">${D.kurse.map((k) => opt('kurs:' + k.slug, k.name)).join('')}</optgroup>`;
const optOrt = B.ORTE.map((o) => opt(o, 'in ' + o, start.ort)).join('') + opt('egal', 'egal wo');
const optWann = [['wochenende', 'am Wochenende'], ['freitag', 'am Freitag'], ['woche', 'unter der Woche']].map(([v, l]) => opt(v, l, start.wann)).join('') + monate.map((m) => opt(m, 'im ' + B.MONATE[+m.slice(5) - 1])).join('') + opt('egal', 'egal wann');

const ld = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': 'https://lacocina.de/#organisation', name: 'La Cocina Kochschule', legalName: 'La Cocina GmbH', url: 'https://lacocina.de/' },
    ...treffer.slice(0, 8).map((t) => ({ '@type': 'Event', name: `Kochkurs ${kurs[t[2]].name}`, startDate: `${t[0]}T${t[1]}`, eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', location: { '@type': 'Place', name: `La Cocina ${t[3]}`, address: 'Königstraße 51, 30175 Hannover' }, organizer: { '@id': 'https://lacocina.de/#organisation' }, offers: { '@type': 'Offer', price: kurs[t[2]].preis, priceCurrency: 'EUR', url: B.buchungslink(t) } })),
  ],
};

const werte = {
  ZEICHEN: [...ZEICHEN, ...ZEICHEN].map((z, i) => `<svg style="--i:${i}"><use href="#z-${z}"/></svg>`).join(''),
  LOGO: readFileSync('src/logo.svg', 'utf8').trim(),
  OPT_WAS: optWas, OPT_ORT: optOrt, OPT_WANN: optWann,
  BONS: treffer.slice(0, 8).map((t, i) => B.bonHTML(t, kurs[t[2]], i)).join('\n'),
  TREFFER: treffer.length, KALENDER: B.kalenderlink(start).replace(/&/g, '&amp;'),
  KARTE: karte, ANZAHL_KURSE: D.kurse.length, ANZAHL_TERMINE: D.termine.length,
  MIN: Math.min(...D.kurse.map((k) => k.preis)), MAX: Math.max(...D.kurse.map((k) => k.preis)),
  HINWEIS: B.gutscheinhinweis(150, D.kurse),
  STAND: '28. Dezember 2026',
  DATEN: JSON.stringify(D), LD: JSON.stringify(ld),
};
for (const o of B.ORTE) werte['N_' + o.toUpperCase()] = D.termine.filter((t) => t[3] === o).length;
for (const k of D.kurse) werte['AB_' + k.slug] = B.kurzdatum(naechster(k.slug)[0]);

let html = readFileSync('src/index.html', 'utf8');
html = html.replace(/\{\{([\w-]+)\}\}/g, (_, k) => { if (!(k in werte)) throw new Error('Unbekannter Platzhalter ' + k); return werte[k]; });
writeFileSync('index.html', html);
console.log(`index.html: ${(html.length / 1024).toFixed(0)} KB, ${treffer.length} Treffer im Startfilter, Städte ${B.ORTE.map((o) => werte['N_' + o.toUpperCase()]).join('/')}`);
for (const b of [50, 150, 200, 250, 340]) console.log(b, B.gutscheinhinweis(b, D.kurse));
