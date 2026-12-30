/* Standard v4 (feedback Riccardo 2026-12-30: «Secondo me le descrizioni
 * sono troppo lunghe però»). Regola editoriale Standard: descrizione di voce
 * circa 70-110 caratteri, massimo circa due righe sul telefono, ingrediente
 * principale + dettaglio vero + chiusura, niente riempitivo IA, allergeni e
 * prezzi mai inventati in descrizione. Descrizione sorgente lunga: Jarvis
 * propone una versione corta ancorata ai fatti e segnala il taglio, il testo
 * sorgente resta invariato finché la versione corta non è approvata; le
 * descrizioni lunghe restano materiale Premium. Nessun troncamento nel
 * renderer: nelle fixture stanno dati corti veri (di esempio dichiarati). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { longStandardDescriptions, planWarnings, STANDARD_DESCRIPTION_CHARS } from '../cloudflare/functions/_lib/service-rules.js';
import { longStandardDescriptions as demoLong, planWarnings as demoPlanWarnings } from '../site/service-rules.js';

const root = new URL('../../', import.meta.url);
const renderer = readFileSync(new URL('menu/index.html', root), 'utf8');
const fixture = (nome) => JSON.parse(readFileSync(new URL(`control-room/docs/anteprime-tipologie/${nome}-esempio.json`, root), 'utf8'));
const voci = (menu) => menu.sezioni.flatMap((s) => s.voci || []);
const TIPI = ['trattoria', 'pizzeria', 'cicchetteria', 'pesce'];

test('fixture v4: ogni descrizione presente sta in circa 70-110 caratteri', () => {
  assert.deepEqual(STANDARD_DESCRIPTION_CHARS, { targetMin: 70, targetMax: 110 });
  for (const tipo of TIPI) {
    const menu = fixture(tipo);
    for (const sezione of menu.sezioni) {
      const sec = sezione.descrizione?.it || '';
      if (sec) assert.ok(sec.length >= 70 && sec.length <= 110, `${tipo}/${sezione.nome.it}: sezione ${sec.length} caratteri`);
    }
    for (const voce of voci(menu)) {
      const desc = voce.descrizione?.it || '';
      if (!desc) continue; // senza dato, nessun elemento: resta vuota
      assert.ok(desc.length >= 70 && desc.length <= 110, `${tipo}/${voce.nome.it}: ${desc.length} caratteri «${desc}»`);
      assert.doesNotMatch(desc, /Descrizione lunga|senza foto|deve restare|nel locale vero qui/i, `${tipo}/${voce.nome.it}: niente meta-testo`);
    }
    // La fixture Standard non fa scattare l'avviso editoriale.
    assert.deepEqual(longStandardDescriptions(menu, 'standard'), [], tipo);
  }
});

test('fatti essenziali conservati nel taglio, identità v3 intatta', () => {
  const diavola = voci(fixture('pizzeria')).find((v) => v.nome.it.startsWith('Diavola'));
  assert.match(diavola.descrizione.it, /salame piccante/i);
  assert.match(diavola.descrizione.it, /senza miele basta chiederlo/);
  const branzino = voci(fixture('pesce')).find((v) => v.nome.it.startsWith('Branzino'));
  assert.match(branzino.descrizione.it, /al forno/);
  assert.match(branzino.descrizione.it, /alla griglia/);
  assert.match(branzino.descrizione.it, /Prezzo al kg/);
  const orata = voci(fixture('pesce')).find((v) => v.nome.it.startsWith('Orata'));
  assert.match(orata.descrizione.it, /prezzo variabile/);
  const frico = voci(fixture('trattoria')).find((v) => v.nome.it.startsWith('Frico'));
  assert.match(frico.descrizione.it, /Fatto in casa/);
  // Percorsi/firme v3 restano nel renderer, invariati.
  for (const firma of [/Il ritmo del pasto/, /Come si ordina: prima l'impasto/, /Percorso di degustazione/, /Dal banco alla tavola/])
    assert.match(renderer, firma);
  // Nessun clamp che perde testo: la brevità sta nei dati, non nel renderer.
  assert.doesNotMatch(renderer, /\.voce__desc \{[^}]*line-clamp/);
});

test('guard editoriale: segnala il lungo in Standard/Annuale, mai Premium, senza mutare', () => {
  const lunga = 'x'.repeat(260);
  const menu = { lingue: ['it', 'en'], sezioni: [{ nome: { it: 'Primi' }, voci: [
    { nome: { it: 'Tagliatelle' }, descrizione: { it: lunga } },
    { nome: { it: 'Zuppa' }, descrizione: { it: 'Zuppa del giorno con verdure di stagione e olio buono, servita calda in ciotola.' } },
    { nome: { it: 'Dolce' } },
  ] }] };
  const prima = JSON.stringify(menu);
  assert.deepEqual(longStandardDescriptions(menu, 'standard'),
    [{ path: 'sezioni.0.voci.0.descrizione', name: 'Tagliatelle', chars: 260, max: 110 }]);
  assert.equal(longStandardDescriptions(menu, 'annuale').length, 1);
  assert.deepEqual(longStandardDescriptions(menu, 'premium'), []);
  assert.deepEqual(longStandardDescriptions(menu, undefined), []);
  assert.deepEqual(longStandardDescriptions(menu, 'da_definire'), []);
  assert.equal(JSON.stringify(menu), prima, 'il guard non muta il menù: niente troncamento silenzioso');

  const avvisi = planWarnings(menu, 'standard');
  assert.equal(avvisi.length, 1);
  assert.match(avvisi[0], /«Tagliatelle» \(260 caratteri\)/);
  assert.match(avvisi[0], /70-110 caratteri/);
  assert.match(avvisi[0], /solo i fatti già nella descrizione sorgente/);
  assert.match(avvisi[0], /segnala il taglio/);
  assert.match(avvisi[0], /niente allergeni o prezzi inventati/);
  assert.match(avvisi[0], /materiale Premium/);
  assert.deepEqual(planWarnings(menu, 'premium'), []);
  // Parità demo/API, come per le altre regole di servizio.
  assert.deepEqual(demoLong(menu, 'standard'), longStandardDescriptions(menu, 'standard'));
  assert.deepEqual(demoPlanWarnings(menu, 'standard'), avvisi);
});

test('dati veri intatti: bakaro senza piano/Premium non viene segnalato né toccato', () => {
  const bakaro = JSON.parse(readFileSync(new URL('menus/bakaro.json', root), 'utf8'));
  assert.equal(voci(bakaro).length, 177);
  assert.ok(!('tipologia' in bakaro));
  // Al Bakaro ha descrizioni oltre i 110 caratteri: sono materiale Premium
  // fatto a mano, il guard Standard non le segnala e non le accorcia.
  assert.ok(voci(bakaro).some((v) => (v.descrizione?.it || '').length > 110));
  assert.deepEqual(longStandardDescriptions(bakaro, 'premium'), []);
  assert.deepEqual(longStandardDescriptions(bakaro, undefined), []);
});
