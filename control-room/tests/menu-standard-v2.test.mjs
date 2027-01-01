/* Standard v2 (feedback Riccardo 2026-12-29): descrizioni compatte
 * orizzontali, correzioni pizzeria/cicchetteria delle anteprime v1 nel
 * codice vero, elemento firma per tipologia solo da dati presenti.
 * Il renderer è menu/index.html (script inline): qui si verificano le
 * regole CSS/JS che producono il layout e le fixture di anteprima;
 * le misure pixel a 390px stanno nella verifica Chromium della PR. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { detectTipologia, TIPOLOGIA_KEYS } from '../cloudflare/functions/_lib/tipologia.js';

const root = new URL('../../', import.meta.url);
const renderer = readFileSync(new URL('menu/index.html', root), 'utf8');
const fixture = (nome) => JSON.parse(readFileSync(new URL(`control-room/docs/anteprime-tipologie/${nome}-esempio.json`, root), 'utf8'));
const voci = (menu) => menu.sezioni.flatMap((s) => s.voci || []);
// v4 (Riccardo 2026-12-30, «le descrizioni sono troppo lunghe»): la fixture
// non deve piu provare il layout con descrizioni lunghe, ma con descrizioni
// corte Standard circa 70-110 caratteri. Asserzione aggiornata per questo.
const descCorta = (menu) => voci(menu).some((v) => { const d = (v.descrizione?.it || '').length; return d >= 70 && d <= 110; });

test('descrizioni a piena larghezza sotto foto/nome/prezzo, niente colonna verticale', () => {
  assert.match(renderer, /\.voce--foto \{ grid-template-areas: 'foto riga' 'desc desc' 'firma firma' 'meta meta'/);
  assert.match(renderer, /\[data-tipologia\] \.voce__desc \{ padding-right: 0; line-height: 1\.45; \}/);
  // La descrizione è sorella della riga nome/prezzo, non dentro la colonna foto.
  assert.match(renderer, /<div class="voce__corpo">\$\{riga\}<\/div>\$\{corpo\}/);
  assert.match(renderer, /const corpo = `\$\{descHtml\(v\)\}\$\{firmaHtml\(v\)\}/);
  // Nessun clamp sulla descrizione: il contenuto non si perde.
  assert.doesNotMatch(renderer, /\.voce__desc \{[^}]*line-clamp/);
});

test('pizzeria: pastiglie Classica/Maxi a capo su riga propria (fix v1 nel codice)', () => {
  assert.match(renderer, /\[data-tipologia='pizzeria'\] \.voce__riga \{ flex-wrap: wrap; \}/);
  assert.match(renderer, /\[data-tipologia='pizzeria'\] \.voce__prezzo--var \{ flex: 1 1 100%; justify-content: flex-end;/);
});

test('cicchetteria: prezzo Bottiglia allineato in scheda con foto a 390px (fix v1 nel codice)', () => {
  assert.match(renderer, /@media \(max-width: 420px\) \{\s*\[data-tipologia='cicchetteria-enoteca'\] \.voce--foto \{ grid-template-columns: 44px minmax\(0, 1fr\); \}/);
  assert.match(renderer, /\.voce--foto \.voce__prezzo--colonne \.voce__var \{ min-width: 58px; \}/);
});

test('elemento firma solo da dati presenti, degradazione pulita senza dati', () => {
  // Trattoria: territorio/abbinamento solo da scheda.
  assert.match(renderer, /tipologia === 'trattoria'[\s\S]*?schedaTesto\(v, 'territorio'\)[\s\S]*?if \(!territorio && !abbinamento\) return '';/);
  // Cicchetteria: abbina solo con abbinamenti in scheda e nomi veri in carta.
  // v3: la firma cicchetteria mostra anche l'identità da scheda, quindi
  // sparisce solo senza abbinamento E senza identità (non indebolito).
  assert.match(renderer, /tipologia === 'cicchetteria-enoteca'[\s\S]*?schedaTesto\(v, 'abbinamenti'\)[\s\S]*?if \(!abbinamento && !identita\.length\) return '';/);
  // v3: helper abbinaTarget condiviso, stesso attributo data-abbina.
  assert.match(renderer, /data-abbina="\$\{tg\.id\}"/);
  // Pesce: badge solo con frase prezzo variabile dichiarata nei dati.
  assert.ok(renderer.includes("prezzo (?:variabile|al kg"));
  // v3: cotture/provenienza dichiarate possono comparire senza prezzo
  // variabile; senza nessuno dei tre dati la firma sparisce.
  assert.match(renderer, /if \(!m && !cotture\.length && !territorio\) return '';/);
  // Pizzeria: ingredienti a pastiglia solo se elenco «·» breve, altrimenti descrizione normale.
  assert.match(renderer, /tipologia === 'pizzeria'[\s\S]*?parti\.length >= 3/);
  assert.match(renderer, /return `<p class="voce__desc">\$\{esc\(desc\)\}<\/p>`;/);
  // Senza tipologia nessuna firma.
  assert.match(renderer, /function firmaHtml\(v\) \{[\s\S]*?\n    return '';\n  \}/);
});

test('tipo pesce esiste già nei sei tipi #300 e si riconosce in modo prudente', () => {
  assert.ok(TIPOLOGIA_KEYS.includes('pesce'));
  assert.match(renderer, /const TIPOLOGIE = \['cicchetteria-enoteca', 'trattoria', 'pizzeria', 'pesce', 'bar-pub', 'ristorante'\]/);
  const daNome = detectTipologia({ venue: 'Ristorante di Pesce Esempio' });
  assert.equal(daNome.tipologia, 'pesce');
  assert.ok(daNome.provenienza.length >= 1);
  const daTesto = detectTipologia({ venue: 'Da Mario', sourceText: 'Siamo un locale di pesce, pescato del giorno.' });
  assert.equal(daTesto.tipologia, 'pesce');
  // Ambiguo/debole: fail-closed, decide Riccardo.
  const debole = detectTipologia({ venue: 'Da Mario', sourceText: 'Vicino al mare.' });
  assert.equal(debole.tipologia, null);
  assert.equal(debole.daConfermare, true);
});

test('fixture anteprime: quattro tipi, descrizioni corte Standard, dati firma dichiarati', () => {
  const trattoria = fixture('trattoria');
  const pizzeria = fixture('pizzeria');
  const cicchetteria = fixture('cicchetteria');
  const pesce = fixture('pesce');
  assert.equal(trattoria.tipologia, 'trattoria');
  assert.equal(pizzeria.tipologia, 'pizzeria');
  assert.equal(cicchetteria.tipologia, 'cicchetteria-enoteca');
  assert.equal(pesce.tipologia, 'pesce');
  for (const menu of [trattoria, pizzeria, cicchetteria, pesce]) assert.ok(descCorta(menu), `${menu.id}: serve una descrizione corta Standard realistica`);
  // Firma trattoria e cicchetteria dai dati scheda; nomi abbinati veri in carta.
  assert.ok(voci(trattoria).some((v) => v.scheda?.territorio?.it && v.scheda?.abbinamenti?.it));
  const nomiCic = voci(cicchetteria).map((v) => v.nome.it);
  const abbinati = voci(cicchetteria).filter((v) => v.scheda?.abbinamenti?.it);
  assert.ok(abbinati.length >= 2);
  for (const v of abbinati) assert.ok(nomiCic.includes(v.scheda.abbinamenti.it), `abbinamento senza voce vera: ${v.scheda.abbinamenti.it}`);
  // Pizzeria: elenco ingredienti «·» e sezione impasto dichiarata.
  assert.ok(voci(pizzeria).some((v) => (v.descrizione?.it || '').split('·').length >= 4));
  assert.ok(pizzeria.sezioni.some((s) => /impasto/i.test(s.nome.it)));
  // Pesce: pescato in avviso e prezzo al kg dichiarato nella descrizione.
  assert.match(pesce.avviso.it, /Pescato del giorno/);
  assert.ok(voci(pesce).some((v) => /prezzo al kg/i.test(v.descrizione?.it || ''))); // v4: frase accorciata, fatto conservato
});

test('retrocompatibilità: bakaro senza tipologia, 177 voci, testo invariato', () => {
  const bakaro = JSON.parse(readFileSync(new URL('menus/bakaro.json', root), 'utf8'));
  assert.equal(bakaro.tipologia, undefined);
  assert.equal(voci(bakaro).length, 177);
  assert.equal(voci(bakaro).filter((v) => v.descrizione).length, 172);
  assert.equal(voci(bakaro).filter((v) => v.foto).length, 0);
  // La firma richiede tipologia: senza, firmaHtml non produce nulla (test sopra)
  // e la descrizione resta il paragrafo di sempre.
});
