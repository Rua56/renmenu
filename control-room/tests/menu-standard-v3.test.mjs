/* Standard v3 (feedback Riccardo 2026-12-30): menu standard più elaborati,
 * ogni tipologia riconoscibile a colpo d'occhio e nell'uso, non solo palette.
 * Regola ferrea: solo dati veri presenti (descrizione, scheda esistente, tag,
 * nomi veri in carta); senza dato, nessun elemento. Storia/foto del locale
 * NON sono campi Standard: restano il salto Premium. Renderer menu/index.html:
 * qui le regole CSS/JS e le fixture; misure pixel nella verifica Chromium. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const renderer = readFileSync(new URL('menu/index.html', root), 'utf8');
const fixture = (nome) => JSON.parse(readFileSync(new URL(`control-room/docs/anteprime-tipologie/${nome}-esempio.json`, root), 'utf8'));
const voci = (menu) => menu.sezioni.flatMap((s) => s.voci || []);
const SCHEDA_KEYS = new Set(['cantina', 'territorio', 'vitigno', 'annata', 'gradazione', 'temperatura', 'affinamento', 'colore', 'profumo', 'gusto', 'abbinamenti', 'nota', 'profilo']);

test('percorso per tipologia solo dai dati veri, assente senza condizioni', () => {
  assert.match(renderer, /Il ritmo del pasto/);
  assert.match(renderer, /Come si ordina: prima l'impasto/);
  assert.match(renderer, /Percorso di degustazione/);
  assert.match(renderer, /Dal banco alla tavola/);
  // Pizzeria: solo con sezione impasto vera; pesce: solo con sezione di mare.
  assert.match(renderer, /tipologia === 'pizzeria' && !menu\.sezioni\.some\(\(s\) => sezTipo\(s\) === 'impasto'\)/);
  assert.match(renderer, /tipologia === 'pesce' && !menu\.sezioni\.some\(\(s\) => \['mare', 'crudi'\]\.includes\(sezTipo\(s\)\)\)/);
  // Cicchetteria: percorso solo con almeno due coppie dichiarate con nomi veri.
  assert.match(renderer, /if \(passi\.length < 2\) return '';/);
  assert.match(renderer, /const tg = abbinaTarget\(v\);/);
  // Senza tipologia o in ricerca: nessun percorso.
  assert.match(renderer, /if \(!tipologia \|\| q \|\| !PERCORSO\[tipologia\]\) return '';/);
  // Passi cliccabili verso sezioni/voci vere.
  assert.match(renderer, /data-percorso="\$\{p\.sez\}"/);
  assert.match(renderer, /querySelectorAll\('\[data-percorso\]'\)/);
});

test('abbina generalizzato: solo nomi veri in carta, per trattoria/pizzeria/cicchetteria', () => {
  assert.match(renderer, /const abbinaTarget = \(v\) => \{/);
  assert.match(renderer, /testo\.includes\(nome\)/);
  assert.match(renderer, /if \(tipologia\) menu\.sezioni\.forEach/);
  // Pizzeria: bevanda solo se dichiarata e in carta, altrimenti niente firma.
  assert.match(renderer, /tipologia === 'pizzeria'[\s\S]*?const btn = abbinaBtn\(v\);\s*return btn \?/);
  // Fixture: la Diavola dichiara una bevanda che esiste davvero in carta.
  const piz = fixture('pizzeria');
  const diavola = voci(piz).find((v) => v.nome.it.startsWith('Diavola'));
  assert.ok(diavola.scheda.abbinamenti.it);
  assert.ok(voci(piz).some((v) => v.nome.it === diavola.scheda.abbinamenti.it));
  // Trattoria: il Rosso dichiara un piatto vero in carta.
  const tra = fixture('trattoria');
  const rosso = voci(tra).find((v) => v.nome.it.startsWith('Rosso'));
  assert.ok(voci(tra).some((v) => v.nome.it === rosso.scheda.abbinamenti.it));
});

test('badge solo da frasi dichiarate, mai dal nome, niente doppioni col tag', () => {
  assert.match(renderer, /specialit\[aà\] della casa/);
  assert.match(renderer, /fatt\[oaie\] in casa/);
  assert.match(renderer, /!\(v\.tag \|\| \[\]\)\.includes\('spicy'\)/);
  assert.match(renderer, /!\(v\.tag \|\| \[\]\)\.includes\('veg'\)/);
  assert.match(renderer, /function badgeHtml\(v\) \{\s*if \(!tipologia\) return '';/);
  // Le fonti sono descrizione e scheda.nota, non il nome della voce.
  assert.match(renderer, /const fonti = \[v\.descrizione \? t\(v\.descrizione\) : '', schedaTesto\(v, 'nota'\)\]/);
  const tra = fixture('trattoria');
  assert.match(voci(tra).find((v) => v.nome.it.startsWith('Tagliatelle')).scheda.nota.it, /Specialità della casa/);
  assert.match(voci(tra).find((v) => v.nome.it.startsWith('Frico')).descrizione.it, /Fatto in casa/);
});

test('pizzeria: impasti a ticket, ingredienti protagonisti, formati pastiglia', () => {
  assert.match(renderer, /sezione\[data-sez='impasto'\] \.voce \{[^}]*dashed/);
  assert.match(renderer, /ing-protagonista/);
  assert.match(renderer, /i < 2 \? `<strong class="ing-protagonista">/);
  assert.match(renderer, /\[data-tipologia='pizzeria'\] \.voce__prezzo--var \{ flex: 1 1 100%/);
});

test('cicchetteria: identità vino da scheda esistente, massimo tre dati, calice/bottiglia', () => {
  assert.match(renderer, /\['cantina', 'annata', 'territorio', 'vitigno', 'temperatura'\][\s\S]*?\.slice\(0, 3\)/);
  assert.match(renderer, /firma__identita/);
  assert.match(renderer, /voci__colhead/);
  const cic = fixture('cicchetteria');
  const friulano = voci(cic).find((v) => v.nome.it.startsWith('Friulano'));
  for (const k of ['cantina', 'annata', 'territorio']) assert.ok(friulano.scheda[k], k);
  // Almeno due coppie di abbinamenti dichiarati con nomi veri (percorso).
  const nomi = new Set(voci(cic).map((v) => v.nome.it));
  const coppie = voci(cic).filter((v) => v.scheda?.abbinamenti && nomi.has(v.scheda.abbinamenti.it));
  assert.ok(coppie.length >= 4, `coppie dichiarate: ${coppie.length}`);
});

test('pesce: cotture solo da descrizione vera, provenienza e prezzo variabile dichiarati', () => {
  assert.match(renderer, /const COTTURE = \[\['Al forno'/);
  assert.match(renderer, /const cottureDi = \(v\) => \{ const d = v\.descrizione/);
  // Niente "Crudo" dedotto: "ai crudi" in descrizione non è una cottura.
  assert.doesNotMatch(renderer, /\['Crudo',/);
  assert.match(renderer, /firma__provenienza/);
  assert.match(renderer, /schedaTesto\(v, 'territorio'\)/);
  const pes = fixture('pesce');
  const branzino = voci(pes).find((v) => v.nome.it.startsWith('Branzino'));
  assert.match(branzino.descrizione.it, /al forno/);
  assert.match(branzino.descrizione.it, /alla griglia/);
  assert.match(branzino.descrizione.it, /Prezzo al kg/);
  assert.ok(branzino.scheda.territorio.it);
});

test('nessun campo nuovo: scheda solo chiavi esistenti, storia/foto locale fuori dallo Standard', () => {
  for (const tipo of ['trattoria', 'pizzeria', 'cicchetteria', 'pesce']) {
    const menu = fixture(tipo);
    assert.ok(!('storia' in menu) && !('fotoLocale' in menu) && !('premium' in menu), tipo);
    for (const v of voci(menu)) {
      for (const k of Object.keys(v.scheda || {})) assert.ok(SCHEDA_KEYS.has(k), `${tipo}: scheda.${k} non prevista`);
    }
  }
  assert.match(renderer, /Storia\/foto del locale NON sono campi Standard/);
});

test('retrocompatibilità: senza tipologia niente percorso/badge/firma, bakaro intatto', () => {
  const bakaro = JSON.parse(readFileSync(new URL('menus/bakaro.json', root), 'utf8'));
  assert.ok(!('tipologia' in bakaro));
  assert.equal(voci(bakaro).length, 177);
  assert.match(renderer, /if \(tipologia\) document\.documentElement\.setAttribute\('data-tipologia', tipologia\);/);
  assert.match(renderer, /const idVoce = tipologia \? ` id="voce-\$\{i\}-\$\{vi\}"` : '';/);
  // Descrizioni compatte v2 mantenute: piena larghezza, niente clamp.
  assert.match(renderer, /\.voce--foto \{ grid-template-areas: 'foto riga' 'desc desc' 'firma firma' 'meta meta'/);
  assert.doesNotMatch(renderer, /\.voce__desc \{[^}]*line-clamp/);
});
