/* Tipologia di locale (campo pubblico facoltativo "tipologia" del menù).
 * 25 dicembre 2026 — modulo nuovo, puro e senza dipendenze, preparato in staging
 * su richiesta di Riccardo: Jarvis deve riconoscere che una cicchetteria, una
 * trattoria, una pizzeria, un locale di pesce, un bar/pub e un ristorante non
 * sono lo stesso menù con una palette diversa (analisi §2.5: struttura sezioni,
 * scheda voce ed elemento interattivo firma cambiano per tipo di locale).
 *
 * Principio, lo stesso del resto di Jarvis: fail-closed. La tipologia si propone
 * solo con segnali espliciti (nome, testo del cliente) o con una composizione
 * del menù forte e senza rivali vicini; segnali deboli o in conflitto danno
 * tipologia null e una nota per Riccardo. Mai indovinare in silenzio: una
 * tipologia sbagliata trascina struttura, schede ed elemento firma sbagliati.
 *
 * Integrazione prevista (da fare nel repo, non qui): aggiungere 'tipologia' a
 * PUBLIC_ROOT in menu.js e gli errori di validateTipologia() a validateMenu();
 * in Revisione mostrare tipologiaNote() e far confermare la tipologia a
 * Riccardo; il tema Standard consigliato viene da TIPOLOGIA_PROFILI e resta
 * confermabile come oggi (themes.js). I menù esistenti senza campo restano
 * validi: il campo è facoltativo (retrocompatibile).
 */

// Le sei tipologie riconosciute, con etichetta italiana per Revisione e anteprima.
export const TIPOLOGIE = {
  'cicchetteria-enoteca': 'Cicchetteria / enoteca',
  trattoria: 'Trattoria / osteria',
  pizzeria: 'Pizzeria',
  pesce: 'Locale di pesce',
  'bar-pub': 'Bar / pub',
  ristorante: 'Ristorante'
};
export const TIPOLOGIA_KEYS = Object.freeze(Object.keys(TIPOLOGIE));

// Soglie di decisione (punti, vedi punteggi sotto). Documentate e volutamente
// prudenti: si abbassano solo con prove su locali veri, mai per far passare
// un caso singolo.
// - MINIMO: sotto questo punteggio il segnale è debole (es. «ristorante» da
//   solo vale 25, una sezione di vini al calice da sola vale 20): nessuna
//   proposta, decide Riccardo.
// - MARGINE: il vincitore deve staccare il secondo di almeno tanti punti.
// - RIVALE: un secondo sopra questa soglia con margine insufficiente è un
//   conflitto vero (es. pizzeria con carta di pesce forte), non rumore.
// - CERTA: confidenza da cui la proposta non genera nota di revisione.
export const SOGLIE_TIPOLOGIA = Object.freeze({ minimo: 35, margine: 20, rivale: 25, certa: 0.85 });

const norm = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`]/g, "'");
// Testo pubblico localizzato: stringa o { it, en, … }; per il riconoscimento basta l'italiano.
const testoVoce = (v) => (typeof v === 'string' ? v : v && typeof v === 'object' && !Array.isArray(v)
  ? (typeof v.it === 'string' ? v.it : Object.values(v).find((s) => typeof s === 'string') || '') : '');

/* Segnali espliciti nel NOME del locale. Il nome è la dichiarazione più forte
 * che il locale fa di sé («Pizzeria Da Mario»), ma non tutte le parole pesano
 * uguale: «ristorante» è un iperonimo generico (25, sotto soglia da solo e
 * assorbito se c'è una tipologia specifica: «Ristorante di pesce» è pesce,
 * non un conflitto). Le locuzioni lunghe vanno mascherate prima delle parole
 * corte contenute («wine bar» è enoteca, non bar; «cocktail bar» è bar-pub).
 * Parole solo evocative (mare, porto, ancora, forno, brace) NON contano:
 * vanno bene per il colore del tema, non per decidere la tipologia. */
const NOME_SEGNALI = [
  // [tipologia, regex sul nome normalizzato, punti, dettaglio]
  ['cicchetteria-enoteca', /\bcicchetteria\b/, 50, '«cicchetteria» nel nome'],
  ['cicchetteria-enoteca', /\benoteca\b/, 50, '«enoteca» nel nome'],
  ['cicchetteria-enoteca', /\bvineria\b|\bwine ?bar\b/, 50, 'vineria/wine bar nel nome'],
  ['cicchetteria-enoteca', /\bbacaro\b|\bbakaro\b/, 45, '«bacaro» nel nome (cicchetteria veneziana)'],
  ['pizzeria', /\bpizzeria\b/, 50, '«pizzeria» nel nome'],
  ['pizzeria', /\bpizza\b/, 40, '«pizza» nel nome'],
  ['trattoria', /\btrattoria\b/, 50, '«trattoria» nel nome'],
  ['trattoria', /\bosteria\b/, 50, '«osteria» nel nome'],
  ['trattoria', /\bagriturismo\b|\blocanda\b|\bfrasca\b/, 45, 'agriturismo/locanda/frasca nel nome'],
  ['pesce', /\bpescheria\b/, 50, '«pescheria» nel nome'],
  ['pesce', /\bdi pesce\b|\bfrutti di mare\b|\bpesce\b/, 50, '«pesce» nel nome'],
  ['bar-pub', /\bpub\b|\bbirreria\b/, 50, 'pub/birreria nel nome'],
  ['bar-pub', /\bcocktail bar\b|\bamerican bar\b|\bspeakeasy\b/, 50, 'cocktail bar nel nome'],
  ['bar-pub', /\bbar\b/, 40, '«bar» nel nome'],
  ['bar-pub', /\bcaffetteria\b|\bcaffe\b/, 30, 'caffetteria nel nome (segnale debole)'],
  ['ristorante', /\bfine dining\b|\bgourmet\b/, 45, 'fine dining/gourmet nel nome'],
  ['ristorante', /\bristorante\b/, 25, '«ristorante» nel nome (generico, da solo non basta)']
];
// Locuzioni da togliere dal nome prima dei segnali corti, con la tipologia che le assorbe.
const NOME_MASCHERE = [
  [/\bwine ?bar\b/g, 'cicchetteria-enoteca'],
  [/\bcocktail bar\b|\bamerican bar\b/g, 'bar-pub']
];

/* Segnali espliciti nel TESTO del cliente. Conta solo ciò che il locale dice
 * di sé («siamo una trattoria», «locale di pesce», «cucina di mare»): la
 * semplice menzione di una parola («vicino alla pizzeria…») non conta, e una
 * negazione («non siamo una pizzeria») annulla il segnale. */
const TESTO_SEGNALI = [
  ['cicchetteria-enoteca', /\b(?:siamo|e|si tratta di)\s+(?:una?\s+|un'\s*)?(?:cicchetteria|enoteca|vineria|wine ?bar|bacaro)\b/, 'il locale si definisce cicchetteria/enoteca'],
  ['cicchetteria-enoteca', /\bcicchetteria\b[^.!?\n]{0,40}\bvini al calice\b|\bvini al calice\b[^.!?\n]{0,40}\bcicchetti\b/, 'cicchetti e vini al calice dichiarati nel testo'],
  ['trattoria', /\b(?:siamo|e|si tratta di)\s+(?:una?\s+)?(?:trattoria|osteria|agriturismo|locanda|frasca)\b/, 'il locale si definisce trattoria/osteria'],
  ['trattoria', /\bcucina (?:casalinga|di casa|tradizionale|tipica)\b/, '«cucina casalinga/tradizionale» nel testo'],
  ['pizzeria', /\b(?:siamo|e|si tratta di)\s+(?:una?\s+)?pizzeria\b/, 'il locale si definisce pizzeria'],
  ['pizzeria', /\bpizzeria con forno a legna\b|\bforno a legna\b[^.!?\n]{0,40}\bpizz/, 'pizzeria con forno a legna nel testo'],
  ['pesce', /\b(?:siamo|e|si tratta di)\s+(?:una?\s+)?(?:locale|ristorante|osteria|trattoria) di pesce\b/, 'il locale si definisce locale di pesce'],
  ['pesce', /\b(?:locale|ristorante|cucina|specialita) di (?:pesce|mare)\b|\bpesce fresco (?:del giorno|di giornata)\b|\bpescato del giorno\b/, 'cucina/pescato di pesce dichiarato nel testo'],
  ['bar-pub', /\b(?:siamo|e|si tratta di)\s+(?:una?\s+)?(?:pub|birreria|cocktail bar|american bar|bar)\b/, 'il locale si definisce bar/pub'],
  ['bar-pub', /\bbirre alla spina\b[^.!?\n]{0,40}\b(?:cocktail|aperitiv)/, 'birre alla spina e cocktail/aperitivo nel testo'],
  ['ristorante', /\b(?:siamo|e|si tratta di)\s+(?:una?\s+)?(?:ristorante )?(?:fine dining|gourmet)\b|\bcucina gourmet\b/, 'il locale si definisce fine dining/gourmet'],
  ['ristorante', /\b(?:menu|percorso) degustazione\b/, 'menù/percorso degustazione nel testo']
];
const PUNTI_TESTO = 45;

/* Composizione del menù: sezioni e voci vere, contate, mai dedotte da una
 * voce sola. Ogni tipologia ha un tetto di 50 punti da composizione, così un
 * menù enorme non schiaccia un segnale esplicito contrario: se nome e menù
 * dicono cose diverse e forti, è un conflitto e decide Riccardo. */
const PESCE_VOCI = /\b(?:branzino|orata|dentice|rombo|sogliola|tonno|salmone|pesce spada|gamber\w*|scampi|calamari|seppie|polpo|cozze|vongole|ostriche|crudi|tartare di (?:tonno|salmone|ricciola)|fritto misto di mare|frutti di mare|astice|aragosta|capasanta|canestrelli|moscardini|triglia|merluzzo|baccala|sgombro|sarde|acciughe|alici)\b/;
const PIZZA_VOCI = /\b(?:pizza|margherita|marinara|capricciosa|napoletana|bufalina|quattro stagioni)\b/;
const COCKTAIL_VOCI = /\b(?:spritz|negroni|mojito|gin tonic|americano|moscow mule|aperol|campari|hugo|margarita|daiquiri|manhattan|old fashioned|espresso martini|bloody mary|caipirinha)\b/;

function segnaliComposizione(menu) {
  const sezioni = Array.isArray(menu?.sezioni) ? menu.sezioni.filter((s) => s && typeof s === 'object') : [];
  const voci = [];
  for (const sezione of sezioni) {
    const nomeSezione = norm(testoVoce(sezione.nome));
    for (const voce of Array.isArray(sezione.voci) ? sezione.voci : []) {
      if (!voce || typeof voce !== 'object') continue;
      const etichette = (Array.isArray(voce.prezzi) ? voce.prezzi : []).map((p) => norm(testoVoce(p?.etichetta))).join(' ');
      voci.push({ nome: norm(testoVoce(voce.nome)), sezione: nomeSezione, tipoSezione: sezione.tipo || '', etichette });
    }
  }
  const totale = voci.length;
  const conta = (fn) => voci.filter(fn).length;
  const sezioniCon = (rx) => sezioni.filter((s) => rx.test(norm(testoVoce(s.nome)))).length;
  const segnali = [];
  const aggiungi = (tipologia, punti, fonte, dettaglio) => {
    if (punti > 0) segnali.push({ tipologia, punti, fonte, dettaglio });
  };
  if (!totale) return segnali;

  // Pizzeria: sezione pizze popolata, o molte voci-pizza sul totale.
  const pizze = conta((v) => /pizz/.test(v.sezione) || PIZZA_VOCI.test(v.nome));
  if (pizze >= 8 || (pizze >= 5 && pizze / totale >= 0.4)) aggiungi('pizzeria', 45, 'voci', `${pizze} voci pizza su ${totale}`);
  else if (pizze >= 5) aggiungi('pizzeria', 35, 'voci', `${pizze} voci pizza su ${totale}`);
  else if (pizze >= 3) aggiungi('pizzeria', 20, 'voci', `${pizze} voci pizza su ${totale} (segnale debole)`);

  // Cicchetteria/enoteca: cicchetti + vini al calice insieme valgono più
  // della somma; i soli vini al calice li ha anche una trattoria.
  const cicchetti = conta((v) => /cicchett/.test(v.sezione) || /\bcicchett\w*\b/.test(v.nome));
  const calici = conta((v) => /calice/.test(v.sezione) || /\bcalice\b/.test(v.etichette));
  const sezioniVino = sezioniCon(/\b(?:vini|bollicine|bianchi|rossi|rosati|calice|bottiglia)\b/);
  if (cicchetti >= 3) aggiungi('cicchetteria-enoteca', 25, 'sezioni', `${cicchetti} cicchetti in carta`);
  if (calici >= 4) aggiungi('cicchetteria-enoteca', 20, 'voci', `${calici} vini al calice`);
  if (cicchetti >= 3 && calici >= 4) aggiungi('cicchetteria-enoteca', 10, 'voci', 'cicchetti e vini al calice insieme (firma da cicchetteria)');
  if (cicchetti < 3 && sezioniVino >= 3 && calici >= 8) aggiungi('cicchetteria-enoteca', 15, 'sezioni', `${sezioniVino} sezioni di vini con ${calici} calici (carta vini da enoteca)`);

  // Pesce: sezione crudi/pescato/pesce, o molte voci di pesce sul totale.
  const pesci = conta((v) => /\b(?:crudi|pescato|pesce|frutti di mare)\b/.test(v.sezione) || PESCE_VOCI.test(v.nome));
  if (sezioniCon(/\b(?:crudi|pescato)\b/)) aggiungi('pesce', 15, 'sezioni', 'sezione crudi/pescato in carta');
  if (pesci >= 8 || (pesci >= 6 && pesci / totale >= 0.4)) aggiungi('pesce', 35, 'voci', `${pesci} voci di pesce su ${totale}`);
  else if (pesci >= 5) aggiungi('pesce', 28, 'voci', `${pesci} voci di pesce su ${totale}`);
  else if (pesci >= 3) aggiungi('pesce', 15, 'voci', `${pesci} voci di pesce su ${totale} (segnale debole)`);

  // Bar/pub: cocktail e birre alla spina; uno solo dei due non basta.
  const cocktail = conta((v) => /cocktail|aperitiv/.test(v.sezione) || COCKTAIL_VOCI.test(v.nome));
  const spine = conta((v) => /\bbirr/.test(v.sezione) && /\bspina\b/.test(`${v.sezione} ${v.nome} ${v.etichette}`) || /\b(?:birra|birre) alla spina\b/.test(v.nome));
  const sezioniBirre = sezioniCon(/\bbirr/);
  if (cocktail >= 5) aggiungi('bar-pub', 25, 'voci', `${cocktail} cocktail/aperitivi in carta`);
  else if (cocktail >= 3) aggiungi('bar-pub', 15, 'voci', `${cocktail} cocktail/aperitivi in carta (segnale debole)`);
  if (spine >= 3) aggiungi('bar-pub', 25, 'voci', `${spine} birre alla spina`);
  else if (sezioniBirre && spine >= 1) aggiungi('bar-pub', 15, 'sezioni', 'sezione birre con spine dichiarate');
  if (cocktail >= 5 && spine >= 3) aggiungi('bar-pub', 5, 'voci', 'cocktail e birre alla spina insieme (firma da bar/pub)');

  // Trattoria: la struttura classica primi/secondi con piatto del giorno o
  // della casa e vini della casa. Primi+secondi da soli li ha anche un
  // ristorante: valgono poco senza gli altri due indizi.
  const primiSecondi = sezioniCon(/\bprimi\b/) > 0 && sezioniCon(/\bsecondi\b/) > 0;
  const delGiorno = sezioniCon(/\b(?:del giorno|della casa|piatti del giorno|menu del giorno)\b/) > 0
    || conta((v) => /\b(?:piatto del giorno|della casa)\b/.test(v.nome)) >= 1;
  const vinoCasa = conta((v) => /\bvino della casa\b|\bvini della casa\b/.test(`${v.sezione} ${v.nome}`)) >= 1;
  if (primiSecondi) aggiungi('trattoria', 15, 'sezioni', 'sezioni primi e secondi');
  if (delGiorno) aggiungi('trattoria', 15, 'sezioni', 'piatto/menu del giorno o della casa');
  if (vinoCasa) aggiungi('trattoria', 10, 'voci', 'vino della casa in carta');

  // Ristorante: il percorso degustazione è il segnale strutturale forte.
  const degustazione = sezioni.some((s) => s.tipo === 'degustazione' || /\b(?:degustazione|percorso)\b/.test(norm(testoVoce(s.nome))));
  if (degustazione) aggiungi('ristorante', 40, 'sezioni', 'sezione/percorso degustazione in carta');
  const abbinamento = conta((v) => /\babbinamento\b/.test(`${v.sezione} ${v.nome} ${v.etichette}`));
  if (degustazione && abbinamento >= 1) aggiungi('ristorante', 10, 'voci', 'abbinamento vini al percorso');

  // Tetto per tipologia da sola composizione (vedi commento sopra).
  const perTipologia = new Map();
  for (const s of segnali) perTipologia.set(s.tipologia, (perTipologia.get(s.tipologia) || 0) + s.punti);
  return segnali.map((s) => {
    const somma = perTipologia.get(s.tipologia);
    return somma > 50 ? { ...s, punti: Math.round(s.punti * 50 / somma) } : s;
  }).filter((s) => s.punti > 0);
}

/**
 * Riconosce la tipologia del locale da nome, testo del cliente e menù.
 * @param {{venue?: string, sourceText?: string, menu?: object}} input
 * @returns {{tipologia: string|null, confidenza: number,
 *   provenienza: Array<{fonte: 'nome'|'testo'|'sezioni'|'voci', dettaglio: string}>,
 *   alternative: Array<{tipologia: string, punteggio: number}>,
 *   daConfermare: boolean, motivo: string}}
 * Confidenza: 0,88+ con segnale esplicito univoco (nome/testo), 0,78 con la
 * sola composizione forte (proposta da confermare), sotto 0,5 quando non si
 * propone nulla. daConfermare è vero se tipologia è null o confidenza < 0,85.
 */
export function detectTipologia({ venue = '', sourceText = '', menu = null } = {}) {
  const segnali = [];

  // Nome: prima le locuzioni mascherate, poi i segnali sul resto del nome.
  let nome = norm(venue).slice(0, 200);
  const assorbite = new Set();
  for (const [rx, tipologia] of NOME_MASCHERE) {
    if (rx.test(nome)) { assorbite.add(tipologia); nome = nome.replace(rx, ' '); }
    rx.lastIndex = 0;
  }
  const nomeOriginale = norm(venue).slice(0, 200);
  for (const [tipologia, rx, punti, dettaglio] of NOME_SEGNALI) {
    const bersaglio = assorbite.has(tipologia) || rx.source.includes('wine') || rx.source.includes('cocktail bar')
      ? nomeOriginale : nome;
    if (rx.test(bersaglio)) segnali.push({ tipologia, punti, fonte: 'nome', dettaglio: `${dettaglio}: «${String(venue).trim()}»` });
  }

  // Testo: solo auto-definizioni, con guardia sulla negazione.
  const testo = norm(sourceText).slice(0, 8000);
  for (const [tipologia, rx, dettaglio] of TESTO_SEGNALI) {
    if (segnali.some((s) => s.tipologia === tipologia && s.fonte === 'testo')) continue; // una dichiarazione, un segnale
    const match = testo.match(rx);
    if (!match) continue;
    const prima = testo.slice(Math.max(0, match.index - 20), match.index);
    if (/\bnon\s+(?:siamo\s+|e\s+)?$/.test(prima) || /\bnon\b[^.!?\n]{0,12}$/.test(prima)) continue;
    segnali.push({ tipologia, punti: PUNTI_TESTO, fonte: 'testo', dettaglio: `${dettaglio}: «${match[0].trim().slice(0, 80)}»` });
  }

  segnali.push(...segnaliComposizione(menu));

  // «Ristorante» generico assorbito da una tipologia specifica esplicita:
  // «Ristorante di pesce» / «siamo una trattoria» non sono conflitti.
  const specificaEsplicita = segnali.some((s) => s.tipologia !== 'ristorante' && (s.fonte === 'nome' || s.fonte === 'testo') && s.punti >= 40);
  const utili = specificaEsplicita
    ? segnali.filter((s) => !(s.tipologia === 'ristorante' && s.fonte === 'nome' && s.punti <= 25))
    : segnali;

  const punteggi = new Map(TIPOLOGIA_KEYS.map((k) => [k, 0]));
  for (const s of utili) punteggi.set(s.tipologia, punteggi.get(s.tipologia) + s.punti);
  const classifica = [...punteggi.entries()]
    .map(([tipologia, punteggio]) => ({ tipologia, punteggio }))
    .filter((c) => c.punteggio > 0)
    .sort((a, b) => b.punteggio - a.punteggio);
  const [primo, secondo] = classifica;
  const provenienzaDi = (tipologia) => utili
    .filter((s) => s.tipologia === tipologia)
    .map(({ fonte, dettaglio }) => ({ fonte, dettaglio }));
  const esito = (tipologia, confidenza, motivo) => ({
    tipologia,
    confidenza: Math.round(confidenza * 100) / 100,
    provenienza: tipologia ? provenienzaDi(tipologia)
      : classifica.flatMap((c) => provenienzaDi(c.tipologia)),
    alternative: classifica.filter((c) => c.tipologia !== tipologia),
    daConfermare: !tipologia || confidenza < SOGLIE_TIPOLOGIA.certa,
    motivo
  });

  if (!primo) {
    return esito(null, 0, 'Nessun segnale di tipologia da nome, testo o menù: la sceglie Riccardo in Revisione.');
  }
  if (primo.punteggio < SOGLIE_TIPOLOGIA.minimo) {
    return esito(null, Math.min(0.45, primo.punteggio / 100),
      `Segnale troppo debole per «${TIPOLOGIE[primo.tipologia]}» (${primo.punteggio} punti, minimo ${SOGLIE_TIPOLOGIA.minimo}): tipologia da confermare, non la indovino.`);
  }
  const margine = primo.punteggio - (secondo?.punteggio || 0);
  if (secondo && secondo.punteggio >= SOGLIE_TIPOLOGIA.rivale && margine < SOGLIE_TIPOLOGIA.margine) {
    return esito(null, 0.4,
      `Segnali in conflitto: «${TIPOLOGIE[primo.tipologia]}» ${primo.punteggio} punti contro «${TIPOLOGIE[secondo.tipologia]}» ${secondo.punteggio}. Decide Riccardo: potrebbe essere un locale misto.`);
  }

  const esplicito = utili.some((s) => s.tipologia === primo.tipologia && (s.fonte === 'nome' || s.fonte === 'testo') && s.punti >= 40);
  const composizioneConcorda = utili.some((s) => s.tipologia === primo.tipologia && (s.fonte === 'sezioni' || s.fonte === 'voci'));
  let confidenza = esplicito ? 0.88 : 0.78;
  if (esplicito && composizioneConcorda) confidenza = 0.94;
  if (primo.punteggio >= 90) confidenza = Math.min(0.97, confidenza + 0.03);
  const motivo = esplicito
    ? `Tipologia «${TIPOLOGIE[primo.tipologia]}» da segnale esplicito (${primo.punteggio} punti${secondo ? `, margine ${margine} su «${TIPOLOGIE[secondo.tipologia]}»` : ''}).`
    : `Tipologia «${TIPOLOGIE[primo.tipologia]}» proposta dalla composizione del menù (${primo.punteggio} punti): da confermare in Revisione.`;
  return esito(primo.tipologia, confidenza, motivo);
}

/* Profili per tipologia (analisi §2.5): struttura sezioni consigliata, scheda
 * voce su misura, UN elemento interattivo firma con la sua condizione di
 * attivazione (solo dati veri del locale: se la materia prima non basta,
 * l'elemento non si attiva e il Premium resta pulito), materia prima da
 * chiedere al locale e varianti Standard singolari (layout/ornamenti/foto)
 * perché anche lo Standard non sembri lo stesso menù per tutti.
 * temaStandard è uno dei 6 temi esistenti (themes.js). schedaVoce elenca i
 * campi della scheda: quelli già previsti da menu.js (cantina, territorio,
 * vitigno, annata, gradazione, temperatura, affinamento, colore, profumo,
 * gusto, abbinamenti, nota) e quelli da aggiungere allo schema quando la
 * tipologia verrà collegata (impasto, provenienza, stile…). */
export const TIPOLOGIA_PROFILI = {
  'cicchetteria-enoteca': {
    temaStandard: 'notte',
    strutturaSezioni: ['Cicchetti della settimana', 'Cicchetti caldi', 'Cicchetti classici', 'Bollicine al calice', 'Vini bianchi al calice', 'Vini rossi al calice', 'Vini in bottiglia', 'Aperitivi e amari'],
    schedaVoce: ['cantina', 'territorio', 'vitigno', 'annata', 'gradazione', 'temperatura', 'affinamento', 'colore', 'profumo', 'gusto', 'abbinamenti', 'nota'],
    elementoFirmaPremium: {
      nome: 'Abbina un cicchetto al vino (e viceversa)',
      descrizione: 'Dalla scheda del vino, i cicchetti veri in carta che lo accompagnano; dal cicchetto, i calici veri abbinati. Solo abbinamenti scritti nelle schede, mai inventati. A corredo, mappa del territorio (Collio/Carso) e quiz del sommelier breve.',
      condizione: 'Mappa solo con almeno 5 cantine con territorio dichiarato; quiz solo con schede verificate; abbinamenti solo dai nomi veri in scheda.'
    },
    materiaPrima: ['Foto bottiglie (o permesso di cercarle sui siti delle cantine)', 'Cantine e territori dichiarati', 'Storia del locale in prima persona', 'Logo e scritta del locale'],
    variantiStandard: {
      layout: 'Calice/bottiglia in due colonne allineate, cicchetti della settimana in evidenza in testa',
      ornamenti: 'Filetto oro sottile e divisori sezione con calice, mai clip-art',
      foto: 'Foto bottiglia scontornata sulla scheda; miniatura cicchetto in card'
    }
  },
  trattoria: {
    temaStandard: 'trattoria',
    strutturaSezioni: ['Piatti del giorno', 'Antipasti', 'Primi', 'Secondi', 'Contorni', 'Dolci della casa', 'Vini della casa', 'Vini in bottiglia'],
    schedaVoce: ['ingredienti', 'provenienza', 'nota', 'abbinamenti'],
    elementoFirmaPremium: {
      nome: 'Il piatto della casa',
      descrizione: 'Scheda-racconto del piatto firma con la storia scritta dal locale e la foto vera del piatto; sezione Storia con foto del locale e della famiglia.',
      condizione: 'Solo con racconto e foto forniti dal locale: la storia non si inventa.'
    },
    materiaPrima: ['Foto del locale e dei piatti firma', 'Storia in prima persona (kit intervista, 5 domande)', 'Piatti firma e provenienza dichiarata degli ingredienti'],
    variantiStandard: {
      layout: 'Piatti del giorno in testa con data, descrizioni con ingredienti in evidenza',
      ornamenti: 'Toni legno/verde, divisori sezione con spiga o rametto sobrio',
      foto: 'Foto piatti in card a tutto taglio orizzontale, niente foto stock'
    }
  },
  pizzeria: {
    temaStandard: 'terracotta',
    strutturaSezioni: ['Pizze classiche', 'Pizze speciali', 'Pizze bianche', 'Calzoni e focacce', 'Antipasti e fritti', 'Birre', 'Bibite', 'Dolci'],
    schedaVoce: ['impasto', 'lievitazione', 'ingredienti', 'allergeni', 'nota'],
    elementoFirmaPremium: {
      nome: 'Selettore impasto/formato',
      descrizione: 'Scelta impasto (classico, integrale, senza glutine se dichiarato) e formato con prezzo aggiornato dalle varianti vere in carta; filtro «senza glutine» solo su dati dichiarati dal locale.',
      condizione: 'Solo impasti, tempi di lievitazione e prezzi dichiarati dal locale; nessun badge senza glutine dedotto.'
    },
    materiaPrima: ['Impasti e tempi di lievitazione dichiarati', 'Foto delle pizze firma', 'Allergeni per voce dichiarati dal locale'],
    variantiStandard: {
      layout: 'Sezioni per impasto, varianti formato in evidenza, allergeni in primo piano',
      ornamenti: 'Terracotta e avorio, divisori con fiamma stilizzata sobria',
      foto: 'Foto pizza intera in card, taglio dall’alto'
    }
  },
  pesce: {
    temaStandard: 'mare',
    strutturaSezioni: ['Pescato di oggi', 'Crudi', 'Antipasti di mare', 'Primi di mare', 'Secondi di pesce', 'Fritti', 'Bollicine e bianchi al calice', 'Dolci'],
    schedaVoce: ['provenienza', 'cottura', 'ingredienti', 'abbinamenti', 'nota'],
    elementoFirmaPremium: {
      nome: 'Pescato di oggi',
      descrizione: 'Sezione variabile aggiornata dal locale in un tocco, con data visibile; da ogni piatto, il calice bianco/bollicine abbinato tra quelli veri in carta.',
      condizione: 'Solo con avviso giornaliero del locale e data: un pescato senza data non si mostra come «di oggi».'
    },
    materiaPrima: ['Foto dei piatti e del banco pesce', 'Provenienza dichiarata del pescato', 'Avviso giornaliero con data (chi lo aggiorna e come)'],
    variantiStandard: {
      layout: 'Pescato di oggi in testa con data, crudi separati, prezzi al mercato dichiarati come variabili',
      ornamenti: 'Blu mare e sabbia, divisori con onda sottile',
      foto: 'Foto piatto in card, luce naturale, niente foto stock di pesce'
    }
  },
  'bar-pub': {
    temaStandard: 'notte',
    strutturaSezioni: ['Cocktail signature', 'Cocktail classici', 'Birre alla spina', 'Birre in bottiglia', 'Aperitivo', 'Analcolici', 'Snack e taglieri', 'Amari e grappe'],
    schedaVoce: ['stile', 'gradazione', 'ingredienti', 'gusto', 'temperatura', 'nota'],
    elementoFirmaPremium: {
      nome: 'Scegli il tuo drink',
      descrizione: 'Percorso per gusto (dolce / secco / amaro / fresco) che porta ai cocktail veri in carta, con scheda ricetta dichiarata dal locale.',
      condizione: 'Solo cocktail e profili di gusto dichiarati o evidenti dagli ingredienti scritti; orari aperitivo dal locale.'
    },
    materiaPrima: ['Foto dei drink signature', 'Ricette/profili di gusto dichiarati', 'Orari e formula aperitivo', 'Birre alla spina con stile e gradazione'],
    variantiStandard: {
      layout: 'Signature in testa, spine con stile/gradazione in evidenza, fascia aperitivo con orari',
      ornamenti: 'Nero elegante con accento rame/oro (variante sole per bar diurno)',
      foto: 'Foto drink in card su fondo scuro, bicchiere intero'
    }
  },
  ristorante: {
    temaStandard: 'bordeaux',
    strutturaSezioni: ['Percorso degustazione', 'Antipasti', 'Primi', 'Secondi', 'Formaggi', 'Dolci', 'Carta dei vini', 'Distillati'],
    schedaVoce: ['ingredienti', 'tecnica', 'provenienza', 'abbinamenti', 'nota'],
    elementoFirmaPremium: {
      nome: 'Percorso a tappe',
      descrizione: 'Degustazione presentata come percorso con tappe, regole (minimo persone, tavolo intero) e abbinamento calici tra i vini veri in carta; storia/chef solo da testo del locale.',
      condizione: 'Solo percorso, regole e abbinamenti scritti dal locale; lingue curate prima di aggiungere effetti.'
    },
    materiaPrima: ['Testo storia/chef scritto dal locale', 'Foto dei piatti del percorso', 'Percorso, regole e abbinamenti dichiarati'],
    variantiStandard: {
      layout: 'Degustazione protagonista in testa, schede essenziali, molto respiro tipografico',
      ornamenti: 'Bordeaux e avorio, filetto fine, nessun ornamento figurativo',
      foto: 'Foto piatto in card con margini ampi, una per sezione al massimo'
    }
  }
};

/** Errori per il campo pubblico menu.tipologia: assente (undefined) è valido
 *  (menù esistenti), presente deve essere una delle sei stringhe. Stesso
 *  stile del controllo menu.tema in validateMenu(). */
export function validateTipologia(value) {
  if (value === undefined) return [];
  if (typeof value !== 'string' || !TIPOLOGIA_KEYS.includes(value)) {
    return [`menu.tipologia: usa ${TIPOLOGIA_KEYS.join(', ')} oppure ometti il campo.`];
  }
  return [];
}

/** Nota di revisione per Riccardo, o null se la tipologia è certa.
 *  Stessa forma delle note esistenti ({ kind, text, hint }). */
export function tipologiaNote(detection) {
  if (!detection || (detection.tipologia && !detection.daConfermare)) return null;
  const alternative = (detection.alternative || [])
    .map((a) => `${TIPOLOGIE[a.tipologia] || a.tipologia} (${a.punteggio} punti)`)
    .join(', ');
  if (detection.tipologia) {
    return {
      kind: 'tipologia',
      text: `Tipologia proposta: ${TIPOLOGIE[detection.tipologia]} (confidenza ${Math.round(detection.confidenza * 100)}%). ${detection.motivo}`,
      hint: `Confermala o cambiala in Revisione: struttura sezioni, scheda voce ed elemento firma Premium seguono la tipologia.${alternative ? ` Alternative viste: ${alternative}.` : ''}`
    };
  }
  return {
    kind: 'tipologia',
    text: detection.motivo || 'Tipologia del locale non riconosciuta.',
    hint: `Scegli tu la tipologia (${TIPOLOGIA_KEYS.map((k) => TIPOLOGIE[k]).join(' · ')}): Jarvis non la indovina.${alternative ? ` Segnali visti: ${alternative}.` : ''}`
  };
}
