/* Test tipologia di locale — 25 dicembre 2026.
 * Solo locali e menù finti. Il modulo è puro: nessun dato reale, nessuna rete. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TIPOLOGIE, TIPOLOGIA_KEYS, TIPOLOGIA_PROFILI, SOGLIE_TIPOLOGIA,
  detectTipologia, validateTipologia, tipologiaNote
} from '../cloudflare/functions/_lib/tipologia.js';

const voci = (...nomi) => nomi.map((nome) => ({ nome: { it: nome } }));
const sezione = (nome, ...nomi) => ({ nome: { it: nome }, voci: voci(...nomi) });

// --- Da nome esplicito: una per tipologia -----------------------------------
test('nome: ogni tipologia esplicita viene riconosciuta certa', () => {
  const casi = [
    ['Cicchetteria Al Ponte Finto', 'cicchetteria-enoteca'],
    ['Enoteca La Vite Finta', 'cicchetteria-enoteca'],
    ['Trattoria Da Mario Finto', 'trattoria'],
    ['Osteria Del Borgo Finto', 'trattoria'],
    ['Pizzeria Forno Finto', 'pizzeria'],
    ['Pescheria Del Porto Finto', 'pesce'],
    ['Ristorante di pesce Il Faro Finto', 'pesce'], // «ristorante» generico assorbito, non conflitto
    ['Pub La Botte Finta', 'bar-pub'],
    ['Cocktail Bar Notte Finta', 'bar-pub'],
    ['Wine Bar Calice Finto', 'cicchetteria-enoteca'], // non è un bar generico
    ['Ristorante Gourmet Tavola Finta', 'ristorante']
  ];
  for (const [venue, attesa] of casi) {
    const d = detectTipologia({ venue });
    assert.equal(d.tipologia, attesa, venue);
    assert.equal(d.daConfermare, false, venue);
    assert.ok(d.confidenza >= SOGLIE_TIPOLOGIA.certa, venue);
    assert.ok(d.provenienza.some((p) => p.fonte === 'nome'), venue);
    assert.equal(tipologiaNote(d), null, venue);
  }
});

test('nome: «ristorante» da solo è debole, non si indovina', () => {
  const d = detectTipologia({ venue: 'Ristorante Il Giardino Finto' });
  assert.equal(d.tipologia, null);
  assert.equal(d.daConfermare, true);
  assert.match(d.motivo, /debole/);
  assert.deepEqual(d.alternative, [{ tipologia: 'ristorante', punteggio: 25 }]);
  assert.equal(tipologiaNote(d).kind, 'tipologia');
});

test('nome neutro senza segnali: null da confermare', () => {
  const d = detectTipologia({ venue: 'Da Mario', sourceText: 'Buongiorno, vorrei il menù con QR.' });
  assert.equal(d.tipologia, null);
  assert.equal(d.daConfermare, true);
  assert.equal(d.confidenza, 0);
  assert.deepEqual(d.provenienza, []);
  assert.deepEqual(d.alternative, []);
  const nota = tipologiaNote(d);
  assert.equal(nota.kind, 'tipologia');
  assert.match(nota.hint, /Scegli tu la tipologia/);
});

// --- Da testo esplicito ------------------------------------------------------
test('testo: auto-definizioni riconosciute, menzioni e negazioni no', () => {
  const casi = [
    ['Siamo una trattoria di paese, cucina casalinga.', 'trattoria'],
    ['Siamo una pizzeria con forno a legna.', 'pizzeria'],
    ['Siamo un locale di pesce, pescato del giorno.', 'pesce'],
    ['La nostra è una cucina di mare.', 'pesce'],
    ['Siamo un’enoteca con cicchetti e vini al calice.', 'cicchetteria-enoteca'],
    ['Siamo un pub, birre alla spina e cocktail.', 'bar-pub'],
    ['Proponiamo un percorso degustazione in sette tappe.', 'ristorante']
  ];
  for (const [sourceText, attesa] of casi) {
    const d = detectTipologia({ venue: 'Locale Finto', sourceText });
    assert.equal(d.tipologia, attesa, sourceText);
    assert.ok(d.provenienza.some((p) => p.fonte === 'testo'), sourceText);
  }
  // Menzione di un altro locale e negazione: nessun segnale.
  assert.equal(detectTipologia({ venue: 'Locale Finto', sourceText: 'Siamo vicino alla pizzeria del paese.' }).tipologia, null);
  assert.equal(detectTipologia({ venue: 'Locale Finto', sourceText: 'Non siamo una pizzeria, facciamo solo cucina.' }).tipologia, null);
});

// --- Da composizione del menù ------------------------------------------------
test('menù: molte pizze → pizzeria proposta da confermare', () => {
  const menu = { sezioni: [
    sezione('Pizze classiche', 'Margherita', 'Marinara', 'Diavola', 'Capricciosa', 'Napoletana'),
    sezione('Pizze speciali', 'Bufalina', 'Ortolana', 'Boscaiola', 'Quattro stagioni'),
    sezione('Bibite', 'Acqua', 'Cola')
  ] };
  const d = detectTipologia({ venue: 'Da Mario', menu });
  assert.equal(d.tipologia, 'pizzeria');
  assert.equal(d.daConfermare, true); // sola composizione: propone, conferma Riccardo
  assert.ok(d.confidenza < SOGLIE_TIPOLOGIA.certa && d.confidenza > 0.5);
  assert.ok(d.provenienza.some((p) => p.fonte === 'voci' && /9 voci pizza/.test(p.dettaglio)));
  assert.equal(tipologiaNote(d).kind, 'tipologia');
});

test('menù: cicchetti + vini al calice → cicchetteria-enoteca', () => {
  const menu = { sezioni: [
    sezione('Cicchetti della settimana', 'Cicchetto baccalà', 'Cicchetto polpetta', 'Cicchetto sarde', 'Cicchetto formaggio'),
    { nome: { it: 'Vini bianchi al calice' }, voci: voci('Friulano', 'Ribolla', 'Sauvignon', 'Pinot grigio', 'Malvasia') },
    sezione('Bollicine al calice', 'Prosecco', 'Franciacorta finto')
  ] };
  const d = detectTipologia({ venue: 'Al Ponte', menu });
  assert.equal(d.tipologia, 'cicchetteria-enoteca');
  assert.ok(d.provenienza.length >= 2);
  assert.ok(d.provenienza.some((p) => /cicchetti e vini al calice insieme/.test(p.dettaglio)));
});

test('menù: crudi e pescato → pesce; cocktail e spine → bar-pub', () => {
  const pesce = { sezioni: [
    sezione('Crudi', 'Tartare di tonno', 'Ostriche', 'Scampi crudi'),
    sezione('Primi di mare', 'Spaghetti alle vongole', 'Risotto ai gamberi', 'Tagliolini al polpo'),
    sezione('Secondi', 'Branzino al forno', 'Fritto misto di mare', 'Orata alla griglia')
  ] };
  assert.equal(detectTipologia({ venue: 'Il Faro', menu: pesce }).tipologia, 'pesce');

  const pub = { sezioni: [
    sezione('Cocktail', 'Spritz', 'Negroni', 'Mojito', 'Gin tonic', 'Americano', 'Hugo'),
    sezione('Birre alla spina', 'Lager alla spina', 'IPA alla spina', 'Pils alla spina', 'Rossa alla spina'),
    sezione('Snack', 'Patatine', 'Tagliere finto')
  ] };
  assert.equal(detectTipologia({ venue: 'La Botte', menu: pub }).tipologia, 'bar-pub');
});

test('menù: primi/secondi, piatto del giorno e vino della casa → trattoria', () => {
  const menu = { sezioni: [
    sezione('Piatti del giorno', 'Piatto del giorno: gnocchi finti'),
    sezione('Primi', 'Tagliatelle al ragù', 'Gnocchi di patate', 'Minestra di fagioli'),
    sezione('Secondi', 'Pollo arrosto', 'Frico con polenta'),
    sezione('Vini', 'Vino della casa', 'Friulano in bottiglia')
  ] };
  assert.equal(detectTipologia({ venue: 'Da Mario', menu }).tipologia, 'trattoria');
});

test('menù: percorso degustazione → ristorante', () => {
  const menu = { sezioni: [
    { nome: { it: 'Percorso degustazione' }, tipo: 'degustazione', voci: voci('Benvenuto dello chef', 'Prima portata', 'Seconda portata', 'Dolce') },
    sezione('Carta dei vini', 'Vino bianco finto', 'Vino rosso finto')
  ] };
  const d = detectTipologia({ venue: 'Tavola Finta', menu });
  assert.equal(d.tipologia, 'ristorante');
  assert.ok(d.provenienza.some((p) => p.fonte === 'sezioni'));
});

// --- Conflitti e segnali deboli: fail-closed ---------------------------------
test('conflitto pizzeria + pesce forte: null da confermare, alternative presenti', () => {
  const menu = { sezioni: [
    sezione('Pizze', 'Margherita', 'Marinara', 'Diavola', 'Capricciosa', 'Napoletana', 'Bufalina', 'Ortolana', 'Romana'),
    sezione('Crudi', 'Tartare di tonno', 'Ostriche', 'Scampi crudi'),
    sezione('Pesce', 'Branzino', 'Orata', 'Fritto misto di mare', 'Polpo alla griglia', 'Calamari fritti', 'Gamberi alla busara')
  ] };
  const d = detectTipologia({ venue: 'Da Mario', menu });
  assert.equal(d.tipologia, null);
  assert.equal(d.daConfermare, true);
  assert.match(d.motivo, /conflitto/);
  const tipi = d.alternative.map((a) => a.tipologia);
  assert.ok(tipi.includes('pizzeria') && tipi.includes('pesce'));
  assert.ok(d.provenienza.length >= 2); // provenienza di entrambi i rivali
  assert.match(tipologiaNote(d).text, /conflitto/);
});

test('nome esplicito contro menù contrario forte: conflitto, non vince il nome in silenzio', () => {
  const menu = { sezioni: [
    sezione('Crudi', 'Tartare di tonno', 'Ostriche', 'Scampi crudi'),
    sezione('Pesce', 'Branzino', 'Orata', 'Fritto misto di mare', 'Polpo', 'Calamari', 'Gamberi', 'Dentice', 'Rombo')
  ] };
  const d = detectTipologia({ venue: 'Pizzeria Forno Finto', menu });
  assert.equal(d.tipologia, null);
  assert.equal(d.daConfermare, true);
});

test('segnale debole da menù (poche pizze in carta mista): null', () => {
  const menu = { sezioni: [
    sezione('Primi', 'Tagliatelle', 'Gnocchi', 'Risotto'),
    sezione('Pizze', 'Margherita', 'Marinara', 'Diavola')
  ] };
  const d = detectTipologia({ venue: 'Da Mario', menu });
  assert.equal(d.tipologia, null);
  assert.equal(d.daConfermare, true);
});

test('nome e menù concordi: confidenza alta, nessuna nota', () => {
  const menu = { sezioni: [
    sezione('Pizze classiche', 'Margherita', 'Marinara', 'Diavola', 'Capricciosa', 'Napoletana', 'Bufalina')
  ] };
  const d = detectTipologia({ venue: 'Pizzeria Forno Finto', menu });
  assert.equal(d.tipologia, 'pizzeria');
  assert.ok(d.confidenza >= 0.9);
  assert.equal(d.daConfermare, false);
  assert.equal(tipologiaNote(d), null);
  assert.ok(d.provenienza.some((p) => p.fonte === 'nome'));
  assert.ok(d.provenienza.some((p) => p.fonte === 'voci'));
});

// --- Profili e validazione ----------------------------------------------------
test('profili: una scheda completa per tipologia, tema tra i 6 esistenti', () => {
  const temi = ['bordeaux', 'trattoria', 'mare', 'terracotta', 'notte', 'sole'];
  assert.deepEqual(Object.keys(TIPOLOGIA_PROFILI).sort(), [...TIPOLOGIA_KEYS].sort());
  for (const chiave of TIPOLOGIA_KEYS) {
    const p = TIPOLOGIA_PROFILI[chiave];
    assert.ok(TIPOLOGIE[chiave], chiave);
    assert.ok(temi.includes(p.temaStandard), chiave);
    assert.ok(p.strutturaSezioni.length >= 5, chiave);
    assert.ok(p.schedaVoce.length >= 3, chiave);
    assert.ok(p.elementoFirmaPremium.nome && p.elementoFirmaPremium.descrizione, chiave);
    assert.ok(p.elementoFirmaPremium.condizione, chiave); // gate dati veri, sempre
    assert.ok(p.materiaPrima.length >= 2, chiave);
    assert.ok(p.variantiStandard.layout && p.variantiStandard.ornamenti && p.variantiStandard.foto, chiave);
  }
  assert.equal(TIPOLOGIA_PROFILI.pizzeria.temaStandard, 'terracotta');
  assert.equal(TIPOLOGIA_PROFILI.pesce.temaStandard, 'mare');
  assert.equal(TIPOLOGIA_PROFILI.trattoria.temaStandard, 'trattoria');
});

test('validateTipologia: assente valido, valori ammessi validi, resto errore', () => {
  assert.deepEqual(validateTipologia(undefined), []); // menù esistenti senza campo
  for (const chiave of TIPOLOGIA_KEYS) assert.deepEqual(validateTipologia(chiave), [], chiave);
  for (const cattivo of [null, '', 'osteria', 'Pizzeria', 'fine-dining', 42, {}, []]) {
    const errori = validateTipologia(cattivo);
    assert.equal(errori.length, 1, String(cattivo));
    assert.match(errori[0], /^menu\.tipologia: usa /);
  }
});

test('robustezza: input vuoti o strani non esplodono', () => {
  for (const input of [{}, { venue: null, sourceText: 42, menu: 'x' }, { menu: { sezioni: [null, { voci: [null, {}] }] } }]) {
    const d = detectTipologia(input);
    assert.equal(d.tipologia, null);
    assert.equal(d.daConfermare, true);
  }
  assert.equal(tipologiaNote(null), null);
});
