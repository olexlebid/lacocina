// Gemeinsame Logik für build.mjs (statisches HTML) und app.js (Browser).
export const SHOP = 'https://lacocina.de';
export const ORTE = ['Hannover', 'Hamburg', 'Bremen', 'Berlin'];
export const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

export const THEMEN = [
  ['querbeet', 'querbeet'],
  ['asiatisch', 'asiatisch'],
  ['mediterran', 'mediterran'],
  ['fleisch', 'mit Fleisch'],
  ['fisch', 'mit Fisch'],
  ['vegetarisch', 'vegetarisch'],
  ['profi', 'wie die Profis'],
  ['festlich', 'festlich'],
];

export const datum = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d, tag: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
};
export const kurzdatum = (iso) => { const t = datum(iso); return `${TAGE[t.tag].slice(0, 2)}, ${t.d}. ${MONATE[t.m - 1]}`; };
export const langdatum = (iso) => { const t = datum(iso); return `${TAGE[t.tag]}, ${t.d}. ${MONATE[t.m - 1]} ${t.y}`; };
const z = (n) => String(n).padStart(2, '0');

export function buchungslink([iso, uhr, slug, ort]) {
  const t = datum(iso);
  const wert = `${TAGE[t.tag]}, ${z(t.d)}.${z(t.m)}.${t.y} um ${uhr}h`;
  return `${SHOP}/produkt/${slug}/?attribute_ort=${ort}&attribute_termine=${encodeURIComponent(wert).replace(/%20/g, '+')}`;
}

export function passt(termin, kurs, { was, ort, wann }) {
  const [iso, , slug, stadt] = termin;
  if (ort !== 'egal' && stadt !== ort) return false;
  if (was.startsWith('kurs:')) { if (slug !== was.slice(5)) return false; }
  else if (was !== 'querbeet' && !kurs.themen.includes(was)) return false;
  if (wann === 'egal') return true;
  const tag = datum(iso).tag;
  if (wann === 'wochenende') return tag === 0 || tag === 6;
  if (wann === 'freitag') return tag === 5;
  if (wann === 'woche') return tag >= 1 && tag <= 5;
  return iso.startsWith(wann);
}

export function kalenderlink({ was, ort, wann }) {
  const q = new URLSearchParams({ ansicht: 'termine' });
  if (ort !== 'egal') q.set('ort', ort);
  if (was.startsWith('kurs:')) q.set('kurs', was.slice(5));
  if (wann === 'wochenende') q.set('wochenende', '1');
  if (/^\d{4}-/.test(wann)) q.set('monat', wann);
  return `${SHOP}/kochkurse/?${q}#termine`;
}

export function bonHTML(termin, kurs, i = 0) {
  const [iso, uhr, slug, ort, rest] = termin;
  const platz = rest === 1 ? 'Nur noch 1 Platz' : rest > 1 ? `Nur noch ${rest} Plätze` : 'Plätze frei';
  return `<li class="bon" style="--i:${i}"><article class="bon-papier">
<img src="assets/img/kurse/${slug}-480.webp" alt="${kurs.gericht}" width="480" height="480"${i > 5 ? ' loading="lazy"' : ''} decoding="async">
<div class="bon-text">
<p class="bon-zeit"><time datetime="${iso}T${uhr}">${kurzdatum(iso)}</time><span>${uhr} Uhr</span></p>
<h3>${kurs.name}</h3>
<p class="bon-ort">${ort}, ca. ${kurs.dauer} Stunden</p>
<p class="bon-preis"><strong>${kurs.preis} €</strong> <span>pro Person</span><span class="bon-platz${rest ? ' knapp' : ''}">${platz}</span></p>
</div>
<a class="abriss" href="${buchungslink(termin)}" aria-label="Platz sichern: ${kurs.name}, ${ort}, ${langdatum(iso)}, ${uhr} Uhr, ${kurs.preis} €">Platz sichern</a>
</article></li>`;
}

export function gutscheinhinweis(betrag, kurse) {
  const preise = kurse.map((k) => k.preis);
  const min = Math.min(...preise);
  const fuer = (n) => preise.filter((p) => p * n <= betrag).length;
  const eins = fuer(1), zwei = fuer(2), alle = preise.length;
  if (!eins) return `Ein Zuschuss zum Kochabend. Der günstigste Kurs kostet ${min} €.`;
  if (zwei === alle) return `Reicht für zwei Plätze in jedem unserer ${alle} Kurse.`;
  const einer = eins === alle ? `jedem unserer ${alle} Kurse` : `${eins} von ${alle} Kursen`;
  if (zwei) return `Reicht für einen Platz in ${einer} oder für zwei Plätze in ${zwei === 1 ? 'einem Kurs' : `${zwei} Kursen`}.`;
  return `Reicht für einen Platz in ${einer}.`;
}
