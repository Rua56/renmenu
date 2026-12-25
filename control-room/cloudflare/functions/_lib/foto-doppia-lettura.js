// Doppia lettura delle foto piatto/bottiglia (gate comprensione, 2026-12-25).
//
// Oggi media.js classifica una foto piatto/bottiglia con UNA sola lettura di UN solo modello
// (classifyPhoto, MEDIA_MODEL): un'etichetta letta male può finire sulla voce sbagliata con
// aria sicura, e proposeTargets marca `sure: false` solo il piatto riconosciuto dalla sola
// foto senza conferma del nome file. Le foto di menù invece hanno già la doppia/tripla
// lettura con arbitro (vision.js, combineReadings). Questo modulo porta la stessa prudenza
// su piatti e bottiglie: è PURO (nessuna rete, nessun modello, nessun DB), prende due
// letture già fatte e dice se concordano e se la proposta può essere «sicura» (sure),
// cioè inseribile dalla preparazione automatica senza il tocco di Riccardo.
//
// Forma di una lettura: quella che parseClassification (media.js) già restituisce,
//   { kind: 'bottiglia'|'piatto'|..., description: '...', label: { nome, cantina, annata,
//     vitigno, denominazione, gradazione } }
// Sono accettati anche gli alias italiani { tipo, descrizione, etichetta } e, per il piatto,
// un campo nome esplicito. Una lettura mancante/non valida è null, { ok:false } o senza tipo.
//
// Contesto (terzo argomento, facoltativo): { filename | nomeFile, testoCliente }.
// Serve solo per il piatto: come nella regola esistente (prova del 14 ottobre, «dentice.jpg»
// visto come frico), un piatto riconosciuto solo dalla foto NON è mai sure, anche se le due
// letture concordano; diventa sure solo se anche il nome del file o il testo del cliente
// indicano lo stesso piatto.
//
// Esito:
//   { stato: 'concordi' | 'da-confermare',   // le due letture dicono la stessa cosa?
//     sure: boolean,                        // può entrare da sola in bozza? (autoPlaceMedia
//                                           // salta già le proposte con sure === false)
//     kind, tipo,                           // tipo concordato, o null se in disaccordo
//     nome, description, descrizione,       // nome/descrizione concordati (o null)
//     label, etichetta,                     // SOLO i campi d'etichetta concordati: un campo
//                                           // divergente o letto una volta sola non è mai
//                                           // scelto, sta in campiDaVerificare
//     campiDaVerificare: [{ campo, letturaA, letturaB }],
//     motivo: '...',                        // perché non è sure / cosa deve guardare Riccardo
//     conferma: { fonte, testo } | null,    // nome-file/testo-cliente che conferma il piatto
//     letture: [letturaA, letturaB] }       // entrambe, sempre, per la Revisione
//
// Regole:
// - Una sola lettura, letture mancanti o tipi diversi: da-confermare, sure false.
// - Bottiglia: sure solo con nome E cantina presenti in entrambe e concordi. Annata e
//   gradazione divergenti (o lette una volta sola) non bloccano l'identità della bottiglia
//   ma diventano campiDaVerificare e NON entrano in label (mai scelti in silenzio: nella
//   scheda vino entrano solo dopo la conferma di Riccardo). Vitigno/denominazione
//   divergenti invece bloccano: possono essere un altro vino.
// - Piatto: letture concordi sul nome = stato 'concordi', ma sure solo con conferma da
//   nome file o testo cliente (vedi sopra). Nome file che indica un altro piatto: sure
//   false con motivo di conflitto, come oggi in proposeTargets.
// - Foto multipla (più bottiglie/piatti nella stessa foto, anche se le letture concordano
//   su una) e tipi diversi da piatto/bottiglia (altro, menu, logo, locale): da-confermare,
//   sure false. Le pagine di menù restano alla doppia lettura di vision.js; logo/locale
//   restano proposte da confermare come oggi.
// - Tolleranza refusi DICHIARATA: normalizzazione (minuscole, accenti, punteggiatura,
//   articoli/preposizioni e parole generiche tolti); due parole si equivalgono se uguali o
//   a distanza di Levenshtein ≤1 (parole di almeno 5 lettere) o ≤2 (almeno 9 lettere).
//   «frico»/«fritto» (distanza 3) NON si equivalgono. Per la bottiglia nome e cantina
//   devono avere le stesse parole (ordine libero); per il piatto basta che il nome più
//   corto sia contenuto nel più lungo («frico» / «frico con polenta»), perché le
//   descrizioni variano in lunghezza. Se la grafia differisce pur concordando («Ribola» /
//   «Ribolla»), l'identità è concorde ma la grafia va in campiDaVerificare e in label resta
//   la grafia della prima lettura: la scheda non deve ereditare una grafia non verificata
//   senza che Riccardo l'abbia vista.
//
// INNESTO PROPOSTO in media.js / nella rotta (NON applicato qui, da fare con Riccardo):
// 1. classifyPhoto (media.js): aggiungere una seconda lettura indipendente con un modello
//    diverso dal primo (es. il secondo di VISION_MODELS in vision.js, o Gemini come per le
//    foto menù), stesso PROMPT, temperatura 0; parseClassification su entrambe. Se la
//    seconda non risponde, la foto resta proposta da-confermare (mai sure): niente
//    ripiego silenzioso sulla lettura singola per le proposte automatiche.
// 2. Nella rotta readMaterial (control-room/api/[[route]].js), dove oggi si salva la
//    media_item da `seen = await classifyPhoto(...)`: chiamare
//    reconcilePhotoReadings(letturaA, letturaB, { filename: material.filename,
//    testoCliente }) e salvare kind/description/label DELL'ESITO (label già ripulita dai
//    campi divergenti), più stato/sure/motivo/campiDaVerificare (colonne nuove o
//    material_note): la Revisione deve mostrare entrambe le letture quando è da-confermare.
// 3. proposeTargets (media.js): la riga media porta `sure` dall'esito; nella scelta del
//    candidato, `const sure = media.sure !== false && (regola piatto/nome-file esistente)`
//    e il `why` riporta il motivo della doppia lettura quando sure è false. Così
//    autoPlaceMedia (che già salta proposal.sure === false) non mette da sola una
//    bottiglia letta una volta sola o in disaccordo, e applyMedia(withLabel) riceve solo
//    campi concordati (annata/gradazione divergenti restano fuori dalla scheda finché
//    Riccardo non le conferma in Revisione).

const KINDS = ['logo', 'bottiglia', 'piatto', 'locale', 'menu', 'altro'];
const LABEL_KEYS = ['nome', 'cantina', 'annata', 'vitigno', 'denominazione', 'gradazione'];
// Campi che, se divergenti, non bloccano l'identità della bottiglia ma non si scelgono mai.
const SOFT_LABEL_KEYS = ['annata', 'gradazione'];
const STOP = new Set(['di', 'del', 'della', 'dei', 'delle', 'dello', 'al', 'alla', 'alle', 'ai', 'agli', 'con', 'e', 'ed', 'il', 'la', 'le', 'lo', 'i', 'gli', 'un', 'una', 'uno', 'in', 'da', 'dal', 'dalla', 'per', 'su', 'the', 'and', 'with', 'doc', 'docg', 'igt', 'igp', 'dop']);
// Parole generiche: non distinguono un piatto/bottiglia dall'altro.
const GENERIC = new Set(['piatto', 'foto', 'bottiglia', 'bottiglie', 'vino', 'vini', 'img', 'image', 'dsc', 'jpg', 'jpeg', 'png', 'webp', 'azienda', 'agricola', 'cantina', 'tenuta', 'casa', 'nostro', 'nostra', 'servito', 'servita']);
const MULTI = /\b(?:due|tre|quattro|cinque|sei|sette|otto|nove|dieci|piu|diverse|diversi|varie|vari|alcune|alcuni|\d+)\s+(?:bottiglie|piatti|cicchetti|bicchieri|calici)\b|\b(?:bottiglie|piatti)\s+(?:in fila|insieme|affiancat\w*)\b/;

const norm = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const cut = (v, n = 140) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const tokens = (v, { generic = true } = {}) => norm(v).split(' ').filter((w) => w.length > 1 && !STOP.has(w) && !(generic && GENERIC.has(w)) && !/^\d+$/.test(w));

function levenshtein(a, b) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) row.push(Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    prev = row;
  }
  return prev[b.length];
}
// Tolleranza refusi dichiarata in testa al file: niente equivalenze oltre questa soglia.
const sameWord = (a, b) => a === b || (Math.min(a.length, b.length) >= 5 && levenshtein(a, b) <= 1)
  || (Math.min(a.length, b.length) >= 9 && levenshtein(a, b) <= 2);
const wordIn = (word, list) => list.some((other) => sameWord(word, other));

/** Stesse parole (ordine libero, refusi tollerati): per nome e cantina della bottiglia. */
function sameTokens(a, b) {
  const left = tokens(a), right = tokens(b);
  return left.length > 0 && left.length === right.length
    && left.every((w) => wordIn(w, right)) && right.every((w) => wordIn(w, left));
}
/** Il nome più corto è contenuto nel più lungo: per il piatto (descrizioni di lunghezza varia). */
function containedTokens(a, b) {
  const left = tokens(a), right = tokens(b);
  if (!left.length || !right.length) return false;
  const [short, long] = left.length <= right.length ? [left, right] : [right, left];
  return short.every((w) => wordIn(w, long));
}

function readOf(raw) {
  if (!raw || typeof raw !== 'object' || raw.ok === false) return null;
  const kind = norm(raw.kind ?? raw.tipo).replace(/\s+/g, '');
  const normalizedKind = KINDS.includes(kind) ? kind : kind === 'bottiglie' ? 'bottiglia' : kind === 'piatti' ? 'piatto' : null;
  if (!normalizedKind) return null;
  const labelIn = (raw.label && typeof raw.label === 'object' ? raw.label : raw.etichetta && typeof raw.etichetta === 'object' ? raw.etichetta : {});
  const label = {};
  for (const key of LABEL_KEYS) {
    const value = cut(labelIn[key], 80);
    if (value && !/^(?:n\/?a|non\s+(?:leggibile|visibile|indicat\w*)|sconosciut\w*|\?+|-+)$/i.test(value)) label[key] = value;
  }
  if (label.annata && !/^(?:19|20)\d{2}$/.test(label.annata)) delete label.annata;
  if (label.gradazione && !/\d/.test(label.gradazione)) delete label.gradazione;
  const count = Number(raw.quantita ?? raw.count ?? raw.numeroOggetti ?? raw.oggetti);
  return {
    kind: normalizedKind,
    description: cut(raw.description ?? raw.descrizione),
    nome: cut(raw.nome ?? label.nome, 80),
    label,
    multipla: (Number.isFinite(count) && count > 1) || MULTI.test(norm(`${raw.description ?? raw.descrizione ?? ''} ${label.nome || ''}`))
  };
}

const outcome = (base, letture) => ({
  stato: 'da-confermare', sure: false, kind: null, nome: null, description: '', label: {},
  campiDaVerificare: [], motivo: '', conferma: null, ...base,
  tipo: base.kind ?? null, descrizione: base.description ?? '', etichetta: base.label ?? {}, letture
});

/** Il nome file / testo cliente indica lo stesso piatto? Restituisce la conferma o null. */
function dishConfirmation(nome, contesto) {
  const dishTokens = tokens(nome);
  if (!dishTokens.length) return null;
  const sources = [
    ['nome-file', contesto?.filename ?? contesto?.nomeFile],
    ['testo-cliente', contesto?.testoCliente ?? contesto?.testo]
  ];
  for (const [fonte, testo] of sources) {
    const words = tokens(String(testo || '').replace(/\.[a-z0-9]{2,4}$/i, ''));
    // Conferma vera: tutte le parole distintive del piatto compaiono nella fonte
    // («frico-con-polenta.jpg», «questo è il frico con polenta»). «questo è nuovo» no.
    if (words.length && dishTokens.every((w) => wordIn(w, words))) return { fonte, testo: cut(testo, 160) };
  }
  return null;
}
/** Il nome file indica chiaramente un altro piatto (regola «dentice.jpg» esistente). */
function filenameConflict(nome, contesto) {
  const file = contesto?.filename ?? contesto?.nomeFile;
  const words = tokens(String(file || '').replace(/\.[a-z0-9]{2,4}$/i, ''));
  const dishTokens = tokens(nome);
  return words.length > 0 && dishTokens.length > 0 && !words.some((w) => wordIn(w, dishTokens));
}

function reconcileBottle(a, b, letture) {
  const campiDaVerificare = [];
  const label = {};
  const { nome: nomeA, cantina: cantinaA } = a.label;
  const { nome: nomeB, cantina: cantinaB } = b.label;
  if (!nomeA || !nomeB || !cantinaA || !cantinaB) {
    return outcome({
      kind: 'bottiglia', campiDaVerificare,
      motivo: 'Etichetta incompleta in almeno una lettura (nome e cantina servono in entrambe per essere sicuri): controlla tu la bottiglia.'
    }, letture);
  }
  if (!sameTokens(nomeA, nomeB) || !sameTokens(cantinaA, cantinaB)) {
    return outcome({
      kind: 'bottiglia',
      campiDaVerificare: [
        ...(!sameTokens(nomeA, nomeB) ? [{ campo: 'nome', letturaA: nomeA, letturaB: nomeB }] : []),
        ...(!sameTokens(cantinaA, cantinaB) ? [{ campo: 'cantina', letturaA: cantinaA, letturaB: cantinaB }] : [])
      ],
      motivo: `Le due letture dell'etichetta non concordano («${nomeA} · ${cantinaA}» / «${nomeB} · ${cantinaB}»): scegli tu, Jarvis non indovina la bottiglia.`
    }, letture);
  }
  label.nome = nomeA;
  label.cantina = cantinaA;
  if (norm(nomeA) !== norm(nomeB)) campiDaVerificare.push({ campo: 'nome (grafia)', letturaA: nomeA, letturaB: nomeB });
  if (norm(cantinaA) !== norm(cantinaB)) campiDaVerificare.push({ campo: 'cantina (grafia)', letturaA: cantinaA, letturaB: cantinaB });
  for (const key of LABEL_KEYS.slice(2)) {
    const valueA = a.label[key], valueB = b.label[key];
    if (!valueA && !valueB) continue;
    const agree = valueA && valueB && (key === 'gradazione'
      ? Number(valueA.replace(',', '.').match(/\d+(?:\.\d+)?/)?.[0]) === Number(valueB.replace(',', '.').match(/\d+(?:\.\d+)?/)?.[0])
      : key === 'annata' ? valueA === valueB : sameTokens(valueA, valueB));
    if (agree) { label[key] = valueA; continue; }
    campiDaVerificare.push({ campo: key, letturaA: valueA || null, letturaB: valueB || null });
    if (!SOFT_LABEL_KEYS.includes(key) && valueA && valueB) {
      return outcome({
        kind: 'bottiglia', nome: nomeA, label: {}, campiDaVerificare,
        motivo: `Nome e cantina concordano («${nomeA} · ${cantinaA}») ma il campo ${key} diverge («${valueA}» / «${valueB}»): potrebbe essere un altro vino, controlla tu.`
      }, letture);
    }
  }
  const soft = campiDaVerificare.filter((c) => SOFT_LABEL_KEYS.includes(c.campo));
  return outcome({
    stato: 'concordi', sure: true, kind: 'bottiglia', nome: nomeA,
    description: a.description || b.description, label, campiDaVerificare,
    motivo: soft.length
      ? `Bottiglia concorde («${nomeA} · ${cantinaA}»): ${soft.map((c) => c.campo).join(' e ')} da verificare, non scelti e fuori dalla scheda finché non li confermi.`
      : `Bottiglia concorde in entrambe le letture («${nomeA} · ${cantinaA}»).`
  }, letture);
}

function reconcileDish(a, b, contesto, letture) {
  const nomeA = a.nome || a.description;
  const nomeB = b.nome || b.description;
  if (!nomeA || !nomeB || !containedTokens(nomeA, nomeB)) {
    return outcome({
      kind: 'piatto',
      campiDaVerificare: [{ campo: 'nome', letturaA: nomeA || null, letturaB: nomeB || null }],
      motivo: `Le due letture del piatto non concordano («${nomeA || '—'}» / «${nomeB || '—'}»): controlla tu, Jarvis non lo mette da solo.`
    }, letture);
  }
  // Nome concordato: la forma più completa delle due (le descrizioni variano in lunghezza).
  const nome = tokens(nomeA).length >= tokens(nomeB).length ? nomeA : nomeB;
  const conferma = dishConfirmation(nome, contesto);
  if (conferma) {
    return outcome({
      stato: 'concordi', sure: true, kind: 'piatto', nome, description: nome, conferma,
      motivo: `Piatto concorde («${nome}») e confermato da ${conferma.fonte === 'nome-file' ? 'nome del file' : 'testo del cliente'}: può entrare da solo.`
    }, letture);
  }
  const conflict = filenameConflict(nome, contesto);
  return outcome({
    stato: 'concordi', sure: false, kind: 'piatto', nome, description: nome,
    motivo: conflict
      ? `Le letture concordano su «${nome}» ma il nome del file indica un altro piatto: controlla tu (regola del 14 ottobre).`
      : `Piatto concorde («${nome}») ma riconosciuto solo dalla foto, senza conferma da nome file o testo del cliente: lo metti tu.`
  }, letture);
}

/**
 * Riconcilia due letture indipendenti della stessa foto piatto/bottiglia.
 * @param {object|null} letturaA prima lettura (forma di parseClassification in media.js)
 * @param {object|null} letturaB seconda lettura, modello diverso
 * @param {{ filename?: string, nomeFile?: string, testoCliente?: string }} [contesto]
 */
export function reconcilePhotoReadings(letturaA, letturaB, contesto = {}) {
  const letture = [letturaA ?? null, letturaB ?? null];
  const a = readOf(letturaA);
  const b = readOf(letturaB);
  if (!a || !b) {
    return outcome({
      motivo: !a && !b
        ? 'Nessuna lettura valida della foto: scegli tu dove metterla.'
        : 'Una sola lettura valida della foto: da confermare, Jarvis non la mette da solo.'
    }, letture);
  }
  if (a.multipla || b.multipla) {
    return outcome({
      kind: a.kind === b.kind ? a.kind : null,
      motivo: 'Foto con più bottiglie/piatti: segnalata come multipla, Jarvis non ne sceglie una in silenzio. Mandane una per bottiglia/piatto o scegli tu.'
    }, letture);
  }
  if (a.kind !== b.kind) {
    return outcome({
      motivo: `Le due letture non concordano sul tipo di foto («${a.kind}» / «${b.kind}»): controlla tu.`
    }, letture);
  }
  if (a.kind === 'bottiglia') return reconcileBottle(a, b, letture);
  if (a.kind === 'piatto') return reconcileDish(a, b, contesto, letture);
  return outcome({
    kind: a.kind,
    motivo: a.kind === 'menu'
      ? 'Pagina di menù: va alla doppia lettura di vision.js, non a questa.'
      : `Foto «${a.kind}»: resta una proposta da confermare, mai inserita da sola.`
  }, letture);
}
