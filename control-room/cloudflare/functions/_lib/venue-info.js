/* Informazioni del locale scritte nell'email o dette a voce: coperto, telefono, orari, Instagram,
 * Facebook. Jarvis le inserisce nel menu solo quando il valore è scritto in modo chiaro; se ha
 * un dubbio (due numeri, un importo strano, un nome pagina incerto) non inserisce e chiede.
 * Nessun valore viene inventato: ogni campo porta la riga da cui è stato letto. */
import { fixTypos } from './typos.js';
import { normalizeHours } from './hours.js';

const VOCAB = ['coperto', 'telefono', 'cellulare', 'numero', 'whatsapp', 'instagram', 'facebook', 'orari', 'orario', 'aperti', 'aperto', 'apertura',
  'chiusi', 'chiuso', 'chiusura', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica', 'giorni', 'pranzo', 'cena', 'persona'];
const DAYS = 'lun(?:edi|edì)?|mar(?:tedi|tedì)?|mer(?:coledi|coledì)?|gio(?:vedi|vedì)?|ven(?:erdi|erdì)?|sab(?:ato)?|dom(?:enica)?';
const TIME = /\b\d{1,2}(?:[:.]\d{2})?\s*(?:-|–|—|alle|fino alle|\/)\s*\d{1,2}(?:[:.]\d{2})?\b/;
const plain = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const SPOKEN_AT = /\s*\b(?:chiocciola|at)\b\s*/gi;

const KEY_START = /\b(?:tel\.?|telefono|cell\.?|cellulare|whatsapp|chiamate(?:ci)?|instagram|insta|ig|facebook|fb|coperto|il coperto|orari(?:o)?(?: nuovi| di apertura)?|siamo aperti|apriamo)\b/gi;
function clauses(line) {
  // Una riga può contenere più informazioni: «aperti 12-14:30, chiusi il martedì. Telefono …, Instagram … e su Facebook …».
  const out = [];
  for (const sentence of line.split(/(?<=[.;!?])\s+(?=[A-ZÀ-Ýa-z])/)) {
    // La stessa parola ripetuta («Coperto: non c'è coperto») non apre una nuova informazione.
    const keys = [...sentence.matchAll(KEY_START)].filter((m, k, a) => !k || (m.index - a[k - 1].index > 3 && m[0].toLowerCase() !== a[k - 1][0].toLowerCase()));
    const starts = keys.map((m) => m.index);
    if (!starts.length) { out.push(sentence); continue; }
    if (starts[0] > 0) out.push(sentence.slice(0, starts[0]));
    starts.forEach((start, k) => {
      const part = sentence.slice(start, starts[k + 1] ?? sentence.length);
      // «Telefono e WhatsApp: 333 …»: un numero solo per tutte e due, la parte vuota resta attaccata.
      if (k && /^(?:tel\.?|telefono|cell\.?|cellulare)\s*(?:e|o|\/|,)?\s*$/i.test(out[out.length - 1] || '')) out[out.length - 1] += part;
      else out.push(part);
    });
  }
  return out.map((c) => c.replace(/^[\s,;]+|[\s,;]+$/g, '').replace(/\s+(?:oppure|e|o|e su|su|seguiteci su|o su)$/i, '').trim()).filter(Boolean);
}

function phoneIn(text) {
  const t = plain(text);
  const keyword = /\b(?:tel|telefono|telefonare|cell|cellulare|numero|whatsapp|chiamare|chiamateci|prenotazioni)\b/.test(t);
  const found = [...String(text).matchAll(/(?:\+|00)?\d[\d\s./-]{4,18}\d/g)].map((m) => m[0].trim())
    .filter((n) => { const digits = n.replace(/\D/g, ''); return digits.length >= 6 && digits.length <= 13 && !TIME.test(n) && !/^\d{1,2}[:.]\d{2}/.test(n); });
  const italian = found.filter((n) => /^(?:\+39|0039)?\s*(?:0\d|3\d)/.test(n.replace(/[^\d+]/g, '')));
  if (!found.length || (!keyword && !italian.length)) return null;
  const list = [...new Set((keyword ? found : italian).map((n) => n.replace(/[./-]/g, ' ').replace(/\s+/g, ' ').replace(/^0039/, '+39')))];
  if (list.length > 1) return { doubt: `Ho trovato più numeri (${list.join(', ')}): quale metto nel menu?` };
  return { value: list[0] };
}

// Link per lasciare una recensione (Google, TripAdvisor…): va nel pulsante «Lascia una recensione» del Premium.
function reviewIn(text) {
  const t = String(text);
  const url = t.match(/https?:\/\/[^\s"<>«»]+/i);
  if (!url || !/recension|review|tripadvisor|g\.page\/r\//i.test(t)) return null;
  const link = url[0].replace(/[.,;)»]+$/, '').replace(/^http:/i, 'https:');
  return { value: link };
}

function instagramIn(text) {
  const spokenAt = /\bchiocciola\b/i.test(text);
  const t = String(text).replace(SPOKEN_AT, ' @');
  if (spokenAt) {
    const spoken = (t.split('@')[1] || '').replace(/\s+punto\s+/gi, '.').replace(/\s+(?:trattino basso|underscore)\s+/gi, '_').replace(/\s+(?:al|del|per il|sul)\s+(?:menu|locale)\b.*$/i, '');
    const words = spoken.trim().split(/\s+/).slice(0, 3).filter((w) => /^[A-Za-z0-9._]+$/.test(w));
    const handle = words.join('').toLowerCase();
    return handle.length >= 3 ? { value: handle, doubt: `Ho capito Instagram @${handle}: è giusto?` } : { doubt: 'Non ho capito l’account Instagram: scrivimelo.' };
  }
  const url = t.match(/instagram\.com\/([A-Za-z0-9._]{2,30})/i);
  if (url) return { value: url[1] };
  const key = /\b(?:instagram|insta|ig)\b/i.exec(t);
  if (!key) return null;
  const after = t.slice(key.index + key[0].length, key.index + key[0].length + 60);
  const at = after.match(/@([A-Za-z0-9._]{2,30})/) || t.match(/@([A-Za-z0-9._]{2,30})(?![A-Za-z0-9._]*@|\.[a-z]{2,4}\b)/);
  if (at) return { value: at[1].replace(/\.$/, '') };
  const word = after.match(/^\s*(?:e|è|:|=|ci trovate come|come|siamo|si chiama|account|profilo)?\s*([A-Za-z0-9._]{3,30})\s*[.,]?\s*$/i);
  if (word && !/^(?:il|la|lo|di|del|nostro|nostra)$/i.test(word[1])) return { value: word[1], check: `scritto senza @` };
  const spoken = after.match(/^\s*(?:e|è|:)?\s*((?:[A-Za-z0-9]+\s+){1,3}[A-Za-z0-9]+)\s*[.,]?\s*$/);
  if (spoken) return { doubt: `Instagram detto a parole («${spoken[1]}»): dimmi l’account esatto.` };
  return { doubt: 'Il locale cita Instagram ma non scrive l’account: chiedilo.' };
}

function facebookIn(text) {
  const t = String(text);
  const url = t.match(/(?:https?:\/\/)?(?:www\.|m\.)?(?:facebook|fb)\.com\/[^\s,;]+/i);
  if (url) return { value: url[0].startsWith('http') ? url[0].replace(/[.)]+$/, '') : `https://${url[0].replace(/[.)]+$/, '')}` };
  const key = /\b(?:facebook|fb)\b/i.exec(t);
  if (!key) return null;
  const after = t.slice(key.index + key[0].length).trim().replace(/^\s*(?:e|è|:|=|come|ci trovate come|siamo|pagina|la pagina|si chiama)\s*/i, '').replace(/^\s*(?:è|:)\s*/, '').trim();
  const at = after.match(/^@?([A-Za-z0-9.]{3,50})\s*[.,]?\s*$/);
  if (at) return { value: at[1] };
  const name = after.match(/^[«"“']?([A-ZÀ-Ý0-9][^.;!?«»"“”]{2,60}?)[»"”']?\s*[.,]?\s*$/);
  if (name) return { value: name[1].trim(), check: 'indicata col nome: il menu apre la ricerca di questa pagina; se hai l’indirizzo esatto è meglio' };
  return { doubt: 'Il locale cita Facebook ma non scrive la pagina: chiedila.' };
}

// Indirizzo scritto nel testo: «a Gorizia, in via Rastello 12» oppure «Via Rastello 12, 34170 Gorizia».
const STREET = /\b([Vv]iale|[Vv]ia|[Pp]iazzale|[Pp]iazza|[Cc]orso|[Bb]orgo|[Ll]argo|[Vv]icolo|[Ss]trada|[Cc]ontrada|[Rr]iva|[Cc]alle)\s+((?:[A-ZÀ-Ý0-9][\p{L}'’.]*|d[aei]l?l?[aeoi]?['’]?|d[ei]|del|della|dei|degli|delle|san|santa)(?:\s+(?:[A-ZÀ-Ý0-9][\p{L}'’.]*|d[aei]l?l?[aeoi]?['’]?|d[ei]|del|della|dei|degli|delle|san|santa)){0,4}?)\s*,?\s*(?:n\.?\s*)?(\d{1,4}(?:\/?[a-zA-Z])?)\b/u;
const CITY = "([A-ZÀ-Ý][\\p{L}'’]+(?:\\s+(?:[A-ZÀ-Ý][\\p{L}'’]+|d[ie]l?|sul|al)){0,3})";
function addressIn(text) {
  const t = String(text);
  if (!/\b(?:via|viale|piazza|piazzale|corso|borgo|largo|vicolo|strada|contrada|riva|calle|indirizzo)\b/i.test(t)) return null;
  const st = STREET.exec(t);
  if (!st || !/(?:^|\s)[A-ZÀ-Ý]/.test(st[2])) return null;
  const street = `${st[1].charAt(0).toUpperCase()}${st[1].slice(1).toLowerCase()} ${st[2]} ${st[3]}`;
  const after = t.slice(st.index + st[0].length);
  const before = t.slice(0, st.index);
  const cityAfter = new RegExp(`^(?:\\s*[,–-]\\s*(?:\\d{5}\\s+)?|\\s+(?:a|ad)\\s+)${CITY}`, 'u').exec(after);
  const cityBefore = new RegExp(`\\b(?:a|ad|in)\\s+${CITY}\\s*,?\\s*(?:in\\s+|nella\\s+|sulla\\s+)?$`, 'u').exec(before);
  const city = (cityAfter || cityBefore)?.[1]?.replace(/\s+(?:d[ie]l?|sul|al)$/, '');
  return city ? { value: `${street}, ${city}` } : { value: street, check: 'senza città: aggiungila se serve' };
}

export function coverIn(text) {
  const t = plain(text);
  if (!/\bcoperto\b/.test(t)) return null;
  // «gratis» subito dopo «coperto» nega il coperto; «il coperto 2 euro, bambini gratis» no:
  // lì gratis è dei bambini (precisazione riferita sotto), l'importo resta quello scritto.
  if (/\b(?:non|niente|senza|togli\w*|toglie\w*|rimuov\w*|elimin\w*|nessun)\b[^.]{0,30}\bcoperto\b|\bcoperto\b\s*(?:e|:|=|-|—)?\s*(?:gratis|gratuito|non c'e|non ce)\b/.test(t)) return { doubt: 'Frase sul coperto negativa o da togliere: decidi tu.' };
  // Numeri che non sono importi: età («sotto i 6 anni»), persone, ore.
  const notMoney = /^\s*(?:anni|anno|mesi|persone|ore|tavol)/;
  const amounts = [...t.matchAll(/(\d{1,2})(?:[,.](\d{1,2}))?\s*(?:€|euro|eur)?/g)].filter((m) => !/\d[:.]\d{2}\s*[-–]/.test(t.slice(m.index, m.index + 8))
    && (/(?:€|euro|eur)/.test(m[0]) || !notMoney.test(t.slice(m.index + m[0].length))));
  if (!amounts.length && /\b(?:non\s+(?:lo\s+|la\s+)?(?:facciamo|applichiamo|prevediamo|c['’]è|abbiamo|paghiamo|si paga)|senza\s+coperto|niente\s+coperto|nessun\s+coperto|coperto\s+(?:gratuito|gratis|non previsto))\b/.test(t)) return { doubt: 'Il locale scrive che non fa pagare il coperto: non ho inserito nulla.' };
  if (amounts.length !== 1) return amounts.length ? { doubt: 'Più importi nella frase sul coperto: quale è giusto?' } : { doubt: 'Coperto citato senza importo: chiedilo al locale.' };
  const [, euro, cents = ''] = amounts[0];
  const value = `${Number(euro)},${cents.padEnd(2, '0')}`;
  // Precisazioni del cliente (esenzioni, servizio): il campo coperto accetta solo l'importo, la precisazione va riferita a Riccardo.
  const remark = /\b(?:bambin\w*|ragazz\w*|under|sotto i\s+\d+|esent\w*|gratis|gratuit\w*|non lo pagano|non pagano|servizio\s+(?:compreso|incluso))/.test(t)
    ? `Il cliente precisa sul coperto: «${String(text).trim().replace(/\s+/g, ' ').slice(0, 160)}». Nel menu c’è solo l’importo: se vuoi mostrare la precisazione, scrivila nelle note del menu.` : '';
  if (Number(value.replace(',', '.')) > 10 || Number(value.replace(',', '.')) <= 0) return { value, doubt: `Coperto di ${value} €: importo insolito, confermalo.` };
  return { value, ...(remark ? { remark } : {}) };
}

function hoursIn(text) {
  const t = plain(text);
  const timeLike = TIME.test(t) || /\bdalle\s+\d{1,2}/.test(t);
  const daysLike = new RegExp(`\\b(?:${DAYS})\\b|tutti i giorni|ogni giorno|feriali|festivi|weekend`).test(t);
  const hoursWord = /\b(?:orari|orario|aperti|aperto|apertura|apriamo|chiusi|chiuso|chiusura|chiudiamo|pranzo|cena)\b/.test(t);
  // Anche «chiudiamo il lunedì da gennaio, questo lunedì aperti»: chiusura settimanale senza
  // fasce orarie. Il valore resta la frase com'è scritta, eccezione compresa: nessun orario inventato.
  if (!(timeLike && (hoursWord || daysLike)) && !(hoursWord && daysLike && /\bchi(?:us|ud)\w*/.test(t))) return null;
  let value = String(text).replace(/^\s*(?:siamo\s+)?(?:aperti|apriamo|(?:i\s+|gli\s+)?(?:nuovi\s+)?orari(?:o)?(?: nuovi| di apertura)?(?:\s+(?:sono|diventano|cambiano in))?)\s*[:\-–]?\s*/i, '').replace(/^\s*(?:i nostri orari sono|gli orari sono|l'orario è)\s*/i, '').replace(/[.;]\s*$/, '').trim();
  value = value.charAt(0).toUpperCase() + value.slice(1);
  return { value };
}

/**
 * @param {string} sourceText testo dell'email o frase detta a voce
 * @returns {{ found: Record<string, {value?: string, doubt?: string, line: number, source: string, fixed: boolean}> }}
 */
export function extractVenueInfo(sourceText, { protectedWords = [] } = {}) {
  const found = {};
  const guard = new Set(protectedWords.map(plain));
  // Righe spezzate dall'a capo automatico dell'email: si riuniscono le frasi (la riga indicata resta la prima).
  const rawLines = String(sourceText || '').split(/\r?\n/), lines = [], lineNo = [];
  rawLines.forEach((raw, i) => {
    const prev = lines.length - 1, t = raw.trim();
    if (prev >= 0 && t && lines[prev].trim().length > 45 && !/[.!?:]$/.test(lines[prev].trim()) && /^[a-zà-ÿ0-9]/.test(t)) { lines[prev] = `${lines[prev].trim()} ${t}`; return; }
    lines.push(raw); lineNo.push(i + 1);
  });
  const hours = [];
  lines.forEach((raw, k) => {
    const index = lineNo[k] - 1;
    const original = raw.trim().replace(/^[-•*]\s*/, '');
    // Righe «[da verificare] …» della lettura di una foto: sono dubbi su piatti, mai informazioni del locale.
    if (!original || /^>/.test(original) || /^\[da verificare\]/i.test(original)) return;
    const line = fixTypos(original, VOCAB, guard);
    const before = new Set(original.toLowerCase().match(/[a-zà-ÿ]+/g) || []);
    const corrected = new Set((line.toLowerCase().match(/[a-zà-ÿ]+/g) || []).filter((w) => !before.has(w)));
    for (const clause of clauses(line)) {
      const fixed = (clause.toLowerCase().match(/[a-zà-ÿ]+/g) || []).some((w) => corrected.has(w));
      const put = (field, result) => {
        if (!result || found[field]?.value && !result.doubt) { if (result && found[field] && found[field].value !== result.value && field !== 'orari') found[field] = { doubt: `Due valori diversi per ${field} («${found[field].value}» e «${result.value}»): quale tengo?`, line: index + 1, source: original, fixed }; return; }
        found[field] = { ...result, line: index + 1, source: original, fixed, clause };
      };
      // Chiusura per ferie («ad agosto chiudiamo due settimane»): non è un orario settimanale, non va nel campo orari.
      if (FERIE.test(plain(clause)) && !/\b(?:aperti|apriamo)\b.*\d{1,2}[:.]\d{2}/.test(plain(clause))) {
        const undecided = /\b(?:non\s+(?:sono\s+|è\s+|e\s+)?(?:ancora\s+)?(?:decis|stabilit|defin)\w*|da (?:decidere|definire|stabilire))\b/.test(plain(clause));
        found.ferie = { doubt: `Chiusura per ferie scritta dal locale («${clause.trim().replace(/\.$/, '')}»): non è un orario settimanale, non l’ho inserita nel menu. ${undecided ? 'Le date non sono decise: chiedile al cliente prima di mostrarla.' : 'Se vuoi mostrarla, scrivila tu nelle note del menu.'}`, line: index + 1, source: original, fixed: false, clause };
        continue;
      }
      if (/\bcoperto\b/i.test(clause)) { put('coperto', coverIn(clause)); continue; }
      const rv = reviewIn(clause); if (rv) { put('recensioni', rv); continue; }
      const fb = facebookIn(clause); if (fb) { put('facebook', fb); continue; }
      const ig = instagramIn(clause); if (ig) { put('instagram', ig); continue; }
      const hr = hoursIn(clause);
      const ph = phoneIn(hr ? clause.replace(new RegExp(TIME.source, 'g'), ' ') : clause);
      if (hr) hours.push({ ...hr, line: index + 1, source: original, fixed, clause });
      if (ph && (!hr || /\b(?:tel|telefono|cell|cellulare|numero|whatsapp|chiamate)\b/i.test(clause))) {
        // «WhatsApp: …» è il numero del pulsante «Prenota su WhatsApp», non un secondo telefono.
        const wa = /\bwhats\s?app\b/i.test(clause);
        if (wa) put('whatsapp', ph);
        if (!wa || /\b(?:tel|telefono|cell|cellulare|chiamate)\b/i.test(clause)) put('telefono', ph);
      }
    }
  });
  if (!found.indirizzo) for (const [k, raw] of lines.entries()) {
    if (/^>/.test(raw.trim())) continue;
    const ad = addressIn(raw);
    if (ad) { found.indirizzo = { ...ad, line: lineNo[k], source: raw.trim(), fixed: false, clause: null }; break; }
  }
  if (hours.length) {
    // orari: refuso segnalato se una delle parti è stata corretta
    const sameBlock = hours.every((h, i) => !i || h.line - hours[i - 1].line <= 2);
    // Orari riscritti in modo ordinato (italiano e inglese) quando giorni e fasce sono chiari; altrimenti restano come scritti.
    const written = hours.map((h) => h.value).join(', ');
    // Eccezione o decorrenza («questo lunedì aperti», «da gennaio»): la riscrittura ordinata le
    // perderebbe e contraddirebbe il cliente. In quel caso gli orari restano come scritti.
    const qualified = /\bquest[oa]\s+(?:lunedi|martedi|mercoledi|giovedi|venerdi|sabato|domenica)\b|\beccezion\w*\b|\bda\s+(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre|domani)\b|\bdal\s+\d{1,2}\s+(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\b/.test(plain(written));
    const tidy = sameBlock && !qualified ? normalizeHours({ text: written }) : null;
    found.orari = sameBlock
      ? { value: tidy ? tidy.it : written.slice(0, 200), ...(tidy ? { en: tidy.en } : {}), clauses: hours.map((h) => h.clause), line: hours[0].line, source: hours.map((h) => h.source).filter((s, i, a) => a.indexOf(s) === i).join(' / '), fixed: hours.some((h) => h.fixed) }
      : { doubt: `Orari scritti in punti diversi dell’email (righe ${hours.map((h) => h.line).join(', ')}): controllali tu.`, line: hours[0].line, source: hours[0].source, fixed: false };
  }
  return { found };
}

/** Il testo senza le parti già lette come informazioni del locale (per non confonderle con i piatti). */
export function withoutVenueInfo(sourceText, info) {
  const parts = Object.values(info.found || {}).filter((f) => f.value && !f.doubt).flatMap((f) => f.clauses || [f.clause]).filter(Boolean);
  return String(sourceText || '').split(/\r?\n/).map((raw) => {
    let line = fixTypos(raw, VOCAB);
    for (const part of parts) line = line.replace(part, ' ');
    line = line.replace(/\s*[,;]\s*(?=[,;.]|$)/g, '').replace(/\s{2,}/g, ' ').trim();
    return /[A-Za-zÀ-ÿ]{3}/.test(line) ? line : '';
  }).join('\n');
}

const FERIE = new RegExp(`\\bferie\\b|\\bchiusura\\s+(?:estiva|invernale|annuale|per ferie)\\b|\\b(?:ad|in|a|per|durante)\\s+(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\\b.*\\bchi(?:us|ud)\\w*|\\bchi(?:us|ud)\\w*.*\\b(?:ad|in|a|per|durante)\\s+(?:gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\\b`);
export const INFO_LABELS = { ferie: 'Chiusura per ferie', coperto: 'Coperto', telefono: 'Telefono', whatsapp: 'WhatsApp', recensioni: 'Link recensioni', orari: 'Orari', instagram: 'Instagram', facebook: 'Facebook', indirizzo: 'Indirizzo' };
const PREMIUM_BUTTONS = new Set(['whatsapp', 'recensioni']);
const show = (field, value) => (field === 'coperto' ? `${value} €` : field === 'instagram' ? `@${value}` : value);

/**
 * Applica al menu solo i valori sicuri e diversi da quelli già presenti.
 * @returns {{ menu, applied: Array, doubts: Array, provenance: Array, warnings: string[] }}
 */
export function applyVenueInfo(menu, info, { source = 'testo ricevuto', overwrite = false } = {}) {
  const next = { ...menu }, applied = [], doubts = [], provenance = [], warnings = [];
  const premium = menu.premium && typeof menu.premium === 'object' && !Array.isArray(menu.premium);
  for (const [rawField, entry] of Object.entries(info.found || {})) {
    let field = rawField;
    if (entry.doubt || !entry.value) { doubts.push({ field, ...entry }); continue; }
    // WhatsApp e recensioni sono pulsanti del Premium. Nello Standard il numero WhatsApp vale come telefono
    // solo se il locale non ne ha scritto un altro; il link delle recensioni resta fuori.
    const button = PREMIUM_BUTTONS.has(field);
    if (button && !premium) {
      if (field === 'whatsapp' && !info.found.telefono && !menu.telefono) field = 'telefono';
      else { warnings.push(`${INFO_LABELS[field]} «${entry.value}» (riga ${entry.line}): c’è solo nel menu Premium, non l’ho inserito.`); continue; }
    }
    const inPremium = PREMIUM_BUTTONS.has(field);
    const current = field === 'orari' ? (typeof menu.orari === 'object' ? menu.orari?.it : menu.orari) : inPremium ? menu.premium[field] : menu[field];
    if (String(current || '') === entry.value) continue;
    if (current && !overwrite) { doubts.push({ field, ...entry, doubt: `${INFO_LABELS[field]}: nel menu c’è «${current}», nel testo «${entry.value}». Quale tengo?` }); continue; }
    if (inPremium) next.premium = { ...(next.premium || {}), [field]: entry.value };
    else next[field] = field === 'orari' ? { it: entry.value, ...(entry.en ? { en: entry.en } : {}) } : entry.value;
    applied.push({ field, value: entry.value, before: current || null, line: entry.line, source: entry.source, fixed: entry.fixed, check: entry.check || null, ...(entry.remark ? { remark: entry.remark } : {}) });
    provenance.push({ path: field === 'orari' ? 'orari.it' : inPremium ? `premium.${field}` : field, source: entry.line ? `riga ${entry.line}` : source, value: entry.value, status: 'confermato' });
    if (field === 'orari' && entry.en) provenance.push({ path: 'orari.en', source: 'Orari italiani riscritti in inglese da Jarvis (nessuna traduzione automatica)', value: entry.en, status: 'confermato' });
  }
  if (applied.length) warnings.push(`Inseriti dal testo: ${applied.map((a) => `${INFO_LABELS[a.field]} ${show(a.field, a.value)}${a.before ? ` (prima «${a.before}»)` : ''}${a.line ? ` (riga ${a.line})` : ''}${a.fixed ? ' — corretto un refuso, controlla' : ''}${a.check ? ` — ${a.check}` : ''}`).join('; ')}.`);
  for (const d of doubts) warnings.push(`Da confermare — ${INFO_LABELS[d.field]}: ${d.doubt}`);
  return { menu: next, applied, doubts, provenance, warnings };
}
