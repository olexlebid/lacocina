import { bonHTML, passt, kalenderlink, kurzdatum, gutscheinhinweis } from './bon.js';

const $ = (s, w = document) => w.querySelector(s);
const $$ = (s, w = document) => [...w.querySelectorAll(s)];
const daten = JSON.parse($('#angebot').textContent);
const kurs = Object.fromEntries(daten.kurse.map((k) => [k.slug, k]));
const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
const termine = daten.termine.filter((t) => t[0] >= heute);
const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
const FELDER = ['was', 'ort', 'wann'];
const START = { was: 'querbeet', ort: 'Hannover', wann: 'wochenende' };
const SICHTBAR = 8;

/* Bestellung: Satz, Bons, Adresse der Seite */
const wahl = Object.fromEntries(FELDER.map((f) => [f, $('#' + f)]));
const liste = $('#bons');
const [zurueck, weiter] = $$('.blaettern button');
const stand = () => Object.fromEntries(FELDER.map((f) => [f, wahl[f].value]));

function schreibeSatz() {
  for (const f of FELDER) {
    const o = wahl[f].selectedOptions[0];
    $(`[data-fuer="${f}"]`).textContent = o.value.startsWith('kurs:') ? kurs[o.value.slice(5)].satz : o.text;
    const komma = $(`[data-komma="${f}"]`);
    if (komma) komma.hidden = o.value !== 'egal';
  }
}

function alleHTML(filter, n) {
  return `<li class="bon bon-alle" style="--i:${Math.min(n, SICHTBAR)}"><a class="bon-papier" id="alle-termine" href="${kalenderlink(filter).replace(/&/g, '&amp;')}"><span class="bon-alle-zahl">${n > SICHTBAR ? `Alle ${n} Termine` : 'Mehr Termine'}</span><span>im Kalender ansehen</span><svg class="ico" aria-hidden="true"><use href="#i-rechts"/></svg></a></li>`;
}

// Nichts gefunden: die Bedingung lockern, die am schnellsten zu einem Termin führt.
function leerHTML(filter) {
  const wege = [['wann', 'egal', 'Egal wann'], ['ort', 'egal', 'In einer anderen Stadt'], ['was', 'querbeet', 'Mit einem anderen Kurs']]
    .map(([f, w, text]) => ({ neu: { ...filter, [f]: w }, text }))
    .map((x) => ({ ...x, t: termine.find((t) => passt(t, kurs[t[2]], x.neu)) }))
    .filter((x) => x.t).slice(0, 2);
  return `<li class="bon bon-leer" style="--i:0"><div class="bon-papier"><div class="bon-text"><h3>Dafür gibt es gerade keinen Termin.</h3>${wege.map((x) => `<button type="button" class="knopf" data-filter='${JSON.stringify(x.neu)}'>${x.text}: ab ${kurzdatum(x.t[0])}</button>`).join('')}</div></div></li>`;
}

let lauf = 0;
function zeige({ sofort = false } = {}) {
  const filter = stand();
  const treffer = termine.filter((t) => passt(t, kurs[t[2]], filter));
  schreibeSatz();
  $('#trefferzahl').textContent = treffer.length === 0 ? 'Kein Termin passt' : treffer.length === 1 ? '1 Termin passt' : `${treffer.length} Termine passen`;
  const nr = ++lauf;
  const neu = () => {
    if (nr !== lauf) return;
    liste.classList.remove('weg');
    liste.innerHTML = treffer.length
      ? treffer.slice(0, SICHTBAR).map((t, i) => bonHTML(t, kurs[t[2]], i)).join('') + alleHTML(filter, treffer.length)
      : leerHTML(filter);
    liste.scrollLeft = 0;
    pfeile();
  };
  if (sofort || ruhig.matches) neu();
  else { liste.classList.add('weg'); setTimeout(() => { liste.classList.add('frisch'); neu(); }, 170); }
}

function merke() {
  const q = new URLSearchParams(stand());
  const gleich = FELDER.every((f) => wahl[f].value === START[f]);
  history.replaceState(null, '', gleich ? location.pathname : `?${q}`);
}

function setze(filter) {
  for (const f of FELDER) {
    if ([...wahl[f].options].some((o) => o.value === filter[f])) wahl[f].value = filter[f];
  }
}

for (const f of FELDER) wahl[f].addEventListener('change', () => { zeige(); merke(); });
$('.satz-form').addEventListener('submit', (e) => e.preventDefault());

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-filter]');
  if (!el) return;
  e.preventDefault();
  setze(JSON.parse(el.dataset.filter));
  zeige(); merke();
  $('#bestellung').scrollIntoView({ behavior: ruhig.matches ? 'auto' : 'smooth' });
  wahl.was.focus({ preventScroll: true });
});

function pfeile() {
  zurueck.disabled = liste.scrollLeft < 8;
  weiter.disabled = liste.scrollLeft + liste.clientWidth > liste.scrollWidth - 8;
}
for (const b of [zurueck, weiter]) {
  b.addEventListener('click', () => liste.scrollBy({ left: Number(b.dataset.richtung) * liste.clientWidth * 0.8, behavior: ruhig.matches ? 'auto' : 'smooth' }));
}
liste.addEventListener('scroll', pfeile, { passive: true });
addEventListener('resize', pfeile);

const start = Object.fromEntries(new URLSearchParams(location.search));
if (FELDER.some((f) => start[f])) { setze({ ...START, ...start }); zeige({ sofort: true }); }
else if (termine.length !== daten.termine.length) zeige({ sofort: true });
else { schreibeSatz(); pfeile(); }

/* Kopf: Knopf erscheint, sobald der Satz aus dem Bild ist */
new IntersectionObserver(([e]) => $('.kopf').classList.toggle('unten', !e.isIntersecting), { rootMargin: '-70px 0px 0px' }).observe($('.satz-form'));

const menue = $('.menue');
$('.menue-auf').addEventListener('click', () => menue.showModal());
menue.addEventListener('click', (e) => { if (e.target.closest('a,.menue-zu')) menue.close(); });
matchMedia('(min-width:1101px)').addEventListener('change', (e) => { if (e.matches && menue.open) menue.close(); });

/* Kurskarte: das Foto folgt der Zeile */
const bild = $('#kursbild');
const rahmen = $('.kurse-bild');
let bildlauf = 0;
function zeigeGericht(a) {
  const src = `assets/img/kurse/${a.dataset.slug}-800.webp`;
  if (bild.getAttribute('src') === src) return;
  const nr = ++bildlauf;
  const vorab = new Image();
  vorab.src = src;
  rahmen.classList.add('wechselt');
  Promise.all([vorab.decode().catch(() => {}), new Promise((r) => setTimeout(r, ruhig.matches ? 0 : 120))]).then(() => {
    if (nr !== bildlauf) return;
    bild.src = src;
    $('#kursbild-text').textContent = a.dataset.gericht;
    rahmen.classList.remove('wechselt');
  });
}
for (const a of $$('.gericht')) {
  a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') zeigeGericht(a); });
  a.addEventListener('focus', () => zeigeGericht(a));
}
const mehr = $('.karte-mehr');
mehr.addEventListener('click', () => {
  const auf = $('#karte').classList.toggle('alles');
  mehr.setAttribute('aria-expanded', auf);
  mehr.textContent = auf ? 'Weniger Kurse zeigen' : `Alle ${daten.kurse.length} Kurse zeigen`;
  if (!auf) $('#kurse').scrollIntoView();
});

/* Vorhang: jede Eingabe überspringt ihn */
const vorhang = $('.vorhang');
if (document.documentElement.classList.contains('intro')) {
  const ende = new AbortController();
  const auf = () => { ende.abort(); vorhang.remove(); };
  for (const art of ['pointerdown', 'keydown', 'wheel']) {
    addEventListener(art, () => { auf(); document.documentElement.classList.remove('intro'); }, { passive: true, signal: ende.signal });
  }
  vorhang.addEventListener('animationend', (e) => { if (e.target === vorhang) auf(); }, { signal: ende.signal });
}

/* Filme: laden und laufen nur im Bild, ohne Ton. Wer weniger Bewegung oder Daten will, startet selbst. */
const sparsam = ruhig.matches || navigator.connection?.saveData;
for (const rahmen of $$('[data-film]')) {
  const knopf = document.createElement('button');
  let film;
  let gewollt = !sparsam;
  let imBild = false;
  const lauf = () => {
    knopf.setAttribute('aria-label', gewollt ? 'Film anhalten' : 'Film abspielen');
    knopf.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#i-${gewollt ? 'pause' : 'start'}"/></svg>`;
    if (!gewollt || !imBild) { film?.pause(); return; }
    if (!film) {
      film = document.createElement('video');
      film.muted = film.loop = film.playsInline = true;
      film.tabIndex = -1;
      film.setAttribute('aria-hidden', 'true');
      film.innerHTML = ['webm', 'mp4'].map((t) => `<source src="assets/video/${rahmen.dataset.film}.${t}" type="video/${t}">`).join('');
      knopf.before(film);
    }
    film.play().catch((e) => { if (e.name === 'NotAllowedError') { gewollt = false; lauf(); } });
  };
  knopf.type = 'button';
  knopf.className = 'film-knopf';
  knopf.addEventListener('click', () => { gewollt = !gewollt; lauf(); });
  rahmen.append(knopf);
  lauf();
  new IntersectionObserver(([e]) => { imBild = e.isIntersecting; lauf(); }, { threshold: 0.2 }).observe(rahmen);
}

/* Gutschein */
const gForm = $('.gutschein-form');
const wunsch = $('#wunsch');
function gutschein(ausWunsch) {
  const art = gForm.elements.attribute_wert.value;
  const frei = art === 'Wunschbetrag';
  $('.wunsch').hidden = !frei;
  wunsch.disabled = !frei;
  wunsch.required = frei;
  const betrag = frei ? Number(wunsch.value) : Number(art);
  const gueltig = !frei || (wunsch.value !== '' && wunsch.checkValidity());
  $('#reicht').textContent = gueltig ? gutscheinhinweis(betrag, daten.kurse) : 'Bitte gib einen ganzen Betrag zwischen 50 und 500 € ein.';
  if (!gueltig) return;
  const karte = $('.wertkarte');
  $('#wertkarte').textContent = `${betrag} €`;
  if (ausWunsch) return;
  karte.classList.add('neu');
  requestAnimationFrame(() => requestAnimationFrame(() => karte.classList.remove('neu')));
}
wunsch.disabled = true;
gForm.addEventListener('change', (e) => { if (e.target.type === 'radio') gutschein(false); });
wunsch.addEventListener('input', () => gutschein(true));

/* Küchen: in der Reihe öffnet der Mauszeiger, gestapelt und per Touch der Klick */
const kuechen = $$('.kueche');
const reihe = matchMedia('(min-width:1101px) and (hover:hover) and (pointer:fine)');
function oeffne(k) {
  for (const x of kuechen) {
    const auf = x === k;
    x.classList.toggle('offen', auf);
    $('button', x).setAttribute('aria-expanded', auf);
  }
}
let kuechenUhr;
for (const k of kuechen) {
  $('button', k).addEventListener('click', () => { clearTimeout(kuechenUhr); oeffne(k); });
  // Kurze Pause, damit ein Zeiger auf dem Weg nach unten nicht jede Küche aufreißt.
  k.addEventListener('pointerenter', (e) => {
    clearTimeout(kuechenUhr);
    if (e.pointerType === 'mouse' && reihe.matches) kuechenUhr = setTimeout(oeffne, 70, k);
  });
  k.addEventListener('pointerleave', () => clearTimeout(kuechenUhr));
}
