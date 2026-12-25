import { seal, readSealedSetting } from '../../_lib/sealed.js';
import { assistExtraction } from '../../_lib/assist.js';
import { applyMenuChanges } from '../../_lib/changes.js';
import { prepareBaseUpdate, prepareUpdate } from '../../_lib/update.js';
import { GEMINI_PREFERRED, PHOTO_TYPES, readMenuPdf, readMenuPhoto } from '../../_lib/vision.js';
import { linkMailFiles, receiveMailFiles } from '../../_lib/mail-files.js';
import { deletionPlan, deletionStatements, isTestClient } from '../../_lib/delete-request.js';
import { shrinkPhoto } from '../../_lib/shrink.js';
import { MEDIA_KINDS, PUBLIC_EXT, applyMedia, classifyPhoto, isMenuPhotoKind, parseLabel, proposeTargets, publicImageOk, reapplyConfirmed, removeMedia, repairBrokenPhotos, resolveTarget, targetLabel } from '../../_lib/media.js';
import { speak, transcribe } from '../../_lib/voice.js';
import { ensureLiveAgent, liveSignedUrl } from '../../_lib/phone.js';
import { normalizePhone } from '../../_lib/phone-number.js';
import { OWNER_REVIEW } from '../../_lib/missions.js';
import { depublishMenu, readCurrentMenu } from '../../_lib/github-live.js';
import { isSameOriginWrite, verifyOwner } from '../../_lib/auth.js';
import { DEFAULT_SECTION, extractMenuFromText, slugify, validateMenu, venueFromSource } from '../../_lib/menu.js';
import { integrations } from '../../_lib/integrations.js';
import { reviewIssues, EVIDENCE_LABELS } from '../../_lib/editorial.js';
import { runPrivateIntegrationAction } from '../../_lib/operations.js';
import { sendOwnerNotification, OWNER_NOTIFICATION_RECIPIENT } from '../../_lib/owner-notifications.js';
import { purgePublishedEmail } from '../../_lib/email-retention.js';
import { resolveCategory, draftBlocker, PLAN_RULES } from '../../_lib/service-rules.js';
import { TRANSLATION_LANGS, translateMenu, translationEntries, translationSummary } from '../../_lib/translate.js';
import { allExtras, applyExtras, proposeSourceExtras } from '../../_lib/extras.js';
import { prepareEmailSource } from '../../_lib/email-text.js';
import { autopilotMessage, autopilotPreview, classifyRequest } from '../../_lib/autopilot.js';
import { MAX_ROUNDS, MAX_TRIES, PREP_KEY, PREP_STEPS, enrollPrep, nextStep, parsePrep } from '../../_lib/autoprep.js';
import { VISIT_CALM_MS, visitKey } from '../../_lib/visit.js';
import { AGENDA_KEY, parseStored as parseAgenda } from '../../_lib/agenda.js';
import { understandClientRequest } from '../../_lib/request-ai.js';
import { BOTTLE_QUEUE, createMissions } from '../../_lib/missions.js';
import { spokenText, telegramCapture } from '../../_lib/cr-chat.js';
import { GLASSES_FEED, GLASSES_KEY, GLASSES_LAST, feedAfter, glassesButtons, glassesText } from '../../_lib/glasses.js';
import { previewCard } from '../../_lib/menu-diff.js';
import { pickButton } from '../../_lib/short-reply.js';
import { noteStatement } from '../../_lib/memory.js';
import { THEMES, proposeTheme, themeFromText } from '../../_lib/themes.js';
import { dropRepeatedPages, notesSummary, reviewNotes, structureNotes } from '../../_lib/notes.js';
import { briefLines, briefNotes, creativeBrief, premiumDirections, storyFromSource } from '../../_lib/premium.js';
import { SCHEDE_AUTO_SOURCE, applySchede, proposeSchede } from '../../_lib/premium-schede.js';
import { CANTINA_SOURCE, PER_ROUND as BOTTLES_PER_ROUND, blanchProducers, findBottle, parseSourceNote, producerMatch, slotFrequencies, sourceNote, winesWithoutPhoto } from '../../_lib/bottle-search.js';
import { menuSlots } from '../../_lib/media.js';
import { isBlanchBottleSection, isBlanchSlug } from '../../_lib/blanch.js';
import { applyVenueInfo, extractVenueInfo } from '../../_lib/venue-info.js';
import { labelPhotoSections } from '../../_lib/photo-sections.js';
import { applyPriceCorrections } from '../../_lib/corrections.js';
import { applyOps as applyDraftOps, editLogKey, replayableOps } from '../../_lib/draft-edit.js';
async function draftNotes(db, requestId) {
  try { return parseList((await getOne(db, 'SELECT review_notes_json AS n FROM drafts WHERE request_id=? ORDER BY created_at DESC LIMIT 1', requestId))?.n); }
  catch { return []; }
}
import { getMe, randomToken, sameSecret, sendDocument, sendPhoto, sendTelegram, sendVoice, setWebhook, telegramReady } from '../../_lib/telegram.js';
import { ACTIVATIONS, approvalEvidence, approvalState, assessReply, previewEmail, previewUrl, proposeReplyChanges, referenceCode, sha256Hex } from '../../_lib/approvals.js';
import { deployInfo } from '../../_lib/deploy-info.js';

// Nome pubblico del bot (serve solo a «Apri Telegram» nella Control Room): letto una volta e ricordato.
async function botUsername(db, env) {
  if (!telegramReady(env)) return '';
  try {
    const cached = await missions.setting(db, 'telegram_bot_username');
    if (cached) return String(cached);
    const username = (await getMe(env))?.result?.username;
    if (username && /^[A-Za-z0-9_]{3,64}$/.test(username)) { await missions.putSetting(db, 'telegram_bot_username', username); return username; }
  } catch { /* non blocca lo stato */ }
  return '';
}
const headers = { 'Cache-Control': 'private, no-store', 'Content-Type': 'application/json; charset=utf-8' };
const answer = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });
const failure = (status, message) => answer({ error: message }, status);
const now = () => new Date().toISOString();
const uid = () => crypto.randomUUID();
const clean = (value, limit, label, required = true) => {
  if (typeof value !== 'string' || (required && !value.trim()) || value.length > limit)
    throw Object.assign(new Error(`${label}: testo non valido o troppo lungo.`), { status: 422 });
  return value.trim();
};
const identifier = (value) => clean(value, 80, 'Identificativo');
const plans = new Set(['standard', 'annuale', 'premium', 'da_definire']);
const kinds = new Set(['nuovo', 'aggiornamento', 'prezzo', 'traduzione', 'qr', 'commerciale', 'altro']);
const channels = new Set(['manuale', 'email', 'whatsapp', 'telefono', 'instagram', 'altro']);
const statuses = new Set(['nuova', 'materiale_ricevuto', 'in_analisi', 'dati_da_confermare', 'bozza_pronta', 'in_revisione', 'in_attesa', 'archiviata', 'chiusa']);
const optional = (value, limit, label) => value == null || value === '' ? null : clean(value, limit, label);
const optionalDate = (value) => {
  if (value == null || value === '') return null;
  assert(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value) && !Number.isNaN(Date.parse(value)), 'Data non valida.');
  return value;
};
const optionalMenuUrl = (value) => {
  if (!value) return null;
  let url;
  try { url = new URL(value); } catch { assert(false, 'URL menù non valido.'); }
  assert(url.protocol === 'https:' && ['renmenu.com', 'renmenu.pages.dev', 'rua56.github.io'].includes(url.hostname), 'URL menù non autorizzato.');
  return url.href;
};
const assert = (condition, message, status = 422) => {
  if (!condition) throw Object.assign(new Error(message), { status });
};
const getOne = (db, sql, ...params) => db.prepare(sql).bind(...params).first();
const rows = async (db, sql, ...params) => (await db.prepare(sql).bind(...params).all()).results || [];
async function auditedBatch(db, writes, event, summary, requestId = null, guard = null) {
  const id = uid(), stamp = now();
  const auditSql = guard
    ? `INSERT INTO audit_events (id,request_id,action,summary,actor,created_at) SELECT ?,?,?,?,?,? WHERE EXISTS (${guard.sql})`
    : 'INSERT INTO audit_events (id,request_id,action,summary,actor,created_at) VALUES (?,?,?,?,?,?)';
  const audit = db.prepare(auditSql).bind(id, requestId, event, summary.slice(0, 240), db.actor || 'owner', stamp, ...(guard?.args || []));
  const statements = [...writes, audit];
  if (requestId) statements.push(db.prepare('UPDATE requests SET last_action_at=? WHERE id=? AND EXISTS (SELECT 1 FROM audit_events WHERE id=?)').bind(stamp, requestId, id));
  // D1.batch executes within one transaction: an audit failure rolls the business write back.
  const results = await db.batch(statements);
  assert(results[writes.length].meta.changes === 1, 'Operazione concorrente: nessun audit registrato. Ricarica.', 409);
  return results.slice(0, writes.length);
}
const checksDefault = () => ({ prices: false, allergens: false, languages: false, clientApproval: false });

const REQUESTS_SQL = 'SELECT id,client_id AS clientId,subject,source_channel AS sourceChannel,source_text AS sourceText,kind,status,plan,contact_name AS contactName,contact_role AS contactRole,contact_info AS contactInfo,internal_notes AS internalNotes,menu_id AS menuId,public_url AS publicUrl,next_step AS nextStep,follow_up_at AS followUpAt,last_action_at AS lastActionAt,revision,created_at AS createdAt,updated_at AS updatedAt FROM requests ORDER BY created_at DESC LIMIT 500';
// Fallback finche la migrazione 0004 (colonna category) non e applicata allo staging D1.
async function requestRows(db) {
  try { return await rows(db, REQUESTS_SQL.replace('kind,status,plan,', 'kind,category,status,plan,')); }
  catch (error) {
    if (!/no such column/i.test(String(error?.message))) throw error;
    return (await rows(db, REQUESTS_SQL)).map((request) => ({ ...request, category: null }));
  }
}
// Un nuovo menu non può riusare l'identificativo (URL/QR) di un'altra bozza o di un altro cliente:
// una pubblicazione reale sovrascriverebbe il menu di un altro locale.
async function assertSlugFree(db, slug, requestId, clientId) {
  const draft = await getOne(db, "SELECT d.slug, c.name AS clientName FROM drafts d JOIN requests r ON r.id=d.request_id JOIN clients c ON c.id=r.client_id WHERE d.slug=? AND d.request_id<>? AND r.status<>'archiviata' LIMIT 1", slug, requestId); // le prove archiviate (mai pubblicate) non bloccano il nome
  const client = await getOne(db, 'SELECT name FROM clients WHERE menu_id=? AND id<>? LIMIT 1', slug, clientId || '');
  const owner = draft?.clientName || client?.name;
  assert(!owner, `Identificativo «${slug}» già usato da «${owner}»: un nuovo menu sovrascriverebbe quel locale. Imposta nella pratica un Menu ID diverso, poi salva e genera.`, 409);
}
// Fallback finché la migrazione 0006 non è applicata: nessuna approvazione registrata.
async function approvalRows(db) {
  try { return await rows(db, 'SELECT * FROM publication_approvals ORDER BY updated_at DESC LIMIT 500'); }
  catch (error) { if (/no such table/i.test(String(error?.message))) return []; throw error; }
}
const valueAt = (menu, path) => String(path).split('.').reduce((node, key) => (node == null ? undefined : node[key]), menu);
export function keepProvenance(entries, menu) {
  const same = (entry) => entry && typeof entry.path === 'string' && valueAt(menu, entry.path) !== undefined
    && String(valueAt(menu, entry.path)) === String(entry.value);
  const kept = entries.filter(same);
  // Un prezzo resta attestato solo se allo stesso posto c'è ancora lo stesso piatto:
  // piatti spostati o rinominati perdono tutte le loro fonti.
  const itemOf = (path) => /^(sezioni\.\d+\.voci\.\d+)\./.exec(path)?.[1];
  const namedItems = new Set(entries.filter((entry) => /\.nome\.it$/.test(entry?.path || '') && itemOf(entry.path)).map((entry) => itemOf(entry.path)));
  const keptNames = new Set(kept.filter((entry) => /\.nome\.it$/.test(entry.path) && itemOf(entry.path)).map((entry) => itemOf(entry.path)));
  return kept.filter((entry) => { const item = itemOf(entry.path); return !item || !namedItems.has(item) || keptNames.has(item); });
}
const INTERNAL_CHECKS = ['prices', 'allergens', 'languages'];
// Revisione interna (passaggio 1): tutte le regole editoriali tranne il consenso del cliente,
// che ha un percorso proprio (anteprima → risposta → conferma di Riccardo).
const internalIssues = (menu, checks, plan) => reviewIssues(menu,
  { ...checks, clientApproval: true, clientApprovalEvidence: 'Percorso di approvazione del cliente separato.' }, plan).issues;
async function approvalFor(db, draft, requestKind) {
  const approval = await getOne(db, 'SELECT * FROM publication_approvals WHERE draft_id=?', draft.id);
  return { approval, ...approvalState(approval, await sha256Hex(draft.menu_json), requestKind) };
}
const autoTranslationReady = (env) => typeof env?.AI?.run === 'function' && String(env?.TRANSLATION_PROVIDER || 'workers_ai') !== 'disabled';
const parseCreative = (json) => { try { const value = JSON.parse(json || 'null'); return value && typeof value === 'object' ? value : null; } catch { return null; } };
const DRAFTS_SQL = 'SELECT id,request_id AS requestId,slug,menu_json AS menuJson,status,checks_json AS checksJson,revision,created_at AS createdAt,updated_at AS updatedAt FROM drafts ORDER BY created_at DESC LIMIT 500';
// Fallback finche la migrazione 0005 (colonna provenance_json) non e applicata allo staging D1.
async function draftRows(db) {
  try { return await rows(db, DRAFTS_SQL.replace('checks_json AS checksJson,', 'checks_json AS checksJson,provenance_json AS provenanceJson,review_notes_json AS reviewNotesJson,creative_json AS creativeJson,')); }
  catch (error) {
    if (!/no such column/i.test(String(error?.message))) throw error;
    try { return await rows(db, DRAFTS_SQL.replace('checks_json AS checksJson,', 'checks_json AS checksJson,provenance_json AS provenanceJson,review_notes_json AS reviewNotesJson,')); }
    catch (inner) {
      if (!/no such column/i.test(String(inner?.message))) throw inner;
      return rows(db, DRAFTS_SQL);
    }
  }
}
const parseList = (json) => { try { const value = JSON.parse(json || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };
// Autopilota: richieste nuove (email e WhatsApp), mai toccate da Riccardo né da Jarvis. Le azioni passano
// dalle stesse operazioni dell'interfaccia (stessi controlli), con «jarvis» come autore nel registro.
// WhatsApp arriva a pezzi (un messaggio dopo l'altro sulla stessa pratica): Jarvis aspetta 3 minuti di calma.
// Solo le pratiche WhatsApp arrivate da oggi: quelle di prova già in archivio non diventano avvisi.
const WHATSAPP_CALM_MS = 3 * 60_000;
const AUTOPILOT_SQL = `SELECT r.*, c.menu_id AS client_menu_id, c.name AS client_name FROM requests r JOIN clients c ON c.id=r.client_id
  WHERE r.status='nuova' AND r.kind='altro' AND r.category IS NULL
  AND ((r.source_channel='email' AND r.revision=1) OR (r.source_channel='whatsapp' AND r.updated_at<? AND r.created_at>'2026-10-13T16:30'))
  AND NOT EXISTS (SELECT 1 FROM drafts d WHERE d.request_id=r.id)
  AND NOT EXISTS (SELECT 1 FROM audit_events a WHERE a.request_id=r.id AND a.action LIKE 'autopilot.%')
  AND NOT EXISTS (SELECT 1 FROM materials m WHERE m.request_id=r.id AND m.processing_status='da_trascrivere' AND m.archived_at IS NULL AND (m.mime='application/pdf' OR m.mime IN ('image/jpeg','image/png','image/webp')))
  ORDER BY r.created_at ASC LIMIT 2`;
async function autopilotPending(db) {
  try { return await rows(db, AUTOPILOT_SQL, new Date(Date.now() - WHATSAPP_CALM_MS).toISOString()); } catch (error) { if (/no such column/i.test(String(error?.message))) return []; throw error; }
}
const asJarvis = (db) => ({ prepare: (sql) => db.prepare(sql), batch: (statements) => db.batch(statements), actor: 'jarvis' });
// Foto e PDF arrivati (email, Telegram o caricati da Riccardo): Jarvis li legge da solo, uno per
// giro dell'orologio, e poi riprova l'autopilota sulla pratica.
export const receivePendingMail = async (db, env, payload) => {
  const outcome = await receiveMailFiles(db, env, payload, { now, uid });
  if (outcome.ok && outcome.skipped.length) {
    // Allegati che Jarvis non sa leggere (Word, HEIC, ecc.): li segnala, non li perde in silenzio.
    await missions.notify(db, env, null, 'allegati da caricare a mano', `L'email di ${String(payload.from).slice(0, 120)} «${String(payload.subject || '').slice(0, 80)}» ha allegati che non so leggere: ${outcome.skipped.join(', ')}. Aprili in Gmail e, se servono, caricali in Materiali come PDF o foto.`);
  }
  return { ok: outcome.ok, stored: outcome.stored ?? 0, skipped: outcome.skipped?.length ?? 0, error: outcome.error };
};
export const linkPendingMailFiles = (db, env) => linkMailFiles(db, env, { now, uid, auditedBatch });
async function discardUntouchedJarvisDraft(db, requestId) {
  const draft = await getOne(db, "SELECT id FROM drafts WHERE request_id=? AND status='bozza' AND revision=1", requestId);
  if (!draft) return false;
  const history = await rows(db, "SELECT action,actor FROM audit_events WHERE request_id=? AND (action LIKE 'draft.%' OR action LIKE 'preview.%' OR action LIKE 'publication.%' OR action LIKE 'pr.%' OR action LIKE 'mission.%')", requestId);
  if (!history.length || history.some((h) => h.action !== 'draft.generate' || h.actor !== 'jarvis')) return false;
  for (const table of ['pr_proposals', 'live_pr_operations', 'publication_approvals', 'jarvis_missions']) {
    let used = null;
    try { used = await getOne(db, `SELECT 1 AS x FROM ${table} WHERE draft_id=?`, draft.id); } catch { used = null; }
    if (used) return false;
  }
  await db.prepare('DELETE FROM draft_versions WHERE draft_id=?').bind(draft.id).run();
  await db.prepare('DELETE FROM drafts WHERE id=?').bind(draft.id).run();
  return true;
}
export async function readPendingMaterials(db, env = {}, { calmMs = 40_000, visitCalmMs = VISIT_CALM_MS } = {}) {
  // Album da Telegram (più foto insieme): arrivano una alla volta in pochi secondi. Jarvis aspetta
  // 40 secondi di calma sulla pratica, così le legge tutte (fino a 3 per giro) e fa UNA bozza con tutte.
  const calm = new Date(Date.now() - calmMs).toISOString();
  // Modalità visita (Riccardo è nel locale col titolare): bastano 15 secondi di calma.
  const quick = new Date(Date.now() - Math.min(calmMs, visitCalmMs)).toISOString();
  // Un giro alla volta: l'orologio bussa ogni minuto, ma una lettura può durare 2-3 minuti. Senza questo
  // blocco due giri leggevano la stessa foto in parallelo (doppio consumo e letture annullate).
  try {
    const stamp = new Date().toISOString(), stale = new Date(Date.now() - 6 * 60_000).toISOString();
    await db.prepare("INSERT OR IGNORE INTO jarvis_settings (key,value,updated_at) VALUES ('read_lock','',?)").bind('1970-01-01T00:00:00.000Z').run();
    const got = await db.prepare("UPDATE jarvis_settings SET value='busy',updated_at=? WHERE key='read_lock' AND (value<>'busy' OR updated_at<?)").bind(stamp, stale).run();
    if (got?.meta && got.meta.changes === 0) return [];
  } catch { /* tabella assente nei test vecchi: si procede */ }
  try { return await readPendingInner(db, env, calm, quick); }
  finally { try { await db.prepare("UPDATE jarvis_settings SET value='',updated_at=? WHERE key='read_lock'").bind(new Date().toISOString()).run(); } catch { /* il blocco scade da solo dopo 6 minuti */ } }
}
// Chiave Gemini salvata cifrata da Riccardo (Control Room → Lettura dei menu): lettura foto e traduzioni.
export async function geminiConfig(db, env) {
  try {
    const key = await readSealedSetting(env, missions.setting, missions.putSetting, db, 'gemini_api_key');
    const models = JSON.parse(await missions.setting(db, 'gemini_models') || '[]');
    // I modelli che hanno risposto per ultimi vanno per primi: niente attese su quelli sovraccarichi o assenti.
    let good = []; try { good = JSON.parse(await missions.setting(db, 'gemini_good') || '[]'); } catch { /* nessuno */ }
    return key && models.length ? { key, models: [...new Set([...good, ...models, ...GEMINI_PREFERRED])] } : null;
  } catch { return null; }
}
const READ_BATCH = 3; // file letti insieme a ogni giro dell'orologio (2-3 richieste Gemini ciascuno: dentro la quota gratuita)
const visitOf = async (db, requestId) => { try { return JSON.parse(await missions.setting(db, visitKey(requestId)) || 'null'); } catch { return null; } };
async function readPendingInner(db, env, calm, quick = calm) {
  let pending = [];
  try { pending = await rows(db, "SELECT id,request_id,filename,(SELECT MAX(n.created_at) FROM materials n WHERE n.request_id=materials.request_id AND n.archived_at IS NULL) AS last_at FROM materials WHERE processing_status='da_trascrivere' AND archived_at IS NULL AND (mime='application/pdf' OR mime IN ('image/jpeg','image/png','image/webp')) AND created_at>'2026-10-02T22:30' AND NOT EXISTS (SELECT 1 FROM materials n WHERE n.request_id=materials.request_id AND n.archived_at IS NULL AND n.created_at>?) ORDER BY created_at ASC LIMIT 12", quick); }
  catch { return []; }
  // Calma breve solo per le visite: le altre pratiche aspettano i soliti 40 secondi.
  if (quick !== calm) pending = (await Promise.all(pending.map(async (m) => (String(m.last_at || '') <= calm || await visitOf(db, m.request_id) ? m : null)))).filter(Boolean);
  // Letture rimandate (Google lento): aspettano il loro turno senza bloccare le altre pratiche.
  try { const waiting = JSON.parse(await missions.setting(db, 'read_retries') || '{}') || {}; pending = pending.filter((m) => !(waiting[m.id]?.next > new Date().toISOString())).slice(0, READ_BATCH); } catch { pending = pending.slice(0, READ_BATCH); }
  // Fino a 3 file per giro, letti insieme (ognuno con le sue due o tre letture, come prima): un album di 3 foto
  // è pronto in un giro invece che in tre. Poi la bozza si prepara una volta sola, dopo che sono stati letti tutti.
  const reads = await Promise.all(pending.map((material) => action(asJarvis(db), 'readMaterial', { materialId: material.id, allowDefer: true }, env)
    .then((r) => ({ material, outcome: r.result }), (error) => ({ material, error }))));
  const done = [], handled = new Set();
  for (const { material, outcome, error } of reads) {
    const jarvis = asJarvis(db);
    try {
      if (error) throw error;
      if (outcome.deferred) { done.push({ material, outcome }); continue; }
      // Più foto della stessa pratica in questo giro: la bozza e il riepilogo li fa la prima, le altre aspettano con lei.
      if (outcome.ok && handled.has(material.request_id)) { outcome.waiting = true; done.push({ material, outcome }); continue; }
      // Pratica già classificata e senza bozza (es. foto aggiunta da Telegram): Jarvis prepara la bozza.
      const request = await getOne(db, 'SELECT id,category,plan,kind,subject,source_text FROM requests WHERE id=?', material.request_id);
      const stillUnread = await getOne(db, "SELECT id FROM materials WHERE request_id=? AND processing_status='da_trascrivere' AND archived_at IS NULL", material.request_id);
      if (stillUnread) { outcome.waiting = true; done.push({ material, request, outcome }); continue; } // bozza dopo l'ultima foto
      handled.add(material.request_id);
      const visit = await visitOf(db, material.request_id);
      // Riepilogo di TUTTI i file della pratica (album da Telegram): un messaggio solo, foto per foto.
      try {
        const files = await rows(db, "SELECT m.filename, m.processing_status AS st, m.text_preview AS tp, a.warnings_json AS w FROM materials m LEFT JOIN material_analyses a ON a.material_id=m.id WHERE m.request_id=? AND m.archived_at IS NULL AND m.processing_status IN ('letto_da_jarvis','non_leggibile','foto_per_il_menu') ORDER BY m.created_at ASC", material.request_id);
        outcome.files = files.map((f) => ({ filename: f.filename, note: f.st === 'foto_per_il_menu' ? String(f.tp || 'foto per il menu') : parseList(f.w)[0] || 'non leggibile' }));
      } catch { outcome.files = []; }
      // Bozza preparata da Jarvis e mai toccata (né da Riccardo né in pubblicazione): la rifà con tutte le foto.
      if (outcome.ok) outcome.redone = await discardUntouchedJarvisDraft(db, material.request_id);
      const hasDraft = await getOne(db, 'SELECT id FROM drafts WHERE request_id=?', material.request_id);
      if (outcome.ok && hasDraft) outcome.draftKept = true; // bozza già modificata o affidata: non si tocca
      // Lettura debole (le due letture concordano su meno voci di quante ne restano in dubbio): niente bozza
      // automatica, sarebbe un menu a metà e con voci al posto sbagliato. Jarvis chiede una foto migliore.
      const weakRows = await rows(db, "SELECT a.warnings_json AS w, a.source_text AS t FROM material_analyses a JOIN materials m ON m.id=a.material_id WHERE a.request_id=? AND m.archived_at IS NULL", material.request_id).catch(() => []);
      const sure = weakRows.reduce((n, r) => n + String(r.t || '').split('\n').filter((l) => l.trim() && !l.startsWith('[da verificare]') && !l.startsWith('#') && !l.startsWith('>')).length, 0);
      const unsure = weakRows.reduce((n, r) => n + String(r.t || '').split('\n').filter((l) => l.startsWith('[da verificare]')).length, 0);
      // Dubbi con i prezzi letti: prima della bozza Jarvis li chiede a Riccardo uno alla volta su Telegram
      // (bastano pochi tocchi). La bozza parte da sola dopo l'ultimo, o subito con «Basta, fai la bozza».
      const openChecks = weakRows.length ? (await rows(db, "SELECT a.provenance_json AS p FROM material_analyses a JOIN materials m ON m.id=a.material_id WHERE a.request_id=? AND m.archived_at IS NULL", material.request_id).catch(() => []))
        .reduce((n, r) => { try { return n + (JSON.parse(r.p || '[]')[0]?.checks || []).filter((c) => c.resolved === undefined).length; } catch { return n; } }, 0) : 0;
      // In visita niente domande: le voci in dubbio restano fuori dall'anteprima e si sistemano dopo.
      if (outcome.ok && !hasDraft && openChecks > 0 && env.TELEGRAM_BOT_TOKEN && !visit) { outcome.checks = { count: openChecks, sure, unsure }; done.push({ material, request, outcome }); continue; }
      // Il menu è già scritto nell'email (prova del 14 ottobre): la bozza parte dal testo, le foto deboli non la fermano.
      let writtenMenu = 0;
      try { writtenMenu = extractMenuFromText('x', prepareEmailSource(request?.source_text || ''), 'x').menu.sezioni.reduce((n, sec) => n + sec.voci.length, 0); } catch { writtenMenu = 0; }
      if (outcome.ok && !hasDraft && unsure >= 10 && sure < unsure && writtenMenu < 5) { outcome.weak = { sure, unsure, sections: weakRows.flatMap((r) => { try { return JSON.parse(r.w || '[]'); } catch { return []; } }).filter((w) => /^Sezioni meno sicure: /.test(w)).map((w) => w.replace(/^Sezioni meno sicure: /, '').replace(/\.$/, '')).join(', ') }; done.push({ material, request, outcome }); continue; }
      if (outcome.ok && request?.category && !hasDraft) {
        try {
          await action(jarvis, 'generateDraft', { requestId: request.id }, env); outcome.drafted = true; outcome.notesText = notesSummary(await draftNotes(db, request.id));
          // Visita: nessuna preparazione automatica (lingue, «la mando al locale?»), solo il link da mostrare.
          if (visit) {
            let items = 0; try { items = JSON.parse((await getOne(db, 'SELECT menu_json FROM drafts WHERE request_id=?', request.id))?.menu_json || '{}').sezioni.reduce((n, sec) => n + (sec.voci || []).length, 0); } catch { items = 0; }
            outcome.visit = { venue: visit.venue || request.subject, link: await missions.visitLink(db, env, request.id).catch(() => null), items, doubts: openChecks };
          } else outcome.prep = await enrollAutoPrep(db, request.id).catch(() => false);
        }
        catch (error) { outcome.draftError = String(error?.message || 'errore').slice(0, 240); }
      }
      done.push({ material, request, outcome });
    }
    catch (error) {
      await db.prepare("UPDATE materials SET processing_status='non_leggibile' WHERE id=?").bind(material.id).run();
      done.push({ material, outcome: { ok: false, reason: String(error?.message || 'errore').slice(0, 200) } });
    }
  }
  return done;
}
// Testo scritto dal cliente, senza l'intestazione con nome e numero di WhatsApp (non serve al modello).
const clientWords = (request) => String(request.source_text || '').replace(/^WhatsApp da [^\n]*\n+/, '');
// Le parole chiave non bastano (richiesta non riconosciuta, o menu nuovo senza piano): la legge il modello gratuito.
async function understandForAutopilot(db, env, request, regex) {
  if (regex.category && (regex.kind !== 'nuovo' || regex.explicitPlan)) return null;
  let understood = null;
  try { understood = await understandClientRequest({ gemini: await geminiConfig(db, env), ai: env.AI }, { subject: request.subject, text: clientWords(request), clientName: request.client_name }); }
  catch { return null; }
  if (!understood) return null;
  // Il modello non aggiunge niente a ciò che le parole chiave avevano già capito: resta la proposta delle regole.
  if (regex.kind === 'nuovo' && !understood.explicitPlan) return null;
  if (!understood.category && understood.kind !== 'nuovo') return null;
  if (!understood.venue && regex.venue) understood.venue = regex.venue;
  if (!understood.reasons.length) understood.reasons = regex.reasons;
  return understood;
}
export async function runAutopilot(db, env = {}) {
  // Un giro alla volta: due giri dell'orologio sovrapposti mandavano la stessa proposta due volte (prova del 14 ottobre).
  try {
    const stamp = new Date().toISOString(), stale = new Date(Date.now() - 6 * 60_000).toISOString();
    await db.prepare("INSERT OR IGNORE INTO jarvis_settings (key,value,updated_at) VALUES ('autopilot_lock','',?)").bind('1970-01-01T00:00:00.000Z').run();
    const got = await db.prepare("UPDATE jarvis_settings SET value='busy',updated_at=? WHERE key='autopilot_lock' AND (value<>'busy' OR updated_at<?)").bind(stamp, stale).run();
    if (got?.meta && got.meta.changes === 0) return [];
  } catch { /* tabella assente nei test vecchi */ }
  try { return await runAutopilotInner(db, env); }
  finally { try { await db.prepare("UPDATE jarvis_settings SET value='',updated_at=? WHERE key='autopilot_lock'").bind(new Date().toISOString()).run(); } catch { /* scade da solo */ } }
}
async function runAutopilotInner(db, env) {
  const done = [];
  for (const request of await autopilotPending(db)) {
    const regex = classifyRequest(request.subject, request.source_text);
    const understood = await understandForAutopilot(db, env, request, regex);
    const preview = autopilotPreview(request, understood);
    // Menu nuovo: il nome del locale per la bozza viene solo da una riga «Locale: …» (o dalla scheda cliente).
    if (understood && preview.action === 'bozza' && preview.kind === 'nuovo' && !regex.venue) {
      preview.action = 'proponi';
      preview.why = understood.venue ? `Il locale sembra «${understood.venue}»: confermalo nella pratica (Menu ID) e genera tu la bozza.` : 'Manca il nome del locale: indicalo nella pratica (Menu ID) e genera tu la bozza.';
    }
    const jarvis = asJarvis(db);
    let outcome = preview.action, blocked = '', edited = null;
    try {
      if (preview.category) {
        const next = preview.action === 'bozza' ? 'Bozza preparata da Jarvis: controllala in Revisione.' : `Proposta di Jarvis: ${preview.categoryLabel}. Conferma o cambia la categoria.`;
        await action(jarvis, 'updateRequest', { id: request.id, revision: request.revision, patch: { category: preview.category, nextStep: next.slice(0, 240) } }, env);
      }
      if (preview.action === 'bozza') {
        try { await action(jarvis, 'generateDraft', { requestId: request.id }, env); }
        catch (error) {
          // Modifica scritta a parole («da domani la carbonara la facciamo a 13»): le regole fisse non la leggono.
          // La bozza parte dal menu online e la modifica la traduce il modello gratuito, con i soliti controlli.
          if (!preview.menuId || !/modifica precisa|Nessun piatto/i.test(String(error?.message || ''))) throw error;
          await action(jarvis, 'generateDraft', { requestId: request.id, baseOnly: true }, env);
          edited = await missions.editDraftFromClient(db, env, request.id, clientWords(request), request.source_channel);
          // Nessuna modifica applicata: niente bozza identica al menu online, decide Riccardo.
          if (!edited.applied) {
            await discardUntouchedJarvisDraft(db, request.id);
            throw new Error(`${String(error?.message || '')} ${/modelli non rispondono/.test(edited.text) ? 'Anche il modello gratuito non ha risposto.' : `Il modello gratuito: ${String(edited.text).replace(/\s+/g, ' ').slice(0, 200)}`}`.trim());
          }
        }
        preview.notes = await draftNotes(db, request.id);
        // Conteggio vero dalla bozza creata (foto/allegati inclusi), non dal solo testo email.
        try {
          const made = await getOne(db, 'SELECT menu_json FROM drafts WHERE request_id=?', request.id);
          const menu = JSON.parse(made?.menu_json || '{}');
          preview.items = (menu.sezioni || []).reduce((total, section) => total + (section.voci || []).length, 0);
        } catch { /* resta il conteggio dal testo */ }
        preview.prep = await enrollAutoPrep(db, request.id).catch(() => false);
      }
    } catch (error) {
      outcome = 'proponi';
      blocked = String(error?.message || 'Operazione non completata.').slice(0, 300);
    }
    let message = blocked ? autopilotMessage(request.subject, { ...preview, why: `Bozza non generata: ${blocked}` }, 'proponi') : autopilotMessage(request.subject, preview, outcome);
    if (edited?.applied && !blocked) message += `\n\nModifiche applicate:\n${String(edited.text).split('\n').filter((line) => line.startsWith('•')).join('\n')}`;
    if (preview.prep && !blocked) message += `\n\nOra preparo da solo il resto${preview.plan === 'premium' ? ' (lingue chieste, schede dei vini, foto delle bottiglie e del locale)' : ''} e poi ti chiedo una cosa sola: se mandare l’anteprima al locale.`;
    const id = uid(), stamp = now();
    const why = preview.reasons ? ` Fonte: ${preview.reasons}.` : '';
    await auditedBatch(jarvis, [db.prepare('INSERT INTO notifications (id,request_id,channel,subject,body,priority,due_at,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(id, request.id, 'in_app', outcome === 'bozza' ? 'Jarvis · bozza pronta' : 'Jarvis · serve una tua decisione', `${message}${why}`.slice(0, 5000), outcome === 'bozza' ? 'importante' : 'normale', null, 'mock', stamp)],
    outcome === 'bozza' ? 'autopilot.draft' : 'autopilot.proposal', message, request.id, { sql: 'SELECT 1 FROM notifications WHERE id=?', args: [id] });
    // Con la preparazione automatica la domanda importante («la mando?») arriva dopo: questo avviso è normale.
    done.push({ requestId: request.id, outcome, message, buttons: edited?.applied && !blocked ? edited.buttons.filter(([, data]) => !(preview.prep && String(data).startsWith('affq:'))) : null, prep: Boolean(preview.prep && !blocked) });
  }
  return done;
}

// ——— Preparazione automatica (vedi _lib/autoprep.js): un passo alla volta, a ogni giro dell'orologio ———
const PREP_LANGS = { en: 'inglese', de: 'tedesco', sl: 'sloveno', fr: 'francese', es: 'spagnolo' };
export async function enrollAutoPrep(db, requestId) {
  const draft = await Promise.resolve().then(() => getOne(db, 'SELECT d.id,r.plan FROM drafts d JOIN requests r ON r.id=d.request_id WHERE d.request_id=?', requestId)).catch(() => null);
  if (!draft) return false;
  return enrollPrep({ get: missions.setting, put: missions.putSetting }, db, { draftId: draft.id, requestId, plan: draft.plan });
}
// Jarvis prepara da solo anche le bozze rimaste ferme in Revisione (fatte a mano o prima della preparazione
// automatica): dopo 3 ore senza modifiche completa lingue, schede e foto e poi chiede solo «la mando al locale?».
// Una volta per bozza, una per giro, solo pratiche nuove con il piano già deciso. Nulla parte senza il SÌ di Riccardo.
export const IDLE_PREP_MS = 3 * 3600_000;
export async function enrollIdleDrafts(db, at = Date.now()) {
  const seenKey = 'prep_seen';
  let seen = []; try { seen = JSON.parse(await missions.setting(db, seenKey) || '[]'); } catch { seen = []; }
  if (!Array.isArray(seen)) seen = [];
  const queued = parsePrep(await missions.setting(db, PREP_KEY));
  const list = await rows(db, `SELECT d.id,d.request_id,r.plan FROM drafts d JOIN requests r ON r.id=d.request_id
    WHERE d.status IN ('bozza','revisione') AND r.kind='nuovo' AND r.plan IN ('standard','annuale','premium') AND r.status NOT IN ('completata','archiviata','chiusa')
    AND COALESCE(r.is_ai_test_fixture,0)=0 AND d.updated_at<=? AND d.updated_at>=? AND NOT EXISTS (SELECT 1 FROM jarvis_missions m WHERE m.request_id=d.request_id)
    ORDER BY d.updated_at DESC LIMIT 20`, new Date(at - IDLE_PREP_MS).toISOString(), new Date(at - 14 * 86_400_000).toISOString()).catch(() => []);
  let next = null;
  for (const d of list) if (!seen.includes(d.id) && !queued[d.id] && !(await visitOf(db, d.request_id))) { next = d; break; }
  if (!next) return null;
  await missions.putSetting(db, seenKey, JSON.stringify([...seen, next.id].slice(-200)));
  const ok = await enrollPrep({ get: missions.setting, put: missions.putSetting }, db, { draftId: next.id, requestId: next.request_id, plan: next.plan }, new Date(at - 10 * 60_000).toISOString());
  if (ok) await auditedBatch({ prepare: (sql) => db.prepare(sql), batch: (s) => db.batch(s), actor: 'jarvis' }, [], 'jarvis.prep_idle', 'Bozza ferma in Revisione da più di 3 ore: Jarvis completa da solo lingue, schede e foto, poi chiede se mandare l’anteprima.', next.request_id).catch(() => {});
  return ok ? next.id : null;
}
// Foto del cliente e delle cantine al posto proposto (stessa scelta che Riccardo vede in Revisione).
// Quelle oltre 900 KB Jarvis le riduce da solo (JPEG ≤1600 px, raddrizzato); restano a Riccardo
// solo i PNG trasparenti, i WebP e i file che non si leggono. Al massimo 3 riduzioni per giro.
const SHRINKS_PER_ROUND = 3;
async function autoPlaceMedia(db, env, draft, noShrink = {}) {
  const jarvis = asJarvis(db);
  let found = [];
  try { found = await rows(db, 'SELECT m.*, x.filename, x.r2_key, x.mime AS material_mime, x.source AS material_source, x.text_preview AS material_note FROM media_items m JOIN materials x ON x.id=m.material_id WHERE m.request_id=? AND x.archived_at IS NULL ORDER BY m.created_at ASC', draft.request_id); }
  catch (error) { if (/no such table/i.test(String(error?.message))) return { placed: [], heavy: [] }; throw error; }
  // Foto confermate il cui indirizzo nel menu non si apre più (copia ricaricata dopo la conferma): si rimette quello giusto.
  const repaired = repairBrokenPhotos(JSON.parse(draft.menu_json), found);
  if (repaired.fixed.length) {
    const stamp = now(), menuJson = JSON.stringify(repaired.menu);
    await auditedBatch(db, [
      db.prepare('UPDATE drafts SET menu_json=?,provenance_json=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?')
        .bind(menuJson, JSON.stringify(keepProvenance(parseList(draft.provenance_json), repaired.menu)), stamp, draft.id, draft.revision),
      db.prepare('INSERT INTO draft_versions (id,draft_id,revision,menu_json,actor,created_at) SELECT ?,id,?,?,?,? FROM drafts WHERE id=? AND revision=?')
        .bind(uid(), draft.revision + 1, menuJson, 'jarvis_foto', stamp, draft.id, draft.revision + 1)
    ], 'media.repair', `Jarvis (preparazione automatica): ripristinate ${repaired.fixed.length} foto che non si aprivano (${repaired.fixed.slice(0, 4).join(', ')}).`, draft.request_id);
    draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', draft.id);
  }
  const group = found.map((row) => ({ ...row, label: parseLabel(row.label_json), forWine: row.material_source === CANTINA_SOURCE ? parseSourceNote(row.material_note)?.wine || '' : '' }));
  const proposals = proposeTargets(JSON.parse(draft.menu_json), group);
  const placed = [], heavy = [], unsure = [], shrunk = [];
  let more = false, tried = 0;
  for (const media of group) {
    const proposal = proposals.get(media.id);
    if (media.status !== 'proposta') continue;
    // Posto incerto (nome del file e foto non d'accordo, o foto non riconosciuta): la sceglie Riccardo.
    if (!proposal?.target || proposal.sure === false) { unsure.push(media.filename); continue; }
    if (!media.public_url) {
      if (!env.BUCKET?.get || !env.BUCKET?.put) break;
      const object = await env.BUCKET.get(media.r2_key);
      let bytes = object ? new Uint8Array(await object.arrayBuffer()) : null;
      let mime = String(media.material_mime || '');
      if (bytes && (!PUBLIC_EXT[mime] || !publicImageOk(bytes, mime))) {
        // Una foto che non si riduce non si riprova a ogni giro (costa CPU): resta a Riccardo.
        if (noShrink[media.id]) { heavy.push(`${media.filename} (${noShrink[media.id]})`); continue; }
        if (tried >= SHRINKS_PER_ROUND) { more = true; continue; }
        tried += 1;
        // Segno prima di ridurre: se il Worker finisse la memoria, al giro dopo questa foto non si riprova.
        const mark = `shrink_try_${media.id}`;
        const safely = (fn) => Promise.resolve().then(fn).catch(() => null);
        if (await safely(() => getOne(db, 'SELECT 1 AS x FROM jarvis_settings WHERE key=?', mark))) { noShrink[media.id] = 'troppo pesante da ridurre qui'; heavy.push(`${media.filename} (${noShrink[media.id]})`); continue; }
        await safely(() => db.prepare('INSERT OR REPLACE INTO jarvis_settings (key,value,updated_at) VALUES (?,?,?)').bind(mark, '1', now()).run());
        const small = await shrinkPhoto(bytes, mime);
        await safely(() => db.prepare('DELETE FROM jarvis_settings WHERE key=?').bind(mark).run());
        if (!small.ok) { noShrink[media.id] = small.reason; heavy.push(`${media.filename} (${small.reason})`); continue; }
        shrunk.push(media.filename);
        bytes = small.bytes; mime = small.mime;
      }
      if (!bytes || !PUBLIC_EXT[mime] || !publicImageOk(bytes, mime)) { heavy.push(media.filename); continue; }
      const sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
      const key = `public/media/${sha}.${PUBLIC_EXT[mime]}`;
      await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: mime } });
      const url = `${String(env.JARVIS_ORIGIN || 'https://renmenu-jarvis-stage.pages.dev').replace(/\/+$/, '')}/jarvis-hook/media/${sha}.${PUBLIC_EXT[mime]}`;
      await db.prepare('UPDATE media_items SET public_key=?,public_sha=?,public_url=?,updated_at=? WHERE id=?').bind(key, sha, url, now(), media.id).run();
    }
    const fresh = await getOne(db, 'SELECT revision FROM drafts WHERE id=?', draft.id);
    try {
      await action(jarvis, 'mediaPlace', { mediaId: media.id, revision: fresh.revision, target: proposal.target, withLabel: media.kind === 'bottiglia', auto: true }, env);
      placed.push(media.filename);
    } catch { heavy.push(media.filename); }
  }
  return { placed, heavy, unsure, shrunk, more };
}
async function prepStep(db, env, draft, step, entry) {
  const jarvis = asJarvis(db);
  const menu = JSON.parse(draft.menu_json);
  if (step === 'lingue') {
    const request = await getOne(db, 'SELECT source_text,plan FROM requests WHERE id=?', draft.request_id);
    const asked = request.plan === 'premium' ? creativeBrief(prepareEmailSource(request.source_text)).lingue : [];
    const have = Array.isArray(menu.lingue) ? menu.lingue : ['it'];
    // Il Premium arriva fino a 4 lingue (italiano compreso): le altre restano a Riccardo.
    const want = ['en', ...asked].filter((code, i, all) => PREP_LANGS[code] && all.indexOf(code) === i && !have.includes(code)).slice(0, Math.max(0, 4 - have.length));
    if (!want.length || !autoTranslationReady(env)) return {};
    const out = (await action(jarvis, 'translateDraft', { id: draft.id, revision: draft.revision, lang: want[0] }, env)).result;
    return { again: want.length > 1, note: `${PREP_LANGS[want[0]]}: ${out.translation.translated} testi su ${out.translation.total}` };
  }
  if (step === 'schede') {
    if (!menu.premium) return {};
    const schede = parseCreative(draft.creative_json)?.schede;
    if (!schede || schede.remaining > 0) {
      if (entry.rounds >= MAX_ROUNDS) return { note: 'schede: mi sono fermato dopo troppi giri, le altre restano da fare' };
      const round = (await action(jarvis, 'proposeSchede', { id: draft.id, revision: draft.revision }, env)).result;
      if (round.remaining > 0) return { again: true };
    }
    const latest = await getOne(db, 'SELECT revision,creative_json FROM drafts WHERE id=?', draft.id);
    const open = (parseCreative(latest.creative_json)?.schede?.proposals || []).filter((x) => x.stato === 'proposta');
    if (!open.length) return { note: 'schede: nessuna voce nuova da descrivere' };
    const done = (await action(jarvis, 'applySchede', { id: draft.id, revision: latest.revision, all: true }, env)).result;
    return { note: `schede: ${done.applied} tra vini e piatti` };
  }
  if (step === 'bottiglie') {
    if ((!menu.premium && !isBlanchSlug(draft.slug)) || !env.BUCKET?.put || typeof env.AI?.run !== 'function') return {};
    if (entry.rounds >= (entry.maxRounds || MAX_ROUNDS)) return { note: 'foto delle bottiglie: mi sono fermato dopo troppi giri' };
    // Ogni nuova ricerca ricomincia: via le foto della cantina sbagliata, di nuovo i vini non trovati.
    if (!entry.rechecked) {
      entry.wrong = (await action(jarvis, 'recheckBottlePhotos', { id: draft.id }, env)).result.discarded.length;
      entry.rechecked = true;
      return { again: true };
    }
    const wrong = entry.wrong ? `; tolte ${entry.wrong} foto sbagliate (cantina diversa)` : '';
    try {
      const out = (await action(jarvis, 'findBottlePhotos', { id: draft.id }, env)).result;
      const found = (entry.bottles || 0) + out.found;
      entry.bottles = found;
      return out.remaining > 0 ? { again: true } : { note: `foto delle bottiglie dai siti delle cantine: ${found}${wrong}` };
    } catch (error) {
      if (/già una foto|già cercato/.test(String(error?.message || ''))) return entry.bottles || wrong ? { note: `foto delle bottiglie dai siti delle cantine: ${entry.bottles || 0}${wrong}` } : {};
      throw error;
    }
  }
  if (step === 'foto') {
    if (!menu.premium && !isBlanchSlug(draft.slug)) return {};
    entry.noShrink = entry.noShrink || {};
    const { placed, heavy, unsure = [], shrunk = [], more = false } = await autoPlaceMedia(db, env, draft, entry.noShrink);
    entry.placed = (entry.placed || 0) + placed.length;
    entry.shrunk = (entry.shrunk || 0) + shrunk.length;
    if (more && entry.rounds < (entry.maxRounds || MAX_ROUNDS)) return { again: true };
    const parts = [entry.placed ? `foto messe nel menu: ${entry.placed}` : '', entry.shrunk ? `${entry.shrunk} ridotte da me perché troppo pesanti` : '',
      heavy.length ? `${heavy.length} da sistemare tu in Revisione (${heavy.slice(0, 3).join(', ')})` : '',
      unsure.length ? `${unsure.length} senza un posto sicuro, scegli tu in Revisione (${unsure.slice(0, 3).join(', ')})` : ''].filter(Boolean);
    return { note: parts.join('; ') };
  }
  return {};
}
// «Aggiungi le foto delle bottiglie a X» senza bozza aperta: Jarvis su Telegram ha solo aperto la pratica (la bozza dal menu
// online richiede tempo e Telegram non aspetta). Qui si prepara la bozza e si mette in coda la ricerca. Una pratica per giro.
async function startQueuedBottles(db, env) {
  let queue = {};
  try { queue = JSON.parse(await missions.setting(db, BOTTLE_QUEUE) || '{}') || {}; } catch { return; }
  const [requestId, item] = Object.entries(queue)[0] || [];
  if (!requestId) return;
  const store = async (next) => {
    let fresh = {}; try { fresh = JSON.parse(await missions.setting(db, BOTTLE_QUEUE) || '{}') || {}; } catch { fresh = {}; }
    if (next) fresh[requestId] = next; else delete fresh[requestId];
    await missions.putSetting(db, BOTTLE_QUEUE, JSON.stringify(fresh));
  };
  const name = item?.name || 'il locale';
  try {
    let draft = await getOne(db, 'SELECT * FROM drafts WHERE request_id=?', requestId);
    if (!draft) {
      await action(asJarvis(db), 'generateDraft', { requestId, baseOnly: true }, env);
      draft = await getOne(db, 'SELECT * FROM drafts WHERE request_id=?', requestId);
    }
    assert(draft, 'la bozza non è stata creata', 500);
    await store(null);
    const menu = JSON.parse(draft.menu_json);
    const wines = winesWithoutPhoto(menu, [], isBlanchSlug(draft.slug) ? isBlanchBottleSection : null).length;
    if (!wines) { await missions.ping(db, env, `«${name}»: tutti i vini hanno già la foto della bottiglia.`, null, 'normale', requestId).catch(() => null); return; }
    await enrollPrep({ get: missions.setting, put: missions.putSetting }, db, { draftId: draft.id, requestId, plan: null, steps: ['bottiglie', 'foto', 'pronta'],
      maxRounds: Math.max(MAX_ROUNDS, Math.ceil(wines / BOTTLES_PER_ROUND) + 2), notifyOnly: true }, new Date(Date.now() - 10 * 60_000).toISOString());
    await auditedBatch(db, [], 'media.cantina_queue', `Ricerca delle bottiglie in sottofondo: ${wines} vini senza foto.`, requestId).catch(() => null);
  } catch (error) {
    const tries = Number(item?.tries || 0) + 1;
    if (tries < 3) { await store({ ...item, tries }); return; }
    await store(null);
    await missions.ping(db, env, `«${name}»: non sono riuscito a preparare la bozza per cercare le bottiglie (${String(error?.message || 'errore').slice(0, 160)}). La pratica è in Revisione: riprova da lì o richiedimelo.`, null, 'importante', requestId).catch(() => null);
  }
}
/** Un giro: porta avanti la preparazione delle bozze in coda e, alla fine, chiede a Riccardo il SÌ per l'anteprima. */
export async function autoPrepareTick(db, env = {}, { budgetMs = 50_000, calmMs = 90_000 } = {}) {
  const started = Date.now();
  // Un giro alla volta (come la lettura delle foto): lo stesso passo non parte due volte.
  try {
    const stamp = new Date().toISOString(), stale = new Date(Date.now() - 6 * 60_000).toISOString();
    await db.prepare("INSERT OR IGNORE INTO jarvis_settings (key,value,updated_at) VALUES ('prep_lock','',?)").bind('1970-01-01T00:00:00.000Z').run();
    const got = await db.prepare("UPDATE jarvis_settings SET value='busy',updated_at=? WHERE key='prep_lock' AND (value<>'busy' OR updated_at<?)").bind(stamp, stale).run();
    if (got?.meta && got.meta.changes === 0) return [];
  } catch { /* tabella assente nei test vecchi */ }
  const sent = [], waiting = new Set();
  try {
    await startQueuedBottles(db, env).catch(() => null);
    while (Date.now() - started < budgetMs) {
      const all = parsePrep(await missions.setting(db, PREP_KEY));
      const calm = new Date(Date.now() - calmMs).toISOString();
      const [draftId, entry] = Object.entries(all).filter(([id, e]) => !waiting.has(id) && String(e.at) <= calm).sort((a, b) => String(a[1].at).localeCompare(String(b[1].at)))[0] || [];
      if (!draftId) break;
      // Foto o PDF della stessa pratica ancora da leggere: si aspetta, la bozza può ancora essere rifatta con loro.
      const unread = await Promise.resolve().then(() => getOne(db, "SELECT 1 AS x FROM materials WHERE request_id=? AND processing_status='da_trascrivere' AND archived_at IS NULL", entry.requestId)).catch(() => null);
      if (unread) { waiting.add(draftId); continue; }
      const save = async (next) => { const fresh = parsePrep(await missions.setting(db, PREP_KEY)); if (next) fresh[draftId] = next; else delete fresh[draftId]; await missions.putSetting(db, PREP_KEY, JSON.stringify(fresh)); };
      const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', draftId);
      const mission = draft && await Promise.resolve().then(() => getOne(db, 'SELECT status FROM jarvis_missions WHERE request_id=?', draft.request_id)).catch(() => null);
      // Bozza sparita, chiusa o già affidata: non c'è più niente da preparare.
      if (!draft || !['bozza', 'revisione', 'pronta_pr'].includes(draft.status) || (mission && ['affidata', 'attesa_invio', 'attesa_cliente', 'attesa_si', 'pubblicazione', 'verifica'].includes(mission.status))) { await save(null); continue; }
      const step = nextStep(entry);
      if (!step || step === 'pronta') {
        await save(null);
        const venue = (() => { try { const nome = JSON.parse(draft.menu_json).nome; return typeof nome === 'string' ? nome : nome?.it || ''; } catch { return ''; } })() || 'la pratica';
        const done = (entry.log || []).length ? `Ho preparato da solo:\n${entry.log.map((line) => `• ${line}`).join('\n')}\n\n` : '';
        if (entry.notifyOnly) {
          // Lavoro chiesto da Riccardo su una bozza: solo l'avviso con il link, nessuna domanda e nessuna regola automatica.
          const link = await missions.peekLink(db, env, draft.id).catch(() => '');
          const text = `«${venue}»: ho finito.\n\n${done}${link ? `Guarda la bozza: ${link}\n(solo da vedere, vale 24 ore)\n\n` : ''}Le foto le trovi anche in Revisione → «Foto», dove puoi spostarle o toglierle. Online non cambia niente finché non pubblichi tu.`;
          await missions.ping(db, env, text, [['Affida a Jarvis', `affq:${draft.id}`]], 'importante', draft.request_id).catch(() => null);
          sent.push({ draftId, text, buttons: null });
          continue;
        }
        const brief = await missions.entrustBrief(db, env, draft.id);
        const ask = (brief.buttons || []).some(([, data]) => String(data).startsWith('aff:')) ? `Anteprima pronta per «${venue}»: la mando al locale?` : `«${venue}»: ho preparato tutto quello che potevo, ma l’anteprima non può ancora partire.`;
        // Regola di Riccardo («impara da te»): l'anteprima parte da sola, lui riceve l'avviso con quello che ho fatto.
        const go = (brief.buttons || []).find(([, data]) => String(data).startsWith('aff:'));
        if (go && await missions.habitOn(db, 'anteprima').catch(() => false)) {
          const [, id, revision, mode] = String(go[1]).split(':');
          const out = await missions.runEntrust(db, env, id, Number(revision), mode || 'n').catch((error) => ({ text: `Non sono riuscito ad affidarla: ${String(error?.message || 'errore').slice(0, 160)}` }));
          const text = `«${venue}»: bozza pronta e controlli passati, quindi per la tua regola l’ho affidata io.\n\n${done}${out.text}\n\nPer togliere la regola scrivimi «le mie regole».`;
          await missions.ping(db, env, text, null, 'importante', draft.request_id).catch(() => null);
          sent.push({ draftId, text, buttons: null, auto: true });
          continue;
        }
        const text = `${ask}\n\n${done}${brief.text}`;
        await missions.ping(db, env, text, brief.buttons || null, 'importante', draft.request_id).catch(() => null);
        sent.push({ draftId, text, buttons: brief.buttons || null });
        continue;
      }
      try {
        const out = await prepStep(db, env, draft, step, entry);
        const next = { ...entry, log: [...(entry.log || []), ...(out.note ? [out.note] : [])].slice(-12) };
        if (out.again) next.rounds = (entry.rounds || 0) + 1;
        else { next.done = [...(entry.done || []), step]; next.rounds = 0; next.tries = 0; }
        await save(next);
      } catch (error) {
        const tries = (entry.tries || 0) + 1;
        const giveUp = tries >= MAX_TRIES;
        await save({ ...entry, tries: giveUp ? 0 : tries, rounds: giveUp ? 0 : entry.rounds, done: giveUp ? [...(entry.done || []), step] : entry.done,
          log: giveUp ? [...(entry.log || []), `${PREP_STEPS[step].toLowerCase()}: non riuscito (${String(error?.message || 'errore').slice(0, 120)})`].slice(-12) : entry.log });
        break; // servizio lento o fuori uso: si riprova al prossimo giro
      }
    }
  } finally { try { await db.prepare("UPDATE jarvis_settings SET value='',updated_at=? WHERE key='prep_lock'").bind(new Date().toISOString()).run(); } catch { /* scade da solo */ } }
  return sent;
}

export async function state(db, env = {}) {
  const [clients, requests, materials, rawDrafts, versions, notifications, messages, audit, proposals, rawAnalyses, livePrs, ownerDeliveries, rawApprovals] = await Promise.all([
    rows(db, 'SELECT id,name,email,phone,contact_name AS contactName,contact_role AS contactRole,plan,payment_status AS paymentStatus,menu_id AS menuId,menu_url AS menuUrl,internal_notes AS internalNotes,trial_ends_at AS trialEndsAt,renewal_at AS renewalAt,revision,created_at AS createdAt,updated_at AS updatedAt FROM clients ORDER BY created_at DESC LIMIT 300'),
    requestRows(db),
    rows(db, 'SELECT id,request_id AS requestId,filename,mime,size,source,processing_status AS processingStatus,text_preview AS textPreview,archived_at AS archivedAt,created_at AS createdAt FROM materials ORDER BY created_at DESC LIMIT 500'),
    draftRows(db),
    rows(db, 'SELECT id,draft_id AS draftId,revision,menu_json AS menuJson,actor,created_at AS createdAt FROM draft_versions ORDER BY created_at DESC LIMIT 1000'),
    rows(db, 'SELECT id,request_id AS requestId,channel,subject,body,priority,due_at AS dueAt,read_at AS readAt,status,created_at AS createdAt FROM notifications ORDER BY created_at DESC LIMIT 300'),
    rows(db, 'SELECT id,request_id AS requestId,channel,body,status,created_at AS createdAt FROM messages ORDER BY created_at DESC LIMIT 300'),
    rows(db, 'SELECT id,request_id AS requestId,action,summary,actor,created_at AS createdAt FROM audit_events ORDER BY created_at DESC LIMIT 500'),
    rows(db, 'SELECT id,draft_id AS draftId,revision,snapshot_sha AS snapshotSha,diff_json AS diffJson,branch_name AS branchName,file_path AS filePath,commit_message AS commitMessage,pr_body AS prBody,status,created_at AS createdAt FROM pr_proposals ORDER BY created_at DESC LIMIT 300'),
    rows(db, 'SELECT id,material_id AS materialId,request_id AS requestId,source_sha256 AS sourceSha256,source_text AS sourceText,provenance_json AS provenanceJson,warnings_json AS warningsJson,status,created_at AS createdAt FROM material_analyses ORDER BY created_at DESC LIMIT 500'),
    rows(db, 'SELECT id,draft_id AS draftId,revision,snapshot_sha AS snapshotSha,base_sha AS baseSha,branch_name AS branchName,pr_number AS prNumber,pr_url AS prUrl,status,created_at AS createdAt,updated_at AS updatedAt FROM live_pr_operations ORDER BY created_at DESC LIMIT 300'),
    rows(db, "SELECT id,request_id AS requestId,recipient,status,provider_id AS providerId,created_at AS createdAt,updated_at AS updatedAt FROM outbound_deliveries WHERE channel='email' AND recipient='renmenu1569@gmail.com' ORDER BY created_at DESC LIMIT 300"),
    approvalRows(db)
  ]);
  const media = await mediaRows(db, rawDrafts);
  return {
    githubMode: String(env?.GITHUB_PROVIDER || 'mock').trim() === 'live' ? 'live' : 'mock',
    clients, requests, materials,
    drafts: rawDrafts.map(({ menuJson, checksJson, provenanceJson, reviewNotesJson, creativeJson, ...draft }) => ({ ...draft, creative: parseCreative(creativeJson), menu: JSON.parse(menuJson), checks: JSON.parse(checksJson), provenance: parseList(provenanceJson), notes: parseList(reviewNotesJson),
      versions: versions.filter((version) => version.draftId === draft.id).map(({ menuJson: json, ...v }) => ({ ...v, menu: JSON.parse(json) })),
      sourceExtras: ['bozza', 'revisione', 'pronta_pr'].includes(draft.status)
        ? allExtras(requests.find((entry) => entry.id === draft.requestId)?.sourceText, JSON.parse(menuJson)) : [] })),
    notifications, messages, audit, autopilotPending: (await autopilotPending(db)).length,
    missions: await missionRows(db),
    venueMemory: await rows(db, 'SELECT id,client_id AS clientId,kind,text,source,created_at AS createdAt FROM venue_memory WHERE archived_at IS NULL ORDER BY created_at DESC LIMIT 400').catch(() => []),
    telegram: { configured: telegramReady(env), linked: Boolean(await missions.setting(db, 'telegram_chat_id')), bot: await botUsername(db, env) },
    reader: { gemini: Boolean(await missions.setting(db, 'gemini_api_key')), models: await missions.setting(db, 'gemini_models').then((v) => { try { return JSON.parse(v || '[]'); } catch { return []; } }) },
    agenda: parseAgenda(await missions.setting(db, AGENDA_KEY).catch(() => null)),
    initiatives: (await missions.initiatives(db).catch(() => [])).slice(0, 6).map(({ key, kind, venue, text, requestId, clientId }) => ({ key, kind, venue, text, requestId: requestId || null, clientId: clientId || null })),
    voice: { provider: (await missions.setting(db, 'voice_provider')) || '', voiceId: (await missions.setting(db, 'voice_id')) || '', hasKey: Boolean(await missions.setting(db, 'voice_api_key')) },
    proposals: proposals.map(({ diffJson, ...p }) => ({ ...p, diff: JSON.parse(diffJson) })),
    analyses: rawAnalyses.map(({ provenanceJson, warningsJson, ...entry }) => ({ ...entry,
      provenance: JSON.parse(provenanceJson), warnings: JSON.parse(warningsJson) })),
    livePrs, ownerDeliveries, media, deploy: deployInfo(env),
    approvals: await Promise.all(rawApprovals.map(async (approval) => {
      const draft = rawDrafts.find((entry) => entry.id === approval.draft_id);
      const request = requests.find((entry) => entry.id === approval.request_id);
      const current = draft ? await sha256Hex(draft.menuJson) : '';
      const stateNow = approvalState(approval, current, request?.kind);
      return { id: approval.id, draftId: approval.draft_id, requestId: approval.request_id, referenceCode: approval.reference_code,
        status: approval.status, recipient: approval.recipient, previewUrl: approval.preview_url, emailSubject: approval.email_subject,
        emailBody: approval.email_body, preparedAt: approval.prepared_at, sentAt: approval.sent_at, replyFrom: approval.reply_from,
        replyText: approval.reply_text, replyReceivedAt: approval.reply_received_at, approvedAt: approval.approved_at,
        approvalEvidence: approval.approval_evidence, activation: approval.activation, activationDate: approval.activation_date,
        activationNote: approval.activation_note, revision: approval.revision, stale: stateNow.stale, valid: stateNow.valid,
        activationMissing: stateNow.activationMissing,
        replyAssessment: approval.reply_text ? assessReply(approval.reply_text) : null,
        changeProposals: approval.status === 'modifiche_richieste' && approval.reply_text && draft
          ? proposeReplyChanges(approval.reply_text, JSON.parse(draft.menuJson)) : [] };
    }))
  };
}

// Foto per il menu (Premium): riconoscimento di Jarvis + proposta di posto calcolata sulla bozza attuale.
async function mediaRows(db, rawDrafts) {
  let list = [];
  try { list = await rows(db, 'SELECT m.*, x.filename, x.source AS material_source, x.text_preview AS material_note FROM media_items m JOIN materials x ON x.id=m.material_id WHERE x.archived_at IS NULL ORDER BY m.created_at ASC LIMIT 400'); }
  catch { return []; }
  const byRequest = new Map();
  for (const raw of list) { const row = { ...raw, label: parseLabel(raw.label_json), forWine: raw.material_source === CANTINA_SOURCE ? parseSourceNote(raw.material_note)?.wine || '' : '' }; byRequest.set(row.request_id, [...(byRequest.get(row.request_id) || []), row]); }
  const out = [];
  for (const [requestId, group] of byRequest) {
    const draft = rawDrafts.find((d) => d.requestId === requestId);
    const menu = draft ? JSON.parse(draft.menuJson) : null;
    const proposals = menu ? proposeTargets(menu, group) : new Map();
    for (const row of group) {
      const proposal = proposals.get(row.id) || null;
      const placed = row.status === 'confermata' && menu ? resolveTarget(menu, row.target, row.target_name) : null;
      out.push({ id: row.id, requestId, materialId: row.material_id, filename: row.filename, kind: row.kind, description: row.description || '',
        label: parseLabel(row.label_json), status: row.status, target: placed || row.target, targetLabel: menu && (placed || row.target) ? targetLabel(menu, placed || row.target) : '',
        withLabel: Boolean(row.with_label), publicUrl: row.public_url || '', uploaded: Boolean(row.public_url), cantina: row.material_source === CANTINA_SOURCE ? parseSourceNote(row.material_note) : null,
        proposal: proposal && { target: proposal.target, label: menu && proposal.target ? targetLabel(menu, proposal.target) : '', why: proposal.why, score: proposal.score } });
    }
  }
  return out;
}

// Jarvis autonomo: missioni affidate da Riccardo (vedi _lib/missions.js).
export const missions = createMissions({ action: (...args) => action(...args), auditedBatch, getOne, rows, now, uid, fetchImpl: (...args) => globalThis.fetch(...args) });
// «Parla con Jarvis» dalla Control Room: la frase passa dallo stesso cervello di Telegram (vedi
// _lib/cr-chat.js) e le risposte tornano qui invece di partire su Telegram. I pulsanti premuti nella
// Control Room valgono come i tocchi su Telegram, ma solo quelli che Jarvis ha offerto qui.
const missionDeps = { action: (...args) => action(...args), auditedBatch, getOne, rows, now, uid };
const FAKE_TG_TOKEN = `1000000:${'x'.repeat(35)}`;
export async function jarvisAsk(env, input = {}) {
  const db = env.DB;
  const text = String(input.text || '').replace(/\s+/g, ' ').trim().slice(0, 1000);
  let press = String(input.press || '').trim().slice(0, 64);
  assert(text || press, 'Scrivi o di’ qualcosa a Jarvis.');
  const chat = await missions.setting(db, 'telegram_chat_id');
  assert(chat, 'Jarvis non ha ancora un proprietario: collega prima Telegram da Strumenti → Collegamenti e voce di Jarvis.', 409);
  let offered = [];
  try { offered = JSON.parse(await missions.setting(db, 'cr_buttons') || '[]'); } catch { offered = []; }
  if (!Array.isArray(offered)) offered = [];
  if (press) assert(offered.includes(press), 'Questo pulsante non è più valido: chiedi di nuovo a Jarvis.', 409);
  // Risposta a voce a una domanda precisa (briefing, «Pronto per te»): «sì», «no», «la seconda» valgono come il
  // tocco su quei pulsanti. Pubblicare resta un tocco: «sì» non pubblica mai (vedi short-reply.js).
  const choose = !press && Array.isArray(input.choose) ? input.choose.filter((b) => Array.isArray(b) && typeof b[0] === 'string' && offered.includes(String(b[1]))).map(([label, data]) => [label.slice(0, 80), String(data)]).slice(0, 8) : [];
  if (choose.length) {
    const picked = pickButton(text, choose);
    if (picked?.tapOnly) return { messages: [{ kind: 'text', text: `Per sicurezza «${picked.tapOnly}» lo confermi tu toccando il pulsante.`, buttons: choose, say: `Per sicurezza ${picked.tapOnly} lo confermi tu toccando il pulsante.`, picked: 'tap' }] };
    if (picked?.data) press = picked.data;
  }
  const started = now();
  const capture = telegramCapture((...args) => globalThis.fetch(...args));
  const talk = createMissions({ ...missionDeps, fetchImpl: capture.fetchImpl, captured: true });
  // Senza token Telegram Jarvis non «manda» nulla: un token finto basta, tanto le chiamate restano qui.
  const tgEnv = telegramReady(env) ? env : Object.assign(Object.create(env), { TELEGRAM_BOT_TOKEN: FAKE_TG_TOKEN });
  await talk.telegramUpdate(db, tgEnv, press
    ? { callback_query: { id: `cr-${uid()}`, data: press, message: { chat: { id: chat } } } }
    : { message: { chat: { id: chat, type: 'private' }, text } });
  const fresh = capture.messages.flatMap((m) => (m.buttons || []).map(([, data]) => data));
  if (fresh.length || press) await missions.putSetting(db, 'cr_buttons', JSON.stringify([...new Set([...fresh, ...offered.filter((d) => d !== press)])].slice(0, 60)));
  const messages = capture.messages.map((m) => ({ ...m, say: m.kind === 'text' || m.kind === 'note' ? spokenText(m.text) : '' }));
  if (!messages.length) messages.push({ kind: 'text', text: 'Fatto.', buttons: [], say: 'Fatto.' });
  // Anteprima dal vivo: il menu come lo vedrà il cliente, con la modifica appena fatta segnata.
  const card = await liveCard(db, env, { started, press }).catch(() => null);
  if (card) {
    const owner = messages.find((m) => (m.buttons || []).some(([, data]) => /^(?:undo|peek|affq):/.test(data) && data.endsWith(card.draftId))) || messages.findLast((m) => m.kind === 'text') || messages[messages.length - 1];
    owner.card = card;
  }
  return { messages, ...(press && input.choose ? { pressed: press } : {}) };
}
// Telefonata con Jarvis (vedi _lib/phone.js): l'agente di ElevenLabs passa qui le frasi di Riccardo con la chiave
// di quella chiamata. Stesso cervello della Control Room; «sì», «no», «la seconda» valgono come il tocco sui
// pulsanti dell'ultima risposta. Pubblicare resta un tocco: quel pulsante arriva su Telegram.
const PHONE_KEY_MS = 30 * 60 * 1000;
const tapOnTelegram = (buttons) => (buttons || []).some(([, data]) => String(data).split(':')[0] === 'pub');
export async function jarvisPhone(env, input = {}) {
  const db = env.DB;
  let saved = null; try { saved = JSON.parse(await missions.setting(db, 'phone_call_key') || 'null'); } catch { saved = null; }
  const fresh = saved?.key && Date.now() - Date.parse(saved.at || '') < PHONE_KEY_MS;
  if (!fresh || !sameSecret(String(input.chiave || ''), saved.key)) return { ok: false, status: 403, risposta: 'Questa telefonata non è autorizzata ad agire.' };
  const text = String(input.richiesta || '').replace(/\s+/g, ' ').trim().slice(0, 1000);
  if (!text) return { ok: true, risposta: 'Non ho capito la richiesta: ripetila.' };
  let buttons = []; try { buttons = JSON.parse(await missions.setting(db, 'phone_buttons') || '[]'); } catch { buttons = []; }
  const out = await jarvisAsk(env, { text, choose: Array.isArray(buttons) ? buttons : [] });
  const asked = out.messages.filter((m) => m.buttons?.length).at(-1)?.buttons || [];
  await missions.putSetting(db, 'phone_buttons', JSON.stringify(asked.filter(([, data]) => String(data).split(':')[0] !== 'pub')));
  // Su Telegram arriva quello che al telefono non si può dire: link (anteprime, menu), foto (QR), file e la
  // domanda con il pulsante di pubblicazione, che si conferma solo toccando.
  const chat = await missions.setting(db, 'telegram_chat_id');
  let sentToTelegram = false, sentPublish = false;
  if (chat && telegramReady(env)) {
    for (const m of out.messages) {
      const publish = tapOnTelegram(m.buttons);
      try {
        if ((m.kind === 'image' || m.kind === 'file') && String(m.src || '').startsWith('data:')) {
          const bytes = Uint8Array.from(atob(m.src.split(',')[1] || ''), (c) => c.charCodeAt(0));
          if (m.kind === 'image') await sendPhoto(env, chat, bytes, m.text || 'Dalla telefonata.');
          else await sendDocument(env, chat, bytes, m.name || 'file', m.src.slice(5, m.src.indexOf(';')) || 'application/octet-stream', m.text || 'Dalla telefonata.');
          sentToTelegram = true;
        } else if (publish || /https?:\/\//.test(m.text || '')) {
          await sendTelegram(env, chat, m.picked === 'tap' ? 'Dalla telefonata: tocca qui per confermare.' : `☎️ Dalla telefonata\n\n${m.text}`, m.buttons?.length ? m.buttons : null);
          sentToTelegram = true; sentPublish ||= publish;
        }
      } catch { /* la telefonata continua lo stesso */ }
    }
    // Il resto (risposte e azioni fatte a voce) resta scritto anche su Telegram, con la richiesta detta al telefono:
    // Riccardo ritrova lì cosa ha chiesto e cosa ha fatto Jarvis.
    const rest = out.messages.filter((m) => m.kind === 'text' && m.picked !== 'tap' && !tapOnTelegram(m.buttons) && !/https?:\/\//.test(m.text || '')).map((m) => m.text).filter(Boolean);
    if (rest.length) {
      try { await sendTelegram(env, chat, `☎️ Dalla telefonata: «${text.slice(0, 200)}»\n\n${rest.join('\n\n').slice(0, 3000)}`, null); } catch { /* la telefonata continua lo stesso */ }
    }
  }
  const said = out.messages.map((m) => (m.picked === 'tap' ? '' : m.say)).filter(Boolean).join(' ');
  const options = asked.filter(([, data]) => String(data).split(':')[0] !== 'pub').map(([label]) => label);
  const risposta = [said, options.length ? `Riccardo può rispondere: ${options.join(', ')}.` : '', sentPublish ? 'La pubblicazione si conferma solo toccando il pulsante che ho appena mandato su Telegram.' : sentToTelegram ? 'Link e immagini li ho appena mandati su Telegram.' : ''].filter(Boolean).join(' ');
  return { ok: true, risposta: risposta.slice(0, 1500) || 'Fatto.' };
}
// Occhiali (web app sugli occhiali Meta Display e pagina del telefono, vedi _lib/glasses.js): stesso cervello della
// Control Room con la chiave creata da /occhiali. Sulle lenti arrivano testo e pulsanti; link, foto, file e la
// pubblicazione (che si conferma solo toccando) vanno su Telegram. L'ultima risposta resta salvata: gli occhiali
// la leggono anche quando la domanda arriva dal telefono.
export async function jarvisGlasses(env, input = {}) {
  const db = env.DB;
  let saved = null; try { saved = JSON.parse(await missions.setting(db, GLASSES_KEY) || 'null'); } catch { saved = null; }
  if (!saved?.key || !sameSecret(String(input.chiave || ''), saved.key)) return { ok: false, status: 403, error: 'Occhiali non collegati: scrivi /occhiali a Jarvis su Telegram.' };
  const readLast = async () => { try { return JSON.parse(await missions.setting(db, GLASSES_LAST) || 'null'); } catch { return null; } };
  const readFeed = async () => { try { const feed = JSON.parse(await missions.setting(db, GLASSES_FEED) || '[]'); return Array.isArray(feed) ? feed : []; } catch { return []; } };
  if (input.azione === 'ultimo') {
    const last = await readLast();
    // Con dopoAvviso gli occhiali ricevono anche gli avvisi arrivati su Telegram dopo l'ultimo visto.
    const alerts = 'dopoAvviso' in input ? feedAfter(await readFeed(), String(input.dopoAvviso || '')) : {};
    return { ok: true, ultimo: last && last.id !== String(input.dopo || '') ? last : null, ...alerts };
  }
  // «Pronto per te»: le decisioni già preparate, una per una (stessi pulsanti della Control Room, mai la pubblicazione).
  if (input.azione === 'pronto') {
    const { items } = await jarvisReady(env);
    return { ok: true, items: items.map((item) => ({ kind: item.kind, text: glassesText(item.text), say: item.say || '', buttons: glassesButtons(item.buttons) })).filter((item) => item.text) };
  }
  const text = String(input.text || '').replace(/\s+/g, ' ').trim().slice(0, 1000);
  const press = String(input.press || '').trim().slice(0, 64);
  if (!text && !press) return { ok: false, status: 422, error: 'Di’ o scegli qualcosa.' };
  const remember = async (domanda, messages) => {
    const last = { id: uid(), at: now(), domanda: domanda.slice(0, 200), messages };
    await missions.putSetting(db, GLASSES_LAST, JSON.stringify(last));
    return { ok: true, ...last };
  };
  // La chiave si cambia solo da Telegram; pubblicare resta un tocco su Telegram.
  if (/^\/?occhiali\b/i.test(text)) return remember(text, [{ kind: 'text', text: 'La chiave degli occhiali si cambia solo da Telegram.', say: 'La chiave degli occhiali si cambia solo da Telegram.', buttons: [] }]);
  if (press.split(':')[0] === 'pub') return { ok: false, status: 409, error: 'La pubblicazione si conferma solo su Telegram.' };
  // Un pulsante di un avviso arrivato su Telegram vale anche dalle lenti, come il tocco su Telegram.
  const alertButtons = press ? (await readFeed()).flatMap((item) => item.buttons || []) : [];
  if (press && alertButtons.some(([, data]) => data === press)) {
    let offered = []; try { offered = JSON.parse(await missions.setting(db, 'cr_buttons') || '[]'); } catch { offered = []; }
    await missions.putSetting(db, 'cr_buttons', JSON.stringify([...new Set([press, ...(Array.isArray(offered) ? offered : [])])].slice(0, 60)));
  }
  const label = press ? [...((await readLast())?.messages || []).flatMap((m) => m.buttons || []), ...alertButtons].find(([, data]) => data === press)?.[0] || 'Pulsante' : text;
  let out;
  try { out = await jarvisAsk(env, { text, press }); }
  catch (error) { return { ok: false, status: error?.status || 500, error: String(error?.message || 'Jarvis non risponde.').slice(0, 200) }; }
  const chat = await missions.setting(db, 'telegram_chat_id');
  let sentToTelegram = false, sentPublish = false;
  if (chat && telegramReady(env)) {
    for (const m of out.messages) {
      const publish = tapOnTelegram(m.buttons);
      try {
        if ((m.kind === 'image' || m.kind === 'file') && String(m.src || '').startsWith('data:')) {
          const bytes = Uint8Array.from(atob(m.src.split(',')[1] || ''), (c) => c.charCodeAt(0));
          if (m.kind === 'image') await sendPhoto(env, chat, bytes, m.text || 'Dagli occhiali.');
          else await sendDocument(env, chat, bytes, m.name || 'file', m.src.slice(5, m.src.indexOf(';')) || 'application/octet-stream', m.text || 'Dagli occhiali.');
          sentToTelegram = true;
        } else if (publish || /https?:\/\//.test(m.text || '')) {
          await sendTelegram(env, chat, `👓 Dagli occhiali\n\n${m.text}`, m.buttons?.length ? m.buttons : null);
          sentToTelegram = true; sentPublish ||= publish;
        }
      } catch { /* sulle lenti la risposta arriva lo stesso */ }
    }
  }
  const messages = out.messages.filter((m) => m.kind === 'text' || m.kind === 'note').map((m) => ({
    kind: m.kind, text: glassesText(m.text), say: m.say || '',
    buttons: (m.buttons || []).filter(([, data]) => String(data).split(':')[0] !== 'pub').slice(0, 8)
  })).filter((m) => m.text || m.buttons.length);
  if (sentPublish) messages.push({ kind: 'note', text: 'Per pubblicare tocca il pulsante che ti ho mandato su Telegram.', say: 'Per pubblicare tocca il pulsante che ti ho mandato su Telegram.', buttons: [] });
  else if (sentToTelegram) messages.push({ kind: 'note', text: 'Link e immagini sono su Telegram.', say: '', buttons: [] });
  if (!messages.length) messages.push({ kind: 'text', text: 'Fatto.', say: 'Fatto.', buttons: [] });
  return remember(label, messages);
}
// «Pronto per te» e briefing a voce: le decisioni che Jarvis ha già preparato, ognuna con i suoi pulsanti.
// I pulsanti valgono come quelli offerti nella conversazione (stesso elenco cr_buttons).
export async function jarvisReady(env) {
  const db = env.DB;
  const items = (await missions.readyItems(db, env)).map((item) => ({ kind: item.kind, requestId: item.requestId || null, text: item.text, say: spokenText(item.text), buttons: (item.buttons || []).map(([label, data]) => [String(label), String(data)]) }));
  const fresh = items.flatMap((item) => item.buttons.map(([, data]) => data));
  if (fresh.length) {
    let offered = []; try { offered = JSON.parse(await missions.setting(db, 'cr_buttons') || '[]'); } catch { offered = []; }
    await missions.putSetting(db, 'cr_buttons', JSON.stringify([...new Set([...fresh, ...(Array.isArray(offered) ? offered : [])])].slice(0, 60)));
  }
  return { items };
}
/** La bozza toccata da questa richiesta, confrontata con com'era prima (o con il menu online). */
async function liveCard(db, env, { started, press }) {
  const DRAFT = 'SELECT d.id,d.request_id,d.slug,d.menu_json,d.updated_at,r.kind,r.created_at AS request_at,c.name AS client_name FROM drafts d JOIN requests r ON r.id=d.request_id LEFT JOIN clients c ON c.id=r.client_id';
  if (press && !press.startsWith('peek:')) return null;
  const draft = press ? await getOne(db, `${DRAFT} WHERE d.id=?`, press.slice(5)) : await getOne(db, `${DRAFT} WHERE d.updated_at>=? ORDER BY d.updated_at DESC LIMIT 1`, started);
  if (!draft) return null;
  const menu = JSON.parse(draft.menu_json || '{}');
  const title = /^nuovo contatto/i.test(draft.client_name || '') ? '' : draft.client_name;
  if (press) return previewCard({ menu, title, draftId: draft.id, requestId: draft.request_id, mode: 'bozza' });
  let before = null, mode = 'modifica';
  let undo = null; try { undo = JSON.parse(await missions.setting(db, 'draft_undo') || 'null'); } catch {}
  if (undo?.draftId === draft.id && String(undo.at) >= started) before = JSON.parse(undo.menu_json || 'null');
  else if (String(draft.request_at) >= started && ['aggiornamento', 'prezzo'].includes(draft.kind) && String(env?.GITHUB_PROVIDER || 'mock').trim() === 'live') {
    const live = await readCurrentMenu(env, draft.slug, typeof (env?.GITHUB_FETCH || env?.fetch) === 'function' ? { fetch: env.GITHUB_FETCH || env.fetch } : {}).catch(() => null);
    if (live?.exists) { before = live.menu; mode = 'online'; }
  } else if (String(draft.request_at) >= started) mode = 'nuova';
  if (!before && mode === 'modifica') mode = 'bozza';
  return previewCard({ menu, before, title, draftId: draft.id, requestId: draft.request_id, mode });
}
// Orecchio di Jarvis per la Control Room: la frase registrata (WAV) diventa testo con Whisper su Workers AI.
export async function jarvisHear(env, bytes) {
  assert(bytes?.length > 1000, 'Non ho sentito nulla.');
  const heard = await transcribe(env.AI, bytes);
  assert(heard.ok, `Perdona, ${heard.reason}.`);
  return { text: heard.text.slice(0, 1000) };
}
// Voce di Jarvis (ElevenLabs) per la Control Room: solo se Riccardo la accende nel foglio, perché consuma crediti.
export async function jarvisVoice(env, input = {}) {
  const db = env.DB;
  const text = spokenText(input.text);
  assert(text, 'Niente da dire.');
  const settings = { provider: await missions.setting(db, 'voice_provider'), apiKey: await readSealedSetting(env, missions.setting, missions.putSetting, db, 'voice_api_key'), voiceId: await missions.setting(db, 'voice_id') };
  const audio = settings.provider && settings.apiKey ? await speak(settings, text) : null;
  if (!audio?.length) return new Response(null, { status: 204 });
  return new Response(audio, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, no-store' } });
}
// Dialogo dal vivo con Jarvis (agente ElevenLabs): la pagina riceve un indirizzo firmato e la situazione
// di partenza; la chiave ElevenLabs resta qui. Consuma minuti: parte solo dal tocco «Dal vivo».
export async function jarvisLive(env, { fetchImpl = (...args) => globalThis.fetch(...args) } = {}) {
  const db = env.DB;
  const provider = await missions.setting(db, 'voice_provider');
  const apiKey = await readSealedSetting(env, missions.setting, missions.putSetting, db, 'voice_api_key');
  assert(provider === 'elevenlabs' && apiKey, 'Per il dialogo dal vivo serve la voce di ElevenLabs: impostala in Sistema → Notifiche.', 409);
  const voiceId = await missions.setting(db, 'voice_id');
  let agentId = await missions.setting(db, 'cr_live_agent_id');
  let url;
  try {
    agentId = await ensureLiveAgent(fetchImpl, apiKey, { agentId, voiceId });
    url = await liveSignedUrl(fetchImpl, apiKey, agentId);
  } catch (error) {
    if (error?.status === 401) throw Object.assign(new Error('ElevenLabs rifiuta la chiave: serve il permesso «Conversational AI» (Agents).'), { status: 409 });
    // Agente cancellato da ElevenLabs: se ne crea uno nuovo, una volta.
    if (!agentId || ![404, 422].includes(error?.status)) throw Object.assign(new Error(`Il dialogo dal vivo non parte: ${String(error?.message || 'errore').slice(0, 200)}`), { status: 502 });
    agentId = await ensureLiveAgent(fetchImpl, apiKey, { voiceId });
    url = await liveSignedUrl(fetchImpl, apiKey, agentId);
  }
  await missions.putSetting(db, 'cr_live_agent_id', agentId);
  const situation = await missions.statusText(db, env).catch(() => '');
  return { url, situation: String(situation || 'Nessuna novità.').slice(0, 3000) };
}
async function missionRows(db) {
  try { return await rows(db, 'SELECT id,request_id AS requestId,draft_id AS draftId,status,note,rounds,step_started_at AS stepStartedAt,updated_at AS updatedAt FROM jarvis_missions ORDER BY updated_at DESC LIMIT 200'); }
  catch (error) { if (/no such table/i.test(String(error?.message))) return []; throw error; }
}
export const textOf = (value) => (typeof value === 'string' ? value : value && typeof value === 'object' ? value.it || '' : '').trim();
// «Rifai la bozza» non riuscito: si rimettono la bozza e le sue versioni esattamente come erano.
async function restoreDraft(db, saved) {
  if (!saved?.draft) return;
  const insert = (table, row) => { const cols = Object.keys(row); return db.prepare(`INSERT OR IGNORE INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).bind(...cols.map((c) => row[c])); };
  await db.batch([insert('drafts', saved.draft), ...saved.versions.map((v) => insert('draft_versions', v))]);
}
async function restoreAfterRebuild(db, env, requestId, newId, oldJson) {
  if (!newId || !oldJson) return { restored: 0, skipped: 0 };
  let old; try { old = JSON.parse(oldJson); } catch { return { restored: 0, skipped: 0 }; }
  const current = async () => getOne(db, 'SELECT id,revision,menu_json FROM drafts WHERE id=?', newId);
  const fresh = JSON.parse((await current()).menu_json);
  const ops = [];
  const premium = old.premium || {};
  if (fresh.premium && premium.direzione && premium.colori) ops.push({ tipo: 'aspetto', direzione: premium.direzione, colori: premium.colori });
  if (fresh.premium && textOf(premium.motto) && textOf(premium.motto) !== textOf(fresh.premium.motto)) ops.push({ tipo: 'motto', nome: textOf(premium.motto) });
  if (fresh.premium && textOf(premium.storia) && textOf(premium.storia) !== textOf(fresh.premium.storia)) ops.push({ tipo: 'storia', nome: textOf(premium.storia) });
  for (const campo of ['sottotitolo', 'indirizzo', 'telefono', 'instagram', 'maps', 'orari']) {
    if (textOf(old[campo]) && textOf(old[campo]) !== textOf(fresh[campo])) ops.push({ tipo: 'locale', campo, nome: textOf(old[campo]) });
  }
  let restored = 0, skipped = 0, applied = false;
  const apply = async (list) => {
    if (!list.length) return;
    const row = await current();
    await action(db, 'editDraftOps', { id: row.id, revision: row.revision, ops: list, source: 'Ripristino dopo «Rifai la bozza»' }, env);
    applied = true;
  };
  await apply(ops); restored += ops.length;
  let log = []; try { log = JSON.parse((await getOne(db, 'SELECT value FROM jarvis_settings WHERE key=?', editLogKey(requestId)))?.value || '[]'); } catch { log = []; }
  for (const entry of Array.isArray(log) ? log : []) {
    const row = await current();
    const { keep, skipped: dropped } = replayableOps(JSON.parse(row.menu_json), entry.ops, entry.fp);
    skipped += dropped.length;
    try { await apply(keep); restored += keep.length; } catch { skipped += keep.length; }
  }
  if (applied) { try { const row = await current(); await action(db, 'translateDraft', { id: row.id, revision: row.revision }, env); } catch { /* inglese da completare in Revisione */ } }
  return { restored, skipped };
}
async function action(db, type, input, env = {}) {
  const p = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const privateResult = await runPrivateIntegrationAction({
    db, env, auditedBatch, getOne, rows, now, uid
  }, type, p);
  if (privateResult !== null) return { state: await state(db, env), result: privateResult };
  let result = {};
  if (type === 'createClient') {
    const name = clean(p.name, 140, 'Nome cliente');
    const email = p.email ? clean(p.email, 254, 'Email') : null;
    const phone = p.phone ? normalizePhone(clean(p.phone, 40, 'Telefono')) : null;
    assert(!p.phone || phone, 'Telefono non valido: scrivi tutte le cifre, per esempio 333 1234567.');
    assert(!email || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), 'Email non valida.');
    const plan = p.plan || 'da_definire';
    assert(plans.has(plan), 'Piano non valido.');
    const paymentStatus = optional(p.paymentStatus, 30, 'Stato pagamento');
    assert(!paymentStatus || ['da_verificare', 'in_prova', 'attivo', 'in_scadenza', 'scaduto'].includes(paymentStatus), 'Stato pagamento non verificato.');
    const id = uid(), timestamp = now();
    await auditedBatch(db, [db.prepare('INSERT INTO clients (id,name,email,phone,contact_name,contact_role,plan,payment_status,menu_id,menu_url,internal_notes,trial_ends_at,renewal_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(id, name, email, phone, optional(p.contactName, 140, 'Referente'), optional(p.contactRole, 80, 'Ruolo'), plan, paymentStatus,
        optional(p.menuId, 64, 'Menu ID'), optionalMenuUrl(p.menuUrl), optional(p.internalNotes, 3_000, 'Note') || '',
        optionalDate(p.trialEndsAt), optionalDate(p.renewalAt), timestamp, timestamp)], 'client.create', `Cliente registrato: ${name}.`, null,
      { sql: 'SELECT 1 FROM clients WHERE id=?', args: [id] });
    result = { id };
  } else if (type === 'updateClient') {
    const id = identifier(p.id), revision = Number(p.revision);
    const current = await getOne(db, 'SELECT * FROM clients WHERE id=?', id);
    assert(current, 'Cliente non trovato.', 404);
    assert(revision === current.revision, 'Scheda cliente modificata da un’altra sessione. Ricarica.', 409);
    const patch = p.patch && typeof p.patch === 'object' && !Array.isArray(p.patch) ? p.patch : {};
    assert(Object.keys(patch).length > 0 && Object.keys(patch).every((key) => ['name', 'email', 'phone', 'contactName', 'contactRole', 'plan', 'paymentStatus', 'menuId', 'menuUrl', 'internalNotes', 'trialEndsAt', 'renewalAt'].includes(key)), 'Campi cliente non modificabili.');
    const value = (key, old, limit, label) => key in patch ? optional(patch[key], limit, label) : old;
    const name = 'name' in patch ? clean(patch.name, 140, 'Nome locale') : current.name;
    const email = value('email', current.email, 254, 'Email');
    const typedPhone = value('phone', current.phone, 40, 'Telefono');
    const phone = 'phone' in patch && typedPhone ? normalizePhone(typedPhone) : typedPhone;
    assert(!typedPhone || phone, 'Telefono non valido: scrivi tutte le cifre, per esempio 333 1234567.');
    const plan = 'plan' in patch ? patch.plan : current.plan;
    const paymentStatus = value('paymentStatus', current.payment_status, 30, 'Stato pagamento');
    assert(!email || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), 'Email non valida.');
    assert(plans.has(plan) && (!paymentStatus || ['da_verificare', 'in_prova', 'attivo', 'in_scadenza', 'scaduto'].includes(paymentStatus)), 'Piano o stato pagamento non valido.');
    const stamp = now();
    const [updated] = await auditedBatch(db, [db.prepare('UPDATE clients SET name=?,email=?,phone=?,contact_name=?,contact_role=?,plan=?,payment_status=?,menu_id=?,menu_url=?,internal_notes=?,trial_ends_at=?,renewal_at=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?')
      .bind(name, email, phone, value('contactName', current.contact_name, 140, 'Referente'), value('contactRole', current.contact_role, 80, 'Ruolo'), plan,
        paymentStatus, value('menuId', current.menu_id, 64, 'Menu ID'), 'menuUrl' in patch ? optionalMenuUrl(patch.menuUrl) : current.menu_url,
        value('internalNotes', current.internal_notes, 3_000, 'Note') || '',
        'trialEndsAt' in patch ? optionalDate(patch.trialEndsAt) : current.trial_ends_at,
        'renewalAt' in patch ? optionalDate(patch.renewalAt) : current.renewal_at, stamp, id, revision)],
      'client.update', `Scheda cliente aggiornata: ${name}.`, null,
      { sql: 'SELECT 1 FROM clients WHERE id=? AND revision=? AND updated_at=?', args: [id, revision + 1, stamp] });
    assert(updated.meta.changes === 1, 'Scheda cliente modificata da un’altra sessione. Ricarica.', 409);
    result = { id };
  } else if (type === 'createRequest') {
    const clientId = identifier(p.clientId);
    assert(await getOne(db, 'SELECT id FROM clients WHERE id=?', clientId), 'Cliente non trovato.', 404);
    const subject = clean(p.subject, 180, 'Oggetto');
    const sourceText = clean(p.sourceText ?? '', 50_000, 'Materiale', false);
    const sourceChannel = clean(p.sourceChannel, 30, 'Canale');
    const { category, kind, plan } = resolveCategory({ category: p.category, kind: p.kind, plan: p.plan || 'da_definire' });
    assert(kinds.has(kind), 'Tipo pratica non valido.');
    assert(channels.has(sourceChannel) && plans.has(plan), 'Canale o piano non valido.');
    const id = uid(), timestamp = now();
    const categoryColumn = category ? ',category' : '', categoryMark = category ? ',?' : '';
    await auditedBatch(db, [db.prepare(`INSERT INTO requests (id,client_id,subject,source_channel,source_text,kind,status,plan,contact_name,contact_role,contact_info,internal_notes,menu_id,public_url,next_step,follow_up_at,revision,created_at,updated_at${categoryColumn}) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?${categoryMark})`)
      .bind(id, clientId, subject, sourceChannel, sourceText, kind, 'nuova', plan, optional(p.contactName, 140, 'Referente'),
        optional(p.contactRole, 80, 'Ruolo'), optional(p.contactInfo, 254, 'Contatto'), optional(p.internalNotes, 3_000, 'Note') || '',
        optional(p.menuId, 64, 'Menu ID'), optionalMenuUrl(p.publicUrl), optional(p.nextStep, 240, 'Prossimo passo'), optionalDate(p.followUpAt),
        1, timestamp, timestamp, ...(category ? [category] : []))], 'request.create', `Pratica ${category || kind} (${plan}): ${subject}.`, id,
      { sql: 'SELECT 1 FROM requests WHERE id=?', args: [id] });
    result = { id };
  } else if (type === 'updateRequest') {
    const id = identifier(p.id), revision = Number(p.revision);
    const current = await getOne(db, 'SELECT * FROM requests WHERE id=?', id);
    assert(current, 'Pratica non trovata.', 404);
    assert(Number.isInteger(revision) && revision === current.revision, 'Pratica modificata da un’altra sessione. Ricarica.', 409);
    assert(!['completata', 'archiviata', 'chiusa'].includes(current.status), 'Pratica chiusa: non modificabile.', 409);
    const linkedDraft = await getOne(db, 'SELECT status FROM drafts WHERE request_id=?', id);
    assert(!linkedDraft || !['pr_simulata', 'pubblicazione_simulata'].includes(linkedDraft.status), 'Proposta già preparata: crea una nuova pratica per modificare le fonti.', 409);
    const patch = p.patch && typeof p.patch === 'object' && !Array.isArray(p.patch) ? p.patch : {};
    assert(Object.keys(patch).length > 0 && Object.keys(patch).every((key) => ['subject', 'sourceText', 'sourceChannel', 'kind', 'status', 'plan', 'contactName', 'contactRole', 'contactInfo', 'internalNotes', 'menuId', 'publicUrl', 'nextStep', 'followUpAt', 'category'].includes(key)), 'Campi non modificabili.');
    const subject = 'subject' in patch ? clean(patch.subject, 180, 'Oggetto') : current.subject;
    const sourceText = 'sourceText' in patch ? clean(patch.sourceText, 50_000, 'Materiale', false) : current.source_text;
    const sourceChannel = 'sourceChannel' in patch ? clean(patch.sourceChannel, 30, 'Canale') : current.source_channel;
    const status = 'status' in patch ? patch.status : current.status;
    let requestedCategory = 'category' in patch ? patch.category : (current.category ?? null);
    const requestedPlan = 'plan' in patch ? patch.plan : current.plan;
    // Se cambia solo il piano di un nuovo menu, la categoria segue il piano scelto.
    if (!('category' in patch) && 'plan' in patch && typeof requestedCategory === 'string' && requestedCategory.startsWith('nuovo_'))
      requestedCategory = plans.has(requestedPlan) && requestedPlan !== 'da_definire' ? `nuovo_${requestedPlan}` : requestedCategory;
    const resolved = resolveCategory({ category: requestedCategory, kind: 'kind' in patch ? patch.kind : current.kind, plan: requestedPlan });
    const kind = resolved.kind, plan = resolved.plan, category = resolved.category;
    const writeCategory = 'category' in patch || category !== (current.category ?? null);
    assert(kinds.has(kind) && channels.has(sourceChannel) && plans.has(plan), 'Canale, tipo o piano non valido.');
    if ('status' in patch) {
      assert(!['approvata', 'pronta_pubblicazione'].includes(current.status), 'Stato approvato: per ricominciare modifica la fonte.', 409);
      assert(statuses.has(status), 'Stato approvativo non impostabile manualmente.');
    }
    const contactName = 'contactName' in patch ? optional(patch.contactName, 140, 'Referente') : current.contact_name;
    const contactRole = 'contactRole' in patch ? optional(patch.contactRole, 80, 'Ruolo') : current.contact_role;
    const contactInfo = 'contactInfo' in patch ? optional(patch.contactInfo, 254, 'Contatto') : current.contact_info;
    const internalNotes = 'internalNotes' in patch ? optional(patch.internalNotes, 3_000, 'Note') || '' : current.internal_notes;
    const menuId = 'menuId' in patch ? optional(patch.menuId, 64, 'Menu ID') : current.menu_id;
    const publicUrl = 'publicUrl' in patch ? optionalMenuUrl(patch.publicUrl) : current.public_url;
    const nextStep = 'nextStep' in patch ? optional(patch.nextStep, 240, 'Prossimo passo') : current.next_step;
    const followUpAt = 'followUpAt' in patch ? optionalDate(patch.followUpAt) : current.follow_up_at;
    const changedSource = sourceText !== current.source_text;
    const nextStatus = changedSource ? 'in_revisione' : status;
    const stamp = now();
    const writes = [db.prepare(`UPDATE requests SET subject=?,source_text=?,source_channel=?,kind=?,status=?,plan=?,contact_name=?,contact_role=?,contact_info=?,internal_notes=?,menu_id=?,public_url=?,next_step=?,follow_up_at=?,${writeCategory ? 'category=?,' : ''}revision=revision+1,updated_at=? WHERE id=? AND revision=?`)
      .bind(subject, sourceText, sourceChannel, kind, nextStatus, plan, contactName, contactRole, contactInfo, internalNotes, menuId, publicUrl, nextStep, followUpAt, ...(writeCategory ? [category] : []), stamp, id, revision)];
    if (changedSource) writes.push(db.prepare("UPDATE drafts SET checks_json=?,status='revisione',revision=revision+1,updated_at=? WHERE request_id=? AND status IN ('bozza','revisione','pronta_pr') AND EXISTS (SELECT 1 FROM requests WHERE id=? AND revision=? AND updated_at=?)")
      .bind(JSON.stringify(checksDefault()), stamp, id, id, revision + 1, stamp));
    const [outcome] = await auditedBatch(db, writes, 'request.update', changedSource ? 'Fonte aggiornata: verifiche bozza azzerate.' : 'Dati pratica aggiornati.', id,
      { sql: 'SELECT 1 FROM requests WHERE id=? AND revision=? AND updated_at=?', args: [id, revision + 1, stamp] });
    assert(outcome.meta.changes === 1, 'Pratica modificata da un’altra sessione. Ricarica.', 409);
    result = { id };
  } else if (type === 'generateDraft') {
    const requestId = identifier(p.requestId);
    const request = await getOne(db, 'SELECT r.*, c.name AS client_name,c.menu_id AS client_menu_id,c.plan AS client_plan FROM requests r JOIN clients c ON c.id=r.client_id WHERE r.id=?', requestId);
    assert(request, 'Pratica non trovata.', 404);
    assert(!await getOne(db, 'SELECT id FROM drafts WHERE request_id=?', requestId), 'Esiste già una bozza per questa pratica.', 409);
    // Aggiornamento di un menu attivo: il piano è quello del cliente (scheda cliente), non va riscelto.
    const isUpdate = ['aggiornamento', 'prezzo'].includes(request.kind);
    const inheritedPlan = isUpdate && !PLAN_RULES[request.plan] && PLAN_RULES[request.client_plan] ? request.client_plan : null;
    if (inheritedPlan) request.plan = inheritedPlan;
    const planBlock = isUpdate && !PLAN_RULES[request.plan] ? 'Piano del cliente non registrato: impostalo nella scheda cliente (Standard, Annuale o Premium), poi genera la bozza.' : draftBlocker(request.plan);
    assert(!planBlock, planBlock, 422);
    // Pratica importata e non classificata (kind 'altro', nessuna categoria): chiedere la categoria, non il Menu ID.
    assert(!(request.kind === 'altro' && !request.category), 'Scegli la categoria della pratica (per esempio “Nuovo menu Standard”) e salva prima di generare la bozza.', 422);
    if (request.kind !== 'nuovo') assert(request.menu_id || request.client_menu_id, 'Aggiornamento: serve il Menu ID esistente per preservare il QR.', 422);
    // Contatto Gmail non attestato: per un menu nuovo usa solo una riga esplicita "Locale: …" del testo.
    // La scheda cliente resta invariata; il nome va confermato in revisione.
    const emailVenue = request.kind === 'nuovo' ? venueFromSource(request.source_text) : '';
    const placeholder = request.client_name === 'Nuovo contatto email';
    // Riga "Locale:" diversa dal cliente collegato (es. stesso mittente, altro locale): decide Riccardo
    // impostando nella pratica il Menu ID; senza quella scelta non si genera.
    const mismatch = emailVenue && !placeholder && slugify(emailVenue) !== slugify(request.client_name);
    assert(!mismatch || request.menu_id, `L’email indica il locale «${emailVenue}», ma il cliente collegato è «${request.client_name}». Se è un locale nuovo, imposta nella pratica il Menu ID (per esempio ${slugify(emailVenue)}); se è lo stesso locale, non è un menu nuovo: scegli la categoria di aggiornamento adatta. Poi salva e genera.`, 409);
    const sourceVenue = emailVenue && (placeholder || (mismatch && slugify(request.menu_id) === slugify(emailVenue))) ? emailVenue : '';
    const venue = sourceVenue || request.client_name;
    const desiredSlug = request.menu_id || (request.kind !== 'nuovo' ? request.client_menu_id : venue);
    if (request.kind === 'nuovo') await assertSlugFree(db, slugify(desiredSlug), requestId, request.client_id);
    // Foto e PDF già letti (da Jarvis o trascritti a mano): si aggiungono in coda al testo della
    // pratica; la provenienza indica il file e la riga, non la riga del testo combinato.
    const allAnalyses = await rows(db, "SELECT a.source_text AS text,a.provenance_json AS prov,m.filename FROM material_analyses a JOIN materials m ON m.id=a.material_id WHERE a.request_id=? AND m.archived_at IS NULL AND a.status IN ('needs_review','complete') AND length(a.source_text)>0 ORDER BY m.created_at, a.created_at", requestId);
    const { kept: analyses, repeated: repeatedPages } = dropRepeatedPages(allAnalyses);
    // Email a capo automatico (~75 caratteri): le righe spezzate si riuniscono, il numero di righe resta uguale.
    const emailSource = prepareEmailSource(request.source_text);
    let combinedSource = emailSource;
    const segments = [], apartMenus = [];
    for (const analysis of analyses) {
      // Un file che comincia con piatti senza titolo non deve finire nell'ultima sezione del file precedente: apre l'elenco senza titolo.
      const firstLine = String(analysis.text).split(/\r?\n/).find((l) => l.trim());
      if (combinedSource.trim() && firstLine && !/^\s*#/.test(firstLine)) combinedSource += `\n# ${DEFAULT_SECTION}`;
      const start = combinedSource.split(/\r?\n/).length + 1;
      // Menu a parte in foto (menu-del-pranzo.jpg): sezioni sue, non mescolate a quelle della carta.
      const apart = labelPhotoSections(analysis.text, analysis.filename);
      if (apart.label) apartMenus.push({ filename: analysis.filename, label: apart.label });
      combinedSource += `\n${apart.text}`;
      const method = parseList(analysis.prov)[0]?.method || 'manual';
      segments.push({ start, end: combinedSource.split(/\r?\n/).length, filename: analysis.filename, method });
    }
    const relabel = (rowsIn) => rowsIn.map((row) => {
      const match = String(row.source || '').match(/^riga (\d+)(.*)$/);
      const segment = match && segments.find((seg) => Number(match[1]) >= seg.start && Number(match[1]) <= seg.end);
      if (!segment) return row;
      const how = segment.method === 'jarvis_foto_doppia_lettura' ? 'letta da Jarvis due volte' : segment.method === 'jarvis_foto_tripla_lettura' ? 'confermata da almeno due letture su tre' : segment.method === 'jarvis_pdf_testo' ? 'testo del PDF' : segment.method === 'manual' ? 'trascrizione manuale' : 'letta da Jarvis una volta';
      return { ...row, source: `file «${segment.filename}» riga ${Number(match[1]) - segment.start + 1} (${how})`, status: segment.method === 'jarvis_foto_lettura_singola' ? 'da_verificare' : row.status };
    });
    let extraction;
    // Aggiornamento di un menu già online: si parte dal file pubblicato su main, mai da zero.
    const liveUpdate = ['aggiornamento', 'prezzo'].includes(request.kind) && String(env?.GITHUB_PROVIDER || 'mock').trim() === 'live';
    if (liveUpdate) {
      const slug = slugify(desiredSlug);
      let live;
      try { live = await readCurrentMenu(env, slug, typeof (env?.GITHUB_FETCH || env?.fetch) === 'function' ? { fetch: env.GITHUB_FETCH || env.fetch } : {}); }
      catch (error) { assert(false, `Non riesco a leggere il menu online «${slug}» da GitHub (${String(error?.message || 'errore').slice(0, 120)}). Riprova tra poco.`, 503); }
      assert(live.exists, `Il menu «${slug}» non è online: controlla il Menu ID nella pratica o nella scheda cliente.`, 422);
      const update = (p.baseOnly === true ? prepareBaseUpdate : prepareUpdate)({ slug, current: live.menu, sha: live.sha, sourceText: combinedSource, subject: request.subject });
      assert(update.ok, update.reason, 422);
      extraction = update.extraction;
      if (extraction.added && (extraction.menu.lingue || []).includes('en') && autoTranslationReady(env)) {
        const translation = await translateMenu(env.AI, extraction.menu, { lang: 'en', gemini: await geminiConfig(db, env) });
        extraction.menu = translation.menu;
        extraction.provenance = [...extraction.provenance, ...translation.provenance];
        const note = translationSummary(translation);
        if (note) extraction.warnings.push(note);
      }
    } else {
      extraction = integrations(env).ai.extract(venue, combinedSource, desiredSlug);
      // Menu scritto a parole: lettura assistita, verificata riga per riga (nessun valore inventato).
      // Le righe dubbie delle foto non passano dal modello: le controlla Riccardo sulla foto.
      // Telefono, orari, indirizzo, coperto e frasi di presentazione non sono piatti: niente lettura assistita per loro.
      const menuLike = (row) => /\d/.test(row) && !row.startsWith('[da verificare]') && !/^(?:\d{1,2}\s+[a-zà-ÿ ]+,\s*){3,}/i.test(row) && !/\b(?:allergen\w*|legenda|numeri accanto|servizio|ferie|acconto|galleria|whatsapp)\b/i.test(row) && !/^(?:tel\w*|cell\w*|orari\w*|instagram|facebook|indirizzo|via\b|piazza\b|il coperto|coperto|p\.?\s?iva)\b/i.test(row)
        && !/\b(?:sono|siamo|vorremmo|vorrei|buongiorno|buonasera|salve|titolare|abbonamento)\b/i.test(row) && !/\b\d{1,2}[:.]\d{2}\s*[-–]\s*\d{1,2}[:.]\d{2}\b/.test(row);
      if (autoTranslationReady(env) && extraction.uncertain.some(menuLike)) {
        extraction = await assistExtraction(env.AI, venue, combinedSource, desiredSlug, extraction);
      }
    }
    if (segments.length) {
      extraction.provenance = relabel(extraction.provenance || []);
      extraction.warnings.push(`Usati ${segments.length} file (foto/PDF): ${segments.map((seg) => `«${seg.filename}»`).join(', ')}. Confronta i prezzi con gli originali in Materiali.`);
      const doubtful = extraction.uncertain.filter((row) => row.startsWith('[da verificare]')).length;
      if (doubtful) extraction.warnings.push(`${doubtful} voci delle foto lette in modo diverso dalle due letture: le trovi tra le righe da verificare, inseriscile tu dopo aver guardato la foto.`);
    }
    for (const a of apartMenus) extraction.warnings.push(`«${a.filename}»: è un menu a parte, i suoi piatti sono nelle sezioni «${a.label} · …» (non mescolati alla carta). Se li vuoi altrove, spostali in Revisione.`);
    if (sourceVenue) extraction.warnings.push(`Nome del locale letto dalla riga “Locale:” dell’email (“${sourceVenue}”): confermalo in revisione e aggiorna la scheda cliente.`);
    assert(extraction.extracted.length > 0 && extraction.menu.id, 'Nessun piatto con prezzo leggibile: aggiungi il materiale o trascrivi la fonte.', 422);
    // Tutti i piani includono l'inglese: Jarvis lo prepara subito come bozza da verificare.
    if (PLAN_RULES[request.plan] && autoTranslationReady(env)) {
      const translation = await translateMenu(env.AI, extraction.menu, { lang: 'en', gemini: await geminiConfig(db, env) });
      extraction.menu = translation.menu;
      extraction.provenance = [...(extraction.provenance || []), ...translation.provenance];
      extraction.translation = { translated: translation.translated, total: translation.total, skipped: translation.skipped };
      const note = translationSummary(translation);
      if (note) extraction.warnings.push(note);
    }
    // Premium su misura (menu nuovo): niente tema Standard. Scheda creativa dal testo del cliente e
    // 3 direzioni grafiche; la prima entra nella bozza, le altre si confrontano in Revisione.
    let creative = null;
    if (request.plan === 'premium' && !['aggiornamento', 'sostituzione'].includes(extraction.mode)) {
      const images = await getOne(db, "SELECT COUNT(*) AS n FROM materials WHERE request_id=? AND archived_at IS NULL AND mime LIKE 'image/%' AND source<>'sito_cantina'", requestId);
      const brief = creativeBrief(emailSource, { attachments: Number(images?.n || 0) });
      const directions = premiumDirections(brief);
      delete extraction.menu.tema;
      extraction.menu.premium = structuredClone(directions[0].premium);
      const story = storyFromSource(emailSource);
      if (story) {
        extraction.menu.premium.storia = { it: story };
        extraction.warnings.push('«La nostra storia»: testo preso parola per parola dall’email del cliente. Controllalo; la versione inglese è da preparare.');
      }
      creative = { brief, directions, lines: briefLines(brief) };
      extraction.warnings.push(`Premium su misura: ${directions.length} direzioni grafiche pronte (${directions.map((d) => d.label).join(', ')}); nella bozza c’è «${directions[0].label}» (${directions[0].why}). Confrontale in Revisione: la grafica va approvata da te prima della pubblicazione.`);
      const extra = brief.lingue.filter((code) => code !== 'en');
      if (extra.length) extraction.warnings.push(`Lingue richieste oltre all’inglese: ${extra.join(', ')}. Jarvis le traduce subito dopo la bozza (testi da verificare, come l’inglese).`);
    }
    // Menu nuovo: Jarvis propone il tema grafico Standard (gli aggiornamenti mantengono quello online).
    if (!creative && !['aggiornamento', 'sostituzione'].includes(extraction.mode) && !extraction.menu.tema) {
      const asked = themeFromText(combinedSource);
      const theme = asked ? { tema: asked.tema, why: `richiesto dal cliente: «${asked.source.slice(0, 100)}» — da confermare` } : proposeTheme(venue, combinedSource);
      extraction.menu.tema = theme.tema;
      extraction.warnings.push(`Tema grafico proposto: ${THEMES[theme.tema]} (${theme.why}). Puoi cambiarlo in Revisione.`);
    }
    // Menu nuovo: coperto, telefono, orari, Instagram e Facebook scritti dal locale entrano nella bozza
    // (solo se chiari; i dubbi diventano domande). Gli aggiornamenti li gestisce prepareUpdate.
    if (!['aggiornamento', 'sostituzione'].includes(extraction.mode)) {
      extraction.corrections = applyPriceCorrections(extraction, combinedSource);
      const info = applyVenueInfo(extraction.menu, extractVenueInfo(combinedSource));
      extraction.menu = info.menu;
      extraction.provenance = [...(extraction.provenance || []), ...info.provenance];
      extraction.warnings = [...extraction.warnings.map((w) => (w.startsWith('Allergeni, ingredienti, coperto, contatti') ? 'Allergeni e ingredienti non sono stati dedotti; traduzioni da verificare.' : w)), ...info.warnings];
      extraction.info = { applied: info.applied, doubts: info.doubts };
    }
    // Tutto ciò che non è entrato nella bozza, riga per riga e già diviso per tipo.
    extraction.notes = reviewNotes({ sourceText: combinedSource, uncertain: extraction.uncertain, extracted: extraction.extracted, mode: extraction.mode, info: extraction.info, corrections: extraction.corrections });
    // Etichette dedotte (calice/bottiglia), percorsi senza prezzo, numeri di allergeni: da confermare.
    extraction.notes = [...extraction.notes, ...structureNotes(extraction)];
    for (const r of repeatedPages) extraction.notes.push({ kind: 'conferma', text: `File «${r.filename}»`, hint: `Stessa pagina di «${r.keptFilename}»: Jarvis l’ha usata una volta sola (la lettura più chiara). Se erano pagine diverse, dimmelo.`, line: null });
    // Premium: storia, galleria, schede vini, diciture, preventivo e stile sono già nella scheda creativa (briefNotes): niente note doppie.
    const inBrief = new Set(['storia', 'galleria', 'schede', 'dicitura', 'preventivo', 'stile', 'logo']);
    if (creative) extraction.notes = extraction.notes.filter((n) => !inBrief.has(n.kind));
    if (creative) extraction.notes = [...extraction.notes.map((n) => (n.kind === 'tema' ? { ...n, hint: 'Richiesta grafica: è nella scheda creativa Premium, scegli la direzione in Revisione.' } : n)), ...briefNotes(creative.brief)];
    // Bozza rifatta: le foto già confermate da Riccardo tornano al loro posto (ritrovato per nome).
    let lostMedia = [];
    try {
      const confirmed = await rows(db, "SELECT * FROM media_items WHERE request_id=? AND status='confermata'", requestId);
      if (confirmed.length) { const again = reapplyConfirmed(extraction.menu, confirmed); if (!validateMenu(again.menu).errors.length) { extraction.menu = again.menu; lostMedia = again.lost; } else lostMedia = confirmed; }
    } catch { lostMedia = []; }
    if (lostMedia.length) await db.prepare(`UPDATE media_items SET status='proposta',target=NULL,target_name=NULL WHERE id IN (${lostMedia.map(() => '?').join(',')})`).bind(...lostMedia.map((m) => m.id)).run();
    const id = uid(), timestamp = now(), menuJson = JSON.stringify(extraction.menu);
    await auditedBatch(db, [
      (creative
        ? db.prepare('INSERT INTO drafts (id,request_id,slug,menu_json,status,checks_json,provenance_json,review_notes_json,creative_json,revision,created_at,updated_at) SELECT ?,id,?,?,?,?,?,?,?,?,?,? FROM requests WHERE id=? AND revision=?')
          .bind(id, extraction.menu.id, menuJson, 'bozza', JSON.stringify(checksDefault()), JSON.stringify(extraction.provenance || []), JSON.stringify(extraction.notes), JSON.stringify(creative), 1, timestamp, timestamp, requestId, request.revision)
        : db.prepare('INSERT INTO drafts (id,request_id,slug,menu_json,status,checks_json,provenance_json,review_notes_json,revision,created_at,updated_at) SELECT ?,id,?,?,?,?,?,?,?,?,? FROM requests WHERE id=? AND revision=?')
        .bind(id, extraction.menu.id, menuJson, 'bozza', JSON.stringify(checksDefault()), JSON.stringify(extraction.provenance || []), JSON.stringify(extraction.notes), 1, timestamp, timestamp, requestId, request.revision)),
      db.prepare('INSERT INTO draft_versions (id,draft_id,revision,menu_json,actor,created_at) VALUES (?,?,?,?,?,?)')
        .bind(uid(), id, 1, menuJson, extraction.mode === 'aggiornamento' || extraction.mode === 'sostituzione' ? `menu_online_${extraction.mode}` : 'estrazione_deterministica', timestamp),
      db.prepare("UPDATE requests SET status='in_revisione',plan=COALESCE(?,plan),revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM drafts WHERE id=?)")
        .bind(inheritedPlan, timestamp, requestId, request.revision, id)
    ], 'draft.generate', `Bozza da ${extraction.extracted.length} voci attestate${extraction.info?.applied?.length ? `, ${extraction.info.applied.length} informazioni del locale inserite` : ''}; ${extraction.notes.filter((n) => !['testo', 'inserito'].includes(n.kind)).length} cose da sistemare o confermare${extraction.notes.some((n) => n.kind === 'testo') ? ` (più ${extraction.notes.filter((n) => n.kind === 'testo').length} righe di testo dell’email)` : ''}.`, requestId,
      { sql: 'SELECT 1 FROM drafts WHERE id=?', args: [id] });
    // Bozza Premium fatta a mano da Riccardo: le lingue chieste dal locale e le schede dei vini le completa
    // comunque Jarvis (come quando la bozza la fa lui), poi solo un avviso con il link, nessuna domanda.
    if (creative && db.actor !== 'jarvis') {
      const queued = await enrollPrep({ get: missions.setting, put: missions.putSetting }, db, { draftId: id, requestId, plan: 'premium', steps: ['lingue', 'schede', 'pronta'], notifyOnly: true }).catch(() => false);
      if (queued) extraction.warnings.push('Lingue richieste e schede dei vini: le completa Jarvis tra un paio di minuti, ti avviso su Telegram quando ha finito.');
    }
    result = { id, extraction };
  } else if (type === 'preparePreview') {
    const draftId = identifier(p.draftId), revision = Number(p.revision);
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', draftId);
    assert(draft, 'Bozza non trovata.', 404);
    assert(revision === draft.revision, 'Bozza modificata da un’altra sessione. Ricarica.', 409);
    assert(['bozza', 'revisione', 'pronta_pr'].includes(draft.status), 'Bozza già chiusa: apri una nuova pratica.', 409);
    const checks = JSON.parse(draft.checks_json);
    assert(INTERNAL_CHECKS.every((key) => checks[key]), 'Prima completa e registra la revisione interna: prezzi, allergeni e lingue.', 422);
    const menu = JSON.parse(draft.menu_json);
    const validation = validateMenu(menu);
    assert(!validation.errors.length, `Correggi il menù: ${validation.errors[0]}`);
    const planOf = (await getOne(db, 'SELECT plan FROM requests WHERE id=?', draft.request_id))?.plan ?? null;
    const internal = internalIssues(menu, checks, planOf);
    assert(!internal.length, internal[0], 422);
    const request = await getOne(db, 'SELECT r.status,r.kind,c.email AS client_email FROM requests r JOIN clients c ON c.id=r.client_id WHERE r.id=?', draft.request_id);
    assert(!['completata', 'archiviata', 'chiusa'].includes(request.status), 'Pratica chiusa.', 409);
    // Anteprima per Riccardo su Telegram: solo se il locale non ha email (pratiche aperte da Riccardo).
    const ownerReview = p.ownerReview === true && !request.client_email;
    const recipient = ownerReview ? OWNER_REVIEW : String(p.recipient || request.client_email || '').trim().toLowerCase();
    assert(ownerReview || (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(recipient) && recipient.length <= 254), 'Indica l’email del locale (scheda cliente o campo destinatario).', 422);
    assert(recipient !== OWNER_NOTIFICATION_RECIPIENT, 'Il destinatario non può essere la casella RenMenu: serve l’email del locale.', 422);
    const sha = await sha256Hex(draft.menu_json);
    const existing = await getOne(db, 'SELECT * FROM publication_approvals WHERE draft_id=?', draftId);
    assert(!(existing?.status === 'approvata_cliente' && existing.snapshot_sha === sha), 'Il cliente ha già approvato questa versione: non serve una nuova anteprima.', 409);
    // Stessa bozza, stesso destinatario, anteprima già preparata/inviata: il codice resta quello
    // nell'email del locale. Rigenerarlo per un retry renderebbe la sua risposta non collegabile.
    if (existing && existing.snapshot_sha === sha && String(existing.recipient || '').toLowerCase() === recipient
      && ['anteprima_pronta', 'anteprima_inviata', 'risposta_ricevuta'].includes(existing.status)) {
      result = { referenceCode: existing.reference_code, previewUrl: existing.preview_url, subject: existing.email_subject, body: existing.email_body, recipient, reused: true };
    } else {
    const code = referenceCode(), url = previewUrl(menu, 'it'), email = previewEmail({ menu, code, url }), stamp = now();
    const write = existing
      ? db.prepare(`UPDATE publication_approvals SET reference_code=?,snapshot_sha=?,status='anteprima_pronta',recipient=?,preview_url=?,email_subject=?,email_body=?,prepared_at=?,
          sent_at=NULL,reply_message_id=NULL,reply_from=NULL,reply_text=NULL,reply_received_at=NULL,approved_at=NULL,approval_evidence=NULL,revision=revision+1,updated_at=? WHERE id=? AND revision=?`)
        .bind(code, sha, recipient, url, email.subject, email.body, stamp, stamp, existing.id, existing.revision)
      : db.prepare(`INSERT INTO publication_approvals (id,draft_id,request_id,reference_code,snapshot_sha,status,recipient,preview_url,email_subject,email_body,prepared_at,revision,created_at,updated_at)
          VALUES (?,?,?,?,?,'anteprima_pronta',?,?,?,?,?,1,?,?)`)
        .bind(uid(), draftId, draft.request_id, code, sha, recipient, url, email.subject, email.body, stamp, stamp, stamp);
    const saved = await auditedBatch(db, [write], 'approval.preview', `Anteprima per il cliente preparata (rif. ${code}); email da inviare da Gmail.`, draft.request_id,
      { sql: 'SELECT 1 FROM publication_approvals WHERE reference_code=?', args: [code] });
    assert(saved[0].meta.changes === 1, 'Approvazione modificata da un’altra sessione. Ricarica.', 409);
    result = { referenceCode: code, previewUrl: url, subject: email.subject, body: email.body, recipient };
    }
  } else if (type === 'markPreviewSent') {
    const id = identifier(p.id), revision = Number(p.revision);
    const approval = await getOne(db, 'SELECT * FROM publication_approvals WHERE id=?', id);
    assert(approval && approval.revision === revision, 'Anteprima modificata. Ricarica.', 409);
    assert(approval.status === 'anteprima_pronta', 'Anteprima già segnata come inviata o superata.', 409);
    const draft = await getOne(db, 'SELECT menu_json FROM drafts WHERE id=?', approval.draft_id);
    assert(approval.snapshot_sha === await sha256Hex(draft.menu_json), 'La bozza è cambiata dopo l’anteprima: preparane una nuova prima di inviarla.', 409);
    const stamp = now();
    await auditedBatch(db, [db.prepare("UPDATE publication_approvals SET status='anteprima_inviata',sent_at=?,revision=revision+1,updated_at=? WHERE id=? AND revision=? AND status='anteprima_pronta'").bind(stamp, stamp, id, revision)],
      'approval.sent', `Anteprima rif. ${approval.reference_code} inviata ${db.actor === 'jarvis' ? 'da Jarvis (Gmail renmenu1569)' : 'da Riccardo'}; in attesa della risposta del locale.`, approval.request_id,
      { sql: "SELECT 1 FROM publication_approvals WHERE id=? AND status='anteprima_inviata'", args: [id] });
    result = { id };
  } else if (type === 'decideClientReply') {
    const id = identifier(p.id), revision = Number(p.revision);
    assert(['approva', 'modifiche'].includes(p.decision), 'Decisione non valida.');
    const approval = await getOne(db, 'SELECT * FROM publication_approvals WHERE id=?', id);
    assert(approval && approval.revision === revision, 'Approvazione modificata. Ricarica.', 409);
    assert(approval.status === 'risposta_ricevuta', 'Nessuna risposta del cliente da valutare.', 409);
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', approval.draft_id);
    const request = await getOne(db, 'SELECT revision,plan,kind FROM requests WHERE id=?', approval.request_id);
    const checks = JSON.parse(draft.checks_json), stamp = now();
    if (p.decision === 'approva') {
      assert(approval.snapshot_sha === await sha256Hex(draft.menu_json), 'La bozza è cambiata dopo l’anteprima: l’approvazione non vale per questa versione.', 409);
      const assessment = assessReply(approval.reply_text);
      assert(assessment.suggestion !== 'vuota', assessment.note, 422);
      if (assessment.suggestion !== 'approvazione')
        assert(p.confirmation === 'APPROVAZIONE CHIARA VERIFICATA', 'La risposta non sembra un’approvazione esplicita: rileggila; se lo è davvero, conferma con la frase richiesta.', 403);
      const evidence = approvalEvidence(approval);
      const nextChecks = { ...checks, clientApproval: true, clientApprovalEvidence: evidence };
      const ready = INTERNAL_CHECKS.every((key) => nextChecks[key]) && !reviewIssues(JSON.parse(draft.menu_json), nextChecks, request.plan).issues.length;
      const changed = await auditedBatch(db, [
        db.prepare("UPDATE publication_approvals SET status='approvata_cliente',approved_at=?,approval_evidence=?,revision=revision+1,updated_at=? WHERE id=? AND revision=? AND status='risposta_ricevuta'").bind(stamp, evidence, stamp, id, revision),
        db.prepare('UPDATE drafts SET checks_json=?,status=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(JSON.stringify(nextChecks), ready ? 'pronta_pr' : draft.status === 'pronta_pr' ? 'pronta_pr' : 'revisione', stamp, draft.id, draft.revision),
        db.prepare('UPDATE requests SET status=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(ready ? 'approvata' : 'in_revisione', stamp, approval.request_id, request.revision)
      ], 'approval.client', `Approvazione del cliente registrata da Riccardo (rif. ${approval.reference_code}).`, approval.request_id,
        { sql: "SELECT 1 FROM publication_approvals WHERE id=? AND status='approvata_cliente'", args: [id] });
      assert(changed.every((entry) => entry.meta.changes === 1), 'Bozza o pratica modificata da un’altra sessione. Ricarica.', 409);
      result = { id, ready };
    } else {
      const nextChecks = { ...checks, clientApproval: false, clientApprovalEvidence: '' };
      const changed = await auditedBatch(db, [
        db.prepare("UPDATE publication_approvals SET status='modifiche_richieste',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND status='risposta_ricevuta'").bind(stamp, id, revision),
        db.prepare("UPDATE drafts SET checks_json=?,status=CASE WHEN status='pronta_pr' THEN 'revisione' ELSE status END,revision=revision+1,updated_at=? WHERE id=? AND revision=?").bind(JSON.stringify(nextChecks), stamp, draft.id, draft.revision),
        db.prepare("UPDATE requests SET status='in_revisione',revision=revision+1,updated_at=? WHERE id=? AND revision=?").bind(stamp, approval.request_id, request.revision)
      ], 'approval.changes', `Il cliente chiede modifiche (rif. ${approval.reference_code}): bozza riaperta in revisione.`, approval.request_id,
        { sql: "SELECT 1 FROM publication_approvals WHERE id=? AND status='modifiche_richieste'", args: [id] });
      assert(changed.every((entry) => entry.meta.changes === 1), 'Bozza o pratica modificata da un’altra sessione. Ricarica.', 409);
      result = { id, ready: false };
    }
  } else if (type === 'setActivation') {
    const id = identifier(p.id), revision = Number(p.revision);
    const approval = await getOne(db, 'SELECT * FROM publication_approvals WHERE id=?', id);
    assert(approval && approval.revision === revision, 'Approvazione modificata. Ricarica.', 409);
    const request = await getOne(db, 'SELECT plan FROM requests WHERE id=?', approval.request_id);
    const expected = { standard: 'prova_30_giorni', annuale: 'annuale_pagato', premium: 'premium_acconto' }[request.plan];
    assert(expected && p.activation === expected, `Attivazione non coerente con il piano della pratica (${request.plan}).`, 422);
    const date = String(p.date || '');
    assert(/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)), 'Data di attivazione non valida.', 422);
    const note = optional(p.note, 300, 'Nota attivazione') || null, stamp = now();
    await auditedBatch(db, [db.prepare('UPDATE publication_approvals SET activation=?,activation_date=?,activation_note=?,activation_at=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?')
      .bind(expected, date, note, stamp, stamp, id, revision)],
      'approval.activation', `Attivazione registrata da Riccardo: ${ACTIVATIONS[expected]} (${date}).`, approval.request_id,
      { sql: 'SELECT 1 FROM publication_approvals WHERE id=? AND activation=?', args: [id, expected] });
    result = { id };
  } else if (type === 'rebuildDraft') {
    // Riccardo chiede di rifare la bozza con TUTTI i materiali (es. foto arrivate dopo): solo bozze
    // ancora interne, mai mandate al locale né in pubblicazione. Le sue modifiche alla bozza si perdono.
    assert(db.actor !== 'jarvis', 'Solo Riccardo può rifare una bozza.', 403);
    assert(p.confirmation === 'RIFAI BOZZA', 'Conferma mancante.', 403);
    const draft = await getOne(db, 'SELECT id,request_id,status FROM drafts WHERE id=?', identifier(p.draftId));
    assert(draft, 'Bozza non trovata.', 404);
    assert(['bozza', 'revisione'].includes(draft.status), 'La bozza è già pronta, in anteprima o in pubblicazione: non si rifà.', 409);
    // Si rifà anche dopo un «Non ancora»: missione ferma e anteprima mai approvata né mandata al locale.
    for (const table of ['pr_proposals', 'live_pr_operations']) {
      let used = null;
      try { used = await getOne(db, `SELECT 1 AS x FROM ${table} WHERE draft_id=?`, draft.id); } catch { used = null; }
      assert(!used, 'Bozza già in pubblicazione: non si rifà.', 409);
    }
    const safe = async (sql, ...args) => { try { return await getOne(db, sql, ...args); } catch { return null; } };
    const activeMission = await safe("SELECT id FROM jarvis_missions WHERE draft_id=? AND status NOT IN ('ferma','annullata','completata')", draft.id);
    assert(!activeMission, 'Jarvis sta seguendo questa bozza: fermalo prima («Non ancora»), poi rifalla.', 409);
    const sentOut = await safe("SELECT id FROM publication_approvals WHERE draft_id=? AND (approved_at IS NOT NULL OR activation_at IS NOT NULL OR recipient NOT LIKE 'telegram:%')", draft.id);
    assert(!sentOut, 'Anteprima già mandata al locale o approvata: non si rifà.', 409);
    const unread = await getOne(db, "SELECT COUNT(*) AS n FROM materials WHERE request_id=? AND processing_status='da_trascrivere' AND archived_at IS NULL", draft.request_id);
    assert(!Number(unread?.n), 'Jarvis sta ancora leggendo dei file di questa pratica: riprova tra un minuto.', 409);
    const before = await getOne(db, 'SELECT menu_json FROM drafts WHERE id=?', draft.id);
    const saved = { draft: await getOne(db, 'SELECT * FROM drafts WHERE id=?', draft.id), versions: await rows(db, 'SELECT * FROM draft_versions WHERE draft_id=?', draft.id) };
    await auditedBatch(db, [db.prepare('DELETE FROM jarvis_outbox WHERE mission_id IN (SELECT id FROM jarvis_missions WHERE draft_id=?)').bind(draft.id),
      db.prepare('DELETE FROM jarvis_missions WHERE draft_id=?').bind(draft.id), db.prepare('DELETE FROM publication_approvals WHERE draft_id=?').bind(draft.id),
      db.prepare('DELETE FROM draft_versions WHERE draft_id=?').bind(draft.id), db.prepare('DELETE FROM drafts WHERE id=?').bind(draft.id)],
      'draft.rebuild', 'Bozza rifatta da capo con tutti i materiali della pratica, su richiesta di Riccardo.', draft.request_id);
    // Pratica senza menu nel testo (es. «aggiungi le foto delle bottiglie»): la bozza riparte dal menu online,
    // come quando è nata. Se non si rifà in nessun modo, la bozza di prima torna com'era (mai lasciare la pratica senza).
    let rebuilt;
    try { rebuilt = await action(db, 'generateDraft', { requestId: draft.request_id }, env); }
    catch (error) {
      try { rebuilt = await action(db, 'generateDraft', { requestId: draft.request_id, baseOnly: true }, env); }
      catch {
        await restoreDraft(db, saved);
        throw error;
      }
    }
    // Le decisioni già prese non tornano indietro: aspetto, frase d'apertura, storia, dati del locale
    // e le correzioni dettate a Jarvis si rimettono sulla bozza nuova (solo dove la voce è la stessa).
    let kept = { restored: 0, skipped: 0 };
    try { kept = await restoreAfterRebuild(db, env, draft.request_id, rebuilt.result?.id, before?.menu_json); } catch { /* la bozza nuova resta valida */ }
    result = { ...rebuilt.result, rebuilt: true, ...kept };
  } else if (type === 'deleteRequest') {
    // Elimina una pratica di prova o mai pubblicata (e il cliente, se resta senza pratiche e senza menu online).
    assert(p.confirmation === 'ELIMINA PRATICA', 'Conferma mancante.', 403);
    const plan = await deletionPlan(db, { getOne, rows }, { requestId: p.requestId ? identifier(p.requestId) : null, clientId: !p.requestId && p.clientId ? identifier(p.clientId) : null, retired: p.retired === true, env });
    assert(plan.ok, plan.blockers[0] || 'Eliminazione non consentita.', 409);
    const label = plan.request?.subject || plan.client?.name || 'pratica';
    const writes = deletionStatements(db, { ...plan, deleteClient: plan.deleteClient && p.deleteClient !== false });
    await auditedBatch(db, writes, 'request.deleted', `Eliminata «${label}»${plan.deleteClient && p.deleteClient !== false ? ` e il cliente «${plan.client.name}»` : ''}: ${plan.materials.length} file, ${plan.drafts.length} bozze. Il registro delle azioni resta.`, null);
    // File privati e foto ridotte: solo dopo che il database è a posto (se la cancellazione di un file fallisce, il resto è comunque coerente).
    if (env.BUCKET?.delete) {
      for (const material of plan.materials) if (material.r2_key) await Promise.resolve(env.BUCKET.delete(material.r2_key)).catch(() => {});
      for (const key of plan.mediaKeys) {
        const shared = await getOne(db, 'SELECT 1 AS x FROM media_items WHERE public_key=? LIMIT 1', key).catch(() => null);
        if (!shared) await Promise.resolve(env.BUCKET.delete(key)).catch(() => {});
      }
    }
    result = { deleted: true, clientDeleted: plan.deleteClient && p.deleteClient !== false, files: plan.materials.length, drafts: plan.drafts.length };
  } else if (type === 'depublishMenu') {
    // Depubblicazione esplicita: locale di prova con conferma semplice;
    // cliente reale solo con conferma rafforzata (il QR smette di funzionare).
    assert(p.confirmation === 'DEPUBBLICA MENU', 'Conferma mancante.', 403);
    assert(String(env?.GITHUB_PROVIDER || 'mock').trim() === 'live', 'GitHub reale non attivo: depubblicazione non disponibile.', 409);
    const client = await getOne(db, 'SELECT id,name,menu_id,menu_url,internal_notes,revision FROM clients WHERE id=?', identifier(p.clientId));
    assert(client, 'Cliente non trovato.', 404);
    assert(client.menu_id, 'Questo locale non ha un menu da depubblicare.', 409);
    const testClient = isTestClient(client);
    assert(testClient || p.strongConfirmation === 'DEPUBBLICA CLIENTE REALE', 'Cliente reale: serve la conferma rafforzata, il QR smetterà di funzionare.', 403);
    const slug = client.menu_id;
    const outcome = await depublishMenu(env, { slug, confirmation: 'DEPUBBLICA MENU', operationKey: `client-${client.id}` },
      typeof (env.GITHUB_FETCH || env.fetch) === 'function' ? { fetch: env.GITHUB_FETCH || env.fetch } : {});
    const marker = `[menu depubblicato ${slug} ${now().slice(0, 10)}]`;
    const notes = String(client.internal_notes || '').includes(marker) ? client.internal_notes : `${client.internal_notes || ''}${client.internal_notes ? '\n' : ''}${marker}`.slice(0, 3000);
    await auditedBatch(db, [
      db.prepare('UPDATE clients SET menu_id=NULL,menu_url=NULL,internal_notes=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?').bind(notes, now(), client.id, client.revision),
      db.prepare('UPDATE requests SET public_url=NULL,revision=revision+1,updated_at=? WHERE client_id=?').bind(now(), client.id)
    ], 'menu.depublished', `Menu di «${client.name}» (${slug}) depubblicato da Riccardo${outcome.pr?.number ? ` con PR #${outcome.pr.number}` : ' (file già assente su main)'}: QR non più attivo.`, null);
    result = { depublished: true, slug, testClient, pr: outcome.pr, alreadyAbsent: outcome.alreadyAbsent };
  } else if (type === 'translateDraft') {
    // Completa le voci ancora senza inglese. Non tocca prezzi/allergeni né i testi EN già presenti;
    // la checklist si azzera perché i contenuti cambiano.
    const id = identifier(p.id), revision = Number(p.revision);
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', id);
    assert(draft, 'Bozza non trovata.', 404);
    assert(Number.isInteger(revision) && revision === draft.revision, 'Bozza modificata da un’altra sessione. Ricarica.', 409);
    assert(['bozza', 'revisione', 'pronta_pr'].includes(draft.status), 'Bozza già chiusa: apri una nuova pratica.', 409);
    assert(autoTranslationReady(env), 'Traduzione automatica non disponibile in questo ambiente.', 503);
    // Inglese di base; tedesco, sloveno, francese e spagnolo per le lingue chieste dal locale (Premium).
    const lang = p.lang === undefined ? 'en' : String(p.lang);
    assert(TRANSLATION_LANGS[lang], 'Lingua non disponibile: inglese, tedesco, sloveno, francese o spagnolo.', 422);
    const menu = JSON.parse(draft.menu_json);
    assert(translationEntries(menu, lang).length, lang === 'en' ? 'Tutti i testi hanno già l’inglese: niente da tradurre.' : 'Tutti i testi sono già tradotti in questa lingua.', 422);
    const linkedRequest = await getOne(db, 'SELECT revision FROM requests WHERE id=?', draft.request_id);
    const translation = await translateMenu(env.AI, menu, { lang, gemini: await geminiConfig(db, env) });
    assert(!translation.unavailable, 'Servizio di traduzione non disponibile in questo momento: riprova tra poco.', 502);
    assert(translation.translated > 0, `Nessuna traduzione accettata: ${translationSummary(translation)}`, 422);
    const validation = validateMenu(translation.menu);
    assert(!validation.errors.length, `Menù non valido dopo la traduzione: ${validation.errors.slice(0, 3).join(' ')}`);
    const previous = parseList(draft.provenance_json).filter((entry) => !String(entry.path).endsWith(`.${lang}`));
    const provenance = [...previous, ...translation.provenance, ...parseList(draft.provenance_json).filter((entry) => String(entry.path).endsWith(`.${lang}`))];
    const menuJson = JSON.stringify(translation.menu), timestamp = now();
    const saved = await auditedBatch(db, [
      db.prepare("UPDATE drafts SET menu_json=?,checks_json=?,provenance_json=?,status='revisione',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM requests WHERE requests.id=? AND requests.revision=?)")
        .bind(menuJson, JSON.stringify(checksDefault()), JSON.stringify(provenance), timestamp, id, revision, draft.request_id, linkedRequest.revision),
      db.prepare('INSERT INTO draft_versions (id,draft_id,revision,menu_json,actor,created_at) SELECT ?,id,?,?,?,? FROM drafts WHERE id=? AND revision=?')
        .bind(uid(), revision + 1, menuJson, lang === 'en' ? 'traduzione_jarvis' : `traduzione_jarvis_${lang}`, timestamp, id, revision + 1),
      db.prepare("UPDATE requests SET status='in_revisione',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM drafts WHERE drafts.id=? AND drafts.revision=? AND drafts.status='revisione')")
        .bind(timestamp, draft.request_id, linkedRequest.revision, id, revision + 1)
    ], 'draft.translate', translationSummary(translation), draft.request_id,
      { sql: 'SELECT 1 FROM draft_versions WHERE draft_id=? AND revision=?', args: [id, revision + 1] });
    assert(saved.every((entry) => entry.meta.changes === 1), 'Bozza o pratica modificata da un’altra sessione. Ricarica.', 409);
    result = { id, translation: { translated: translation.translated, total: translation.total, skipped: translation.skipped }, validation };
  } else if (type === 'proposeSchede' || type === 'applySchede' || type === 'discardSchede') {
    // Schede Premium (livello Al Bakaro): Jarvis propone schede dei vini e descrizioni dei piatti, Riccardo
    // approva. Proporre non cambia il menu (resta in creative_json.schede); approvare crea una revisione.
    const id = identifier(p.id), revision = Number(p.revision);
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', id);
    assert(draft, 'Bozza non trovata.', 404);
    assert(Number.isInteger(revision) && revision === draft.revision, 'Bozza modificata da un’altra sessione. Ricarica.', 409);
    assert(['bozza', 'revisione', 'pronta_pr'].includes(draft.status), 'Bozza già chiusa: apri una nuova pratica.', 409);
    const menu = JSON.parse(draft.menu_json);
    assert(menu?.premium && typeof menu.premium === 'object', 'Le schede sono del menu Premium: questa bozza non è Premium.', 422);
    const creative = parseCreative(draft.creative_json) || {};
    const schede = creative.schede && typeof creative.schede === 'object' ? creative.schede : { proposals: [], skipped: [] };
    const list = Array.isArray(schede.proposals) ? schede.proposals : [];
    const timestamp = now();
    if (type === 'proposeSchede') {
      const gemini = await geminiConfig(db, env);
      assert(gemini, 'Serve la chiave Gemini (Control Room → Lettura dei menu): le schede si preparano con il modello gratuito.', 503);
      const done = [...list.map((x) => x.name), ...(schede.skipped || []).filter((x) => !/riprova/.test(x.reason)).map((x) => x.name)];
      const round = await proposeSchede(menu, gemini, { done });
      assert(!round.unavailable, 'Gemini non risponde in questo momento: riprova tra poco.', 502);
      const fresh = round.proposals.map((x, n) => ({ ...x, key: `${Date.now().toString(36)}-${n}`, stato: 'proposta' }));
      const next = { ...creative, schede: { proposals: [...list, ...fresh], skipped: [...(schede.skipped || []).filter((x) => !/riprova/.test(x.reason)), ...round.skipped].slice(-200), remaining: round.remaining, at: timestamp } };
      await auditedBatch(db, [db.prepare('UPDATE drafts SET creative_json=?,updated_at=? WHERE id=? AND revision=?').bind(JSON.stringify(next), timestamp, id, revision)],
        'draft.schede_propose', `Schede proposte da Jarvis: ${fresh.length}${round.skipped.length ? `, ${round.skipped.length} lasciate al cliente` : ''}${round.remaining ? `, ne restano ${round.remaining}` : ''}.`, draft.request_id,
        { sql: 'SELECT 1 FROM drafts WHERE id=?', args: [id] });
      result = { id, proposed: fresh.length, skipped: round.skipped, remaining: round.remaining };
    } else {
      const keys = p.all === true ? list.filter((x) => x.stato === 'proposta').map((x) => x.key) : (Array.isArray(p.keys) ? p.keys.map(String).slice(0, 300) : []);
      const chosen = list.filter((x) => x.stato === 'proposta' && keys.includes(x.key));
      assert(chosen.length, 'Nessuna scheda da approvare o scartare.', 422);
      const marked = list.map((x) => (chosen.includes(x) ? { ...x, stato: type === 'applySchede' ? 'approvata' : 'scartata' } : x));
      const nextCreative = JSON.stringify({ ...creative, schede: { ...schede, proposals: marked } });
      if (type === 'discardSchede') {
        await auditedBatch(db, [db.prepare('UPDATE drafts SET creative_json=?,updated_at=? WHERE id=? AND revision=?').bind(nextCreative, timestamp, id, revision)],
          'draft.schede_discard', `Schede scartate: ${chosen.map((x) => x.name).join(', ').slice(0, 300)}.`, draft.request_id, { sql: 'SELECT 1 FROM drafts WHERE id=?', args: [id] });
        result = { id, discarded: chosen.length };
      } else {
        const done = applySchede(menu, chosen, db.actor === 'jarvis' ? SCHEDE_AUTO_SOURCE : undefined);
        assert(done.applied.length, 'Le voci di queste schede non ci sono più nella bozza.', 409);
        const validation = validateMenu(done.menu);
        assert(!validation.errors.length, `Menù non valido con queste schede: ${validation.errors.slice(0, 3).join(' ')}`);
        const linkedRequest = await getOne(db, 'SELECT revision FROM requests WHERE id=?', draft.request_id);
        const menuJson = JSON.stringify(done.menu);
        const saved = await auditedBatch(db, [
          db.prepare("UPDATE drafts SET menu_json=?,creative_json=?,checks_json=?,provenance_json=?,status='revisione',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM requests WHERE requests.id=? AND requests.revision=?)")
            .bind(menuJson, nextCreative, JSON.stringify(checksDefault()), JSON.stringify([...parseList(draft.provenance_json), ...done.provenance]), timestamp, id, revision, draft.request_id, linkedRequest.revision),
          db.prepare('INSERT INTO draft_versions (id,draft_id,revision,menu_json,actor,created_at) SELECT ?,id,?,?,?,? FROM drafts WHERE id=? AND revision=?')
            .bind(uid(), revision + 1, menuJson, 'schede_jarvis', timestamp, id, revision + 1),
          db.prepare("UPDATE requests SET status='in_revisione',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM drafts WHERE drafts.id=? AND drafts.revision=? AND drafts.status='revisione')")
            .bind(timestamp, draft.request_id, linkedRequest.revision, id, revision + 1)
        ], 'draft.schede_apply', `${db.actor === 'jarvis' ? 'Schede messe in bozza da Jarvis (preparazione automatica, da approvare con l’anteprima)' : 'Schede approvate da Riccardo'}: ${done.applied.length} (${done.applied.join(', ').slice(0, 300)})${done.lost.length ? `; ${done.lost.length} voci non più nella bozza` : ''}.`, draft.request_id,
          { sql: 'SELECT 1 FROM draft_versions WHERE draft_id=? AND revision=?', args: [id, revision + 1] });
        assert(saved.every((entry) => entry.meta.changes === 1), 'Bozza o pratica modificata da un’altra sessione. Ricarica.', 409);
        result = { id, applied: done.applied.length, lost: done.lost, validation };
      }
    }
  } else if (type === 'findBottlePhotos') {
    // Foto delle bottiglie dai siti delle cantine (scelta di Baffone): diventano «Foto per il menu» proposte,
    // con la fonte, e vanno confermate in Revisione come quelle del cliente. Il menu non cambia qui.
    const id = identifier(p.id);
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', id);
    assert(draft, 'Bozza non trovata.', 404);
    assert(['bozza', 'revisione', 'pronta_pr'].includes(draft.status), 'Bozza già chiusa: apri una nuova pratica.', 409);
    const menu = JSON.parse(draft.menu_json);
    assert((menu?.premium && typeof menu.premium === 'object') || isBlanchSlug(draft.slug), 'Le foto delle cantine sono per il menu Premium (e per la carta dei vini di Trattoria Blanch).', 422);
    assert(env.BUCKET?.put, 'Archivio privato non configurato.', 503);
    assert(typeof env.AI?.run === 'function', 'Riconoscimento delle foto non disponibile in questo ambiente.', 503);
    const gemini = await geminiConfig(db, env);
    assert(gemini, 'Serve la chiave Gemini (Control Room → Lettura dei menu): la ricerca usa Google con il modello gratuito.', 503);
    const creative = parseCreative(draft.creative_json) || {};
    const searched = Array.isArray(creative.bottiglie?.cercate) ? creative.bottiglie.cercate : [];
    const media = await rows(db, "SELECT m.status, x.text_preview AS note FROM media_items m JOIN materials x ON x.id=m.material_id WHERE m.request_id=? AND x.source=? AND m.status<>'scartata'", draft.request_id, CANTINA_SOURCE);
    const pending = media.map((m) => parseSourceNote(m.note)?.wine).filter(Boolean);
    const all = winesWithoutPhoto(menu, [...searched.map((x) => x.key || x.name), ...pending], isBlanchSlug(draft.slug) ? isBlanchBottleSection : null);
    if (isBlanchSlug(draft.slug)) blanchProducers(all);
    const round = all.slice(0, BOTTLES_PER_ROUND);
    assert(round.length, all.length === 0 && !searched.length ? 'Tutti i vini hanno già una foto.' : 'Jarvis ha già cercato tutti i vini senza foto.', 422);
    const df = slotFrequencies(menuSlots(menu));
    const outcomes = [];
    for (const slot of round) {
      // Un sito che risponde in modo strano non deve fermare la ricerca degli altri vini.
      let res;
      try { res = await findBottle(gemini, slot, df, { classify: (bytes, mime) => classifyPhoto(env.AI, bytes, mime) }); }
      catch (error) { res = { reason: `ricerca non riuscita (${String(error?.message || 'errore').slice(0, 80)})` }; }
      if (!res.found) { outcomes.push({ name: slot.name, key: slot.key, found: false, reason: res.reason }); continue; }
      const f = res.found, materialId = uid(), key = `private/requests/${draft.request_id}/${materialId}`, stamp = now();
      const host = new URL(f.page).hostname.replace(/^www\./, '');
      await env.BUCKET.put(key, f.bytes, { httpMetadata: { contentType: f.mime } });
      await auditedBatch(db, [
        db.prepare("INSERT INTO materials (id,request_id,r2_key,filename,mime,size,source,processing_status,text_preview,created_at) VALUES (?,?,?,?,?,?,?,'foto_per_il_menu',?,?)")
          .bind(materialId, draft.request_id, key, `Bottiglia dal sito ${host}`.slice(0, 180), f.mime, f.bytes.length, CANTINA_SOURCE, sourceNote(slot, f.page, f.image), stamp),
        db.prepare("INSERT INTO media_items (id,request_id,material_id,kind,description,label_json,status,created_at,updated_at) VALUES (?,?,?,'bottiglia',?,?,'proposta',?,?)")
          .bind(uid(), draft.request_id, materialId, f.seen.description || '', JSON.stringify(f.seen.label || {}), stamp, stamp)
      ], 'media.cantina', `Foto della bottiglia di «${slot.name}» trovata su ${host}: da confermare in Revisione (verifica di poterla usare).`, draft.request_id,
        { sql: 'SELECT 1 FROM materials WHERE id=?', args: [materialId] });
      outcomes.push({ name: slot.name, key: slot.key, found: true, host });
    }
    const next = { ...creative, bottiglie: { cercate: [...searched, ...outcomes.map(({ name, key, found, reason, host }) => ({ name, ...(key && key !== name ? { key } : {}), found, reason: reason || '', host: host || '' }))].slice(-300), at: now() } };
    await db.prepare('UPDATE drafts SET creative_json=? WHERE id=?').bind(JSON.stringify(next), id).run();
    result = { id, found: outcomes.filter((o) => o.found).length, outcomes, remaining: Math.max(0, all.length - round.length) };
  } else if (type === 'recheckBottlePhotos') {
    // Inizio di ogni ricerca delle bottiglie: le foto prese dai siti con il produttore sbagliato (un «Friulano» di
    // un'altra cantina) si tolgono dal menu e si scartano; i vini non trovati la volta prima si cercano di nuovo.
    const id = identifier(p.id);
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', id);
    assert(draft, 'Bozza non trovata.', 404);
    const discarded = [];
    if (isBlanchSlug(draft.slug)) {
      const slots = blanchProducers(menuSlots(JSON.parse(draft.menu_json)));
      const found = await rows(db, "SELECT m.id, m.description, m.label_json, x.text_preview AS note FROM media_items m JOIN materials x ON x.id=m.material_id WHERE m.request_id=? AND x.source=? AND m.status IN ('proposta','confermata')", draft.request_id, CANTINA_SOURCE);
      for (const media of found) {
        const src = parseSourceNote(media.note);
        const slot = src && slots.find((s) => s.wine && (s.key || s.name) === src.wine);
        if (!slot || producerMatch(slot, { label: parseLabel(media.label_json), description: media.description || '', page: src.page, image: src.image })) continue;
        const fresh = await getOne(db, 'SELECT revision FROM drafts WHERE id=?', draft.id);
        await action(asJarvis(db), 'mediaRemove', { mediaId: media.id, revision: fresh.revision, discard: true, auto: true }, env);
        discarded.push(src.wine);
      }
    }
    const latest = await getOne(db, 'SELECT creative_json FROM drafts WHERE id=?', draft.id);
    const creative = parseCreative(latest.creative_json) || {};
    if (creative.bottiglie) await db.prepare('UPDATE drafts SET creative_json=? WHERE id=?').bind(JSON.stringify({ ...creative, bottiglie: { cercate: [], at: now() } }), draft.id).run();
    if (discarded.length) await auditedBatch(db, [], 'media.cantina_recheck', `Tolte ${discarded.length} foto di bottiglie di un'altra cantina: ${discarded.slice(0, 5).join(', ')}${discarded.length > 5 ? '…' : ''}.`, draft.request_id);
    result = { id, discarded };
  } else if (type === 'queueBottleSearch') {
    // «Cerca tutte le bottiglie»: Jarvis lavora in sottofondo, 3 vini per giro, mette le foto sui vini e alla fine avvisa su Telegram.
    const id = identifier(p.id);
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', id);
    assert(draft, 'Bozza non trovata.', 404);
    assert(['bozza', 'revisione', 'pronta_pr'].includes(draft.status), 'Bozza già chiusa: apri una nuova pratica.', 409);
    const menu = JSON.parse(draft.menu_json);
    assert((menu?.premium && typeof menu.premium === 'object') || isBlanchSlug(draft.slug), 'Le foto delle cantine sono per il menu Premium (e per la carta dei vini di Trattoria Blanch).', 422);
    const wines = winesWithoutPhoto(menu, [], isBlanchSlug(draft.slug) ? isBlanchBottleSection : null).length;
    assert(wines, 'Tutti i vini hanno già una foto.', 422);
    const queued = await enrollPrep({ get: missions.setting, put: missions.putSetting }, db, { draftId: draft.id, requestId: draft.request_id, plan: null,
      steps: ['bottiglie', 'foto', 'pronta'], maxRounds: Math.max(MAX_ROUNDS, Math.ceil(wines / BOTTLES_PER_ROUND) + 2), notifyOnly: true }, new Date(Date.now() - 10 * 60_000).toISOString());
    assert(queued, 'Jarvis sta già lavorando su questa bozza.', 409);
    await auditedBatch(db, [], 'media.cantina_queue', `Ricerca delle bottiglie in sottofondo: ${wines} vini senza foto.`, draft.request_id);
    result = { id, wines };
  } else if (type === 'entrustToJarvis') {
    // L'approvazione creativa «col tocco» vale solo dal riepilogo su Telegram, non da qui.
    result = await missions.entrust(db, env, { ...p, creativeEvidence: undefined });
  } else if (type === 'jarvisTick') {
    result = { done: await missions.tick(db, env) };
  } else if (type === 'jarvisDecide') {
    result = await missions.decide(db, env, identifier(p.missionId), p.yes === true);
  } else if (type === 'cancelMission') {
    const mission = await getOne(db, 'SELECT * FROM jarvis_missions WHERE id=?', identifier(p.missionId));
    assert(mission, 'Missione non trovata.', 404);
    assert(!['completata', 'annullata'].includes(mission.status), 'Missione già chiusa.', 409);
    const stamp = now();
    await auditedBatch(db, [db.prepare("UPDATE jarvis_missions SET status='annullata',note='Ripresa in mano da Riccardo.',revision=revision+1,updated_at=? WHERE id=? AND revision=?").bind(stamp, mission.id, mission.revision),
      db.prepare("UPDATE jarvis_outbox SET status='annullata',updated_at=? WHERE mission_id=? AND status='in_coda'").bind(stamp, mission.id)],
    'jarvis.cancel', 'Riccardo ha ripreso in mano la pratica: Jarvis si ferma.', mission.request_id);
    result = { id: mission.id };
  } else if (type === 'telegramLink') {
    assert(telegramReady(env), 'Manca il segreto TELEGRAM_BOT_TOKEN nel progetto Cloudflare.', 503);
    const secret = randomToken(32), code = randomToken(16);
    const me = await getMe(env);
    assert(me?.ok && me.result?.username, 'Telegram non riconosce il token del bot: controlla TELEGRAM_BOT_TOKEN.', 502);
    await missions.putSetting(db, 'telegram_webhook_secret', secret);
    const hook = await setWebhook(env, secret);
    assert(hook?.ok, `Telegram ha rifiutato il collegamento (${String(hook?.description || 'errore').slice(0, 120)}).`, 502);
    await missions.putSetting(db, 'telegram_pair_code', code);
    await missions.putSetting(db, 'telegram_pair_until', new Date(Date.now() + 15 * 60_000).toISOString());
    await auditedBatch(db, [], 'jarvis.telegram_pairing', `Codice di collegamento Telegram generato per @${me.result.username} (valido 15 minuti).`, null);
    result = { username: me.result.username, link: `https://t.me/${me.result.username}?start=${code}` };
  } else if (type === 'jarvisBriefing') {
    result = { text: await missions.briefing(db, env, { force: true }) };
  } else if (type === 'setVoice') {
    // Voce di Jarvis: la chiave resta solo nel database privato e non torna mai all'interfaccia.
    const provider = String(p.provider || '');
    assert(['elevenlabs', 'openai', 'nessuna'].includes(provider), 'Servizio voce non valido.');
    const voiceId = String(p.voiceId || '').trim();
    assert(!voiceId || /^[A-Za-z0-9_-]{2,40}$/.test(voiceId), 'Voce non valida.');
    const apiKey = String(p.apiKey || '').trim();
    assert(!apiKey || /^[A-Za-z0-9_\-.]{20,200}$/.test(apiKey), 'Chiave non valida: incollala senza spazi.');
    if (provider === 'nessuna') { await missions.putSetting(db, 'voice_provider', ''); await missions.putSetting(db, 'voice_api_key', ''); }
    else {
      assert(apiKey || (await missions.setting(db, 'voice_api_key')), 'Incolla la chiave del servizio voce.');
      await missions.putSetting(db, 'voice_provider', provider);
      await missions.putSetting(db, 'voice_id', voiceId);
      if (apiKey) await missions.putSetting(db, 'voice_api_key', await seal(env, apiKey));
    }
    await auditedBatch(db, [], 'jarvis.voice_settings', `Voce di Jarvis: ${provider}${voiceId ? ` (${voiceId})` : ''}.`, null);
    result = { ok: true };
  } else if (type === 'setReaderKey') {
    // Chiave di Google AI Studio per Gemini: salvata cifrata, provata subito elencando i modelli disponibili.
    assert(db.actor !== 'jarvis', 'Solo Riccardo può cambiare la chiave di lettura.', 403);
    // Copiata da iPhone o dal Mac può portarsi dietro spazi, a capo o virgolette; le chiavi nuove di Google hanno anche i punti («AQ.…»).
    const apiKey = String(p.apiKey || '').replace(/[\s"'“”‘’`]/g, '');
    if (p.remove === true) {
      await missions.putSetting(db, 'gemini_api_key', ''); await missions.putSetting(db, 'gemini_models', '[]');
      await auditedBatch(db, [], 'jarvis.reader_settings', 'Lettura dei menu: Gemini disattivato, restano i modelli di Cloudflare.', null);
      result = { ok: true, models: [] };
    } else {
      assert(/^[A-Za-z0-9._\-]{20,200}$/.test(apiKey), `Questa non sembra una chiave di Google (${apiKey.length} caratteri): ricopiala da AI Studio con il tasto «Copia».`);
      const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': apiKey } }).catch(() => null);
      const data = response ? await response.json().catch(() => ({})) : {};
      assert(response?.ok, `Google non accetta la chiave${data?.error?.status ? ` (${data.error.status})` : ''}: controllala in AI Studio.`, 422);
      const available = new Set((data.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => String(m.name || '').replace(/^models\//, '')));
      const models = GEMINI_PREFERRED.filter((m) => available.has(m)).slice(0, 2);
      assert(models.length, 'La chiave funziona ma non trovo modelli Gemini adatti alle foto.', 422);
      await missions.putSetting(db, 'gemini_api_key', await seal(env, apiKey));
      await missions.putSetting(db, 'gemini_models', JSON.stringify(models));
      await auditedBatch(db, [], 'jarvis.reader_settings', `Lettura dei menu con Gemini: ${models.join(' + ')}.`, null);
      result = { ok: true, models };
    }
  } else if (type === 'testVoice') {
    const chat = await missions.setting(db, 'telegram_chat_id');
    assert(chat && telegramReady(env), 'Telegram non ancora collegato.', 409);
    const audio = await speak({ provider: await missions.setting(db, 'voice_provider'), apiKey: await readSealedSetting(env, missions.setting, missions.putSetting, db, 'voice_api_key'), voiceId: await missions.setting(db, 'voice_id') },
      'Buonasera Riccardo. Sono Jarvis. Da adesso puoi parlarmi con un vocale: ti ascolto, preparo il lavoro e aspetto sempre il tuo sì prima di pubblicare.');
    assert(audio, 'La voce non ha risposto: controlla servizio e chiave.', 502);
    const sent = await sendVoice(env, chat, audio, 'Prova voce di Jarvis.');
    assert(sent?.ok, 'Telegram non ha accettato il vocale.', 502);
    result = { ok: true };
  } else if (type === 'telegramTest') {
    const chat = await missions.setting(db, 'telegram_chat_id');
    assert(chat && telegramReady(env), 'Telegram non ancora collegato.', 409);
    const sent = await sendTelegram(env, chat, 'Prova dalla Control Room: Jarvis ti sente.');
    assert(sent?.ok, 'Telegram non ha consegnato il messaggio.', 502);
  } else if (type === 'runAutopilot') {
    result = { done: await runAutopilot(db, env) };
  } else if (type === 'applySourceExtras') {
    // Coperto e allergeni dichiarati nel testo della richiesta: ricalcolati sul server dal
    // testo salvato, applicati solo se scelti da Riccardo, con la riga come fonte.
    const id = identifier(p.draftId), revision = Number(p.revision);
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', id);
    assert(draft, 'Bozza non trovata.', 404);
    assert(Number.isInteger(revision) && revision === draft.revision, 'Bozza modificata da un’altra sessione. Ricarica.', 409);
    assert(['bozza', 'revisione', 'pronta_pr'].includes(draft.status), 'Bozza già chiusa: apri una nuova pratica.', 409);
    const linkedRequest = await getOne(db, 'SELECT revision,source_text FROM requests WHERE id=?', draft.request_id);
    const menu = JSON.parse(draft.menu_json);
    const chosen = new Set(Array.isArray(p.accept) ? p.accept.map(String) : []);
    const selected = allExtras(linkedRequest.source_text, menu).filter((entry) => entry.type !== 'manuale' && chosen.has(entry.id));
    assert(selected.length, 'Seleziona almeno un dato da inserire.', 422);
    const applied = applyExtras(menu, selected, (entry) => (entry.line ? `riga ${entry.line}` : 'numeri allergeni scritti dal locale sotto il piatto'));
    const validation = validateMenu(applied.menu);
    assert(!validation.errors.length, `Menù non valido: ${validation.errors.slice(0, 3).join(' ')}`);
    const paths = new Set(applied.provenance.map((row) => row.path));
    const provenance = [...parseList(draft.provenance_json).filter((row) => !paths.has(row.path)), ...applied.provenance];
    const menuJson = JSON.stringify(applied.menu), timestamp = now();
    const summaryText = selected.map((entry) => entry.type === 'coperto' ? `coperto ${entry.value} (riga ${entry.line})` : `${entry.name}: ${entry.label} (riga ${entry.line})`).join('; ');
    const saved = await auditedBatch(db, [
      db.prepare("UPDATE drafts SET menu_json=?,checks_json=?,provenance_json=?,status='revisione',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM requests WHERE requests.id=? AND requests.revision=?)")
        .bind(menuJson, JSON.stringify(checksDefault()), JSON.stringify(provenance), timestamp, id, revision, draft.request_id, linkedRequest.revision),
      db.prepare('INSERT INTO draft_versions (id,draft_id,revision,menu_json,actor,created_at) SELECT ?,id,?,?,?,? FROM drafts WHERE id=? AND revision=?')
        .bind(uid(), revision + 1, menuJson, 'dati_dal_locale', timestamp, id, revision + 1),
      db.prepare("UPDATE requests SET status='in_revisione',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM drafts WHERE drafts.id=? AND drafts.revision=? AND drafts.status='revisione')")
        .bind(timestamp, draft.request_id, linkedRequest.revision, id, revision + 1)
    ], 'draft.source_extras', `Dati del locale inseriti da Riccardo: ${summaryText}.`.slice(0, 900), draft.request_id,
      { sql: 'SELECT 1 FROM draft_versions WHERE draft_id=? AND revision=?', args: [id, revision + 1] });
    assert(saved.every((entry) => entry.meta.changes === 1), 'Bozza o pratica modificata da un’altra sessione. Ricarica.', 409);
    result = { id, applied: selected.length, validation };
  } else if (type === 'applyReplyChanges') {
    // Modifiche chieste dal locale: Jarvis le ricalcola dal testo salvato (mai dal browser)
    // e applica solo quelle scelte da Riccardo. Le fonti dei valori invariati restano.
    const id = identifier(p.draftId), revision = Number(p.revision);
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', id);
    assert(draft, 'Bozza non trovata.', 404);
    assert(Number.isInteger(revision) && revision === draft.revision, 'Bozza modificata da un’altra sessione. Ricarica.', 409);
    assert(['bozza', 'revisione'].includes(draft.status), 'La bozza non è in revisione.', 409);
    const approval = await getOne(db, 'SELECT * FROM publication_approvals WHERE draft_id=?', id);
    assert(approval && approval.status === 'modifiche_richieste' && approval.reply_text, 'Nessuna richiesta di modifiche del locale da applicare.', 409);
    const menu = JSON.parse(draft.menu_json);
    const proposals = proposeReplyChanges(approval.reply_text, menu);
    const chosen = new Set(Array.isArray(p.accept) ? p.accept.map(String) : []);
    const selected = proposals.filter((entry) => entry.type !== 'manuale' && chosen.has(entry.id));
    assert(selected.length, 'Seleziona almeno una modifica da applicare.');
    const sectionsChoice = p.sections && typeof p.sections === 'object' ? p.sections : {};
    const source = `Risposta del locale (rif. ${approval.reference_code})`;
    const applied = applyMenuChanges(menu, parseList(draft.provenance_json), selected, { source, sections: sectionsChoice });
    const { next, added } = applied;
    let { provenance } = applied;
    let finalMenu = next, translationNote = '';
    const newProvenance = [...applied.newProvenance];
    if (added.length && (menu.lingue || []).includes('en') && autoTranslationReady(env)) {
      const translation = await translateMenu(env.AI, next, { lang: 'en', gemini: await geminiConfig(db, env) });
      if (translation.translated) { finalMenu = translation.menu; newProvenance.push(...translation.provenance); }
      if (translation.skipped?.length) translationNote = ` ${translation.skipped.length} nomi da tradurre a mano.`;
    }
    const validation = validateMenu(finalMenu);
    assert(!validation.errors.length, `Menù non valido: ${validation.errors.slice(0, 3).join(' ')}`);
    const changedPaths = new Set(newProvenance.map((row) => row.path));
    provenance = [...keepProvenance(provenance.filter((row) => !changedPaths.has(row.path)), finalMenu), ...newProvenance];
    const linkedRequest = await getOne(db, 'SELECT revision FROM requests WHERE id=?', draft.request_id);
    const menuJson = JSON.stringify(finalMenu), timestamp = now();
    const summaryText = selected.map((entry) => entry.type === 'prezzo' ? `${entry.name} ${entry.before} → ${entry.after}`
      : entry.type === 'aggiungi' ? `aggiunto ${entry.name} ${entry.price}` : entry.type === 'coperto' ? `coperto ${entry.value}`
      : entry.type === 'allergeni' ? `allergeni ${entry.name}: ${entry.label}` : `rimosso ${entry.name}`).join('; ');
    const saved = await auditedBatch(db, [
      db.prepare("UPDATE drafts SET menu_json=?,checks_json=?,provenance_json=?,status='revisione',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM requests WHERE requests.id=? AND requests.revision=?)")
        .bind(menuJson, JSON.stringify(checksDefault()), JSON.stringify(provenance), timestamp, id, revision, draft.request_id, linkedRequest.revision),
      db.prepare('INSERT INTO draft_versions (id,draft_id,revision,menu_json,actor,created_at) SELECT ?,id,?,?,?,? FROM drafts WHERE id=? AND revision=?')
        .bind(uid(), revision + 1, menuJson, 'risposta_locale', timestamp, id, revision + 1),
      db.prepare("UPDATE requests SET status='in_revisione',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM drafts WHERE drafts.id=? AND drafts.revision=? AND drafts.status='revisione')")
        .bind(timestamp, draft.request_id, linkedRequest.revision, id, revision + 1)
    ], 'draft.reply_changes', `Modifiche del locale applicate da Riccardo (rif. ${approval.reference_code}): ${summaryText}.${translationNote}`.slice(0, 900), draft.request_id,
      { sql: 'SELECT 1 FROM draft_versions WHERE draft_id=? AND revision=?', args: [id, revision + 1] });
    assert(saved.every((entry) => entry.meta.changes === 1), 'Bozza o pratica modificata da un’altra sessione. Ricarica.', 409);
    result = { id, applied: selected.length, validation };
  } else if (type === 'saveDraft') {
    const id = identifier(p.id), revision = Number(p.revision);
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', id);
    assert(draft, 'Bozza non trovata.', 404);
    assert(Number.isInteger(revision) && revision === draft.revision, 'Bozza modificata da un’altra sessione. Ricarica.', 409);
    assert(['bozza', 'revisione', 'pronta_pr'].includes(draft.status), 'Bozza già chiusa: apri una nuova pratica.', 409);
    const linkedRequest = await getOne(db, 'SELECT kind,menu_id,revision FROM requests WHERE id=?', draft.request_id);
    const menu = p.menu, slug = clean(p.slug ?? menu?.id, 64, 'Slug');
    assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug), 'Slug non valido.');
    assert(menu && typeof menu === 'object' && !Array.isArray(menu) && menu.id === slug, 'ID JSON e slug non corrispondono.');
    if (linkedRequest.kind !== 'nuovo' || linkedRequest.menu_id) assert(slug === draft.slug, 'Aggiornamento: non cambiare il Menu ID di un QR già distribuito.', 422);
    if (slug !== draft.slug) await assertSlugFree(db, slug, draft.request_id, null);
    assert(JSON.stringify(menu).length <= 250_000, 'Menù troppo grande.');
    const validation = validateMenu(menu);
    assert(!validation.errors.length, `Menù non valido: ${validation.errors.slice(0, 3).join(' ')}`);
    const menuJson = JSON.stringify(menu), timestamp = now();
    // La provenienza resta solo per i valori identici a quelli attestati: un salvataggio
    // senza modifiche non cancella le fonti, un valore cambiato perde la sua.
    const keptProvenance = keepProvenance(parseList(draft.provenance_json), menu);
    const saved = await auditedBatch(db, [
      db.prepare("UPDATE drafts SET slug=?,menu_json=?,checks_json=?,provenance_json=?,status='revisione',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM requests WHERE requests.id=? AND requests.revision=?)")
        .bind(slug, menuJson, JSON.stringify(checksDefault()), JSON.stringify(keptProvenance), timestamp, id, revision, draft.request_id, linkedRequest.revision),
      db.prepare('INSERT INTO draft_versions (id,draft_id,revision,menu_json,actor,created_at) SELECT ?,id,?,? ,?,? FROM drafts WHERE id=? AND revision=?')
        .bind(uid(), revision + 1, menuJson, 'owner', timestamp, id, revision + 1),
      db.prepare("UPDATE requests SET status='in_revisione',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM drafts WHERE drafts.id=? AND drafts.revision=? AND drafts.status='revisione')")
        .bind(timestamp, draft.request_id, linkedRequest.revision, id, revision + 1)
    ], 'draft.save', `Versione ${revision + 1} salvata; ${validation.warnings.length} avvisi ancora da verificare.`, draft.request_id,
      { sql: 'SELECT 1 FROM draft_versions WHERE draft_id=? AND revision=?', args: [id, revision + 1] });
    assert(saved.every((entry) => entry.meta.changes === 1), 'Bozza o pratica modificata da un’altra sessione. Ricarica.', 409);
    result = { id, validation };
  } else if (type === 'editDraftOps' || type === 'restoreDraftSnapshot') {
    // Modifiche dettate a Jarvis (Telegram) o loro annullamento: stesso salvataggio della Revisione,
    // con blocco ottimistico, validazione completa e versione registrata. La checklist si azzera.
    const id = identifier(p.id), revision = Number(p.revision);
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', id);
    assert(draft, 'Bozza non trovata.', 404);
    assert(Number.isInteger(revision) && revision === draft.revision, 'Bozza modificata da un’altra sessione.', 409);
    assert(['bozza', 'revisione', 'pronta_pr'].includes(draft.status), 'Bozza già chiusa.', 409);
    const linkedRequest = await getOne(db, 'SELECT kind,menu_id,revision,status FROM requests WHERE id=?', draft.request_id);
    assert(!['completata', 'archiviata', 'chiusa'].includes(linkedRequest?.status), 'Pratica chiusa: menu già pubblicato.', 409);
    let menu, provenance, summary = '', needsEnglish = false;
    if (type === 'editDraftOps') {
      const before = JSON.parse(draft.menu_json);
      const applied = applyDraftOps(before, parseList(draft.provenance_json), Array.isArray(p.ops) ? p.ops : [], clean(p.source || 'Riccardo (Telegram)', 80, 'Fonte'));
      menu = applied.menu; provenance = applied.provenance; summary = applied.summary.join(' '); needsEnglish = applied.needsEnglish;
      assert(applied.summary.length, 'Nessuna modifica da applicare.', 422);
    } else {
      menu = p.menu; provenance = Array.isArray(p.provenance) ? p.provenance : [];
      summary = 'Ripristinata la versione precedente.';
    }
    assert(menu && typeof menu === 'object' && !Array.isArray(menu) && menu.id === draft.slug, 'Il Menu ID non deve cambiare.', 422);
    const validation = validateMenu(menu);
    assert(!validation.errors.length, `Menù non valido: ${validation.errors.slice(0, 3).join(' ')}`, 422);
    const menuJson = JSON.stringify(menu), timestamp = now();
    assert(menuJson.length <= 250_000, 'Menù troppo grande.');
    const saved = await auditedBatch(db, [
      db.prepare("UPDATE drafts SET menu_json=?,checks_json=?,provenance_json=?,status='revisione',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM requests WHERE requests.id=? AND requests.revision=?)")
        .bind(menuJson, JSON.stringify(checksDefault()), JSON.stringify(provenance), timestamp, id, revision, draft.request_id, linkedRequest.revision),
      db.prepare('INSERT INTO draft_versions (id,draft_id,revision,menu_json,actor,created_at) SELECT ?,id,?,?,?,? FROM drafts WHERE id=? AND revision=?')
        .bind(uid(), revision + 1, menuJson, type === 'editDraftOps' ? 'jarvis_telegram' : 'annulla_telegram', timestamp, id, revision + 1),
      db.prepare("UPDATE requests SET status='in_revisione',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM drafts WHERE drafts.id=? AND drafts.revision=? AND drafts.status='revisione')")
        .bind(timestamp, draft.request_id, linkedRequest.revision, id, revision + 1)
    ], type === 'editDraftOps' ? 'draft.telegram_edit' : 'draft.telegram_undo', summary.slice(0, 400), draft.request_id,
      { sql: 'SELECT 1 FROM draft_versions WHERE draft_id=? AND revision=?', args: [id, revision + 1] });
    assert(saved.every((entry) => entry.meta.changes === 1), 'Bozza o pratica modificata da un’altra sessione.', 409);
    result = { id, revision: revision + 1, summary, needsEnglish, validation: { warnings: validation.warnings.length } };
  } else if (type === 'reviewDraft') {
    const id = identifier(p.id), revision = Number(p.revision);
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', id);
    assert(draft, 'Bozza non trovata.', 404);
    assert(revision === draft.revision, 'Revisione superata. Ricarica.', 409);
    assert(['bozza', 'revisione', 'pronta_pr'].includes(draft.status), 'Revisione chiusa.', 409);
    const owning = await getOne(db, 'SELECT status FROM requests WHERE id=?', draft.request_id);
    assert(!['completata', 'archiviata', 'chiusa'].includes(owning?.status), 'Pratica chiusa: menu già pubblicato.', 409);
    const selections = p.checks;
    assert(selections && typeof selections === 'object' && ['prices', 'allergens', 'languages', 'clientApproval'].every((key) => typeof selections[key] === 'boolean'), 'Conferme incomplete.');
    const checks = Object.fromEntries(['prices', 'allergens', 'languages', 'clientApproval'].map((key) => [key, selections[key]]));
    // Il consenso del cliente non si spunta a mano: arriva solo dalla sua risposta email
    // confermata da Riccardo (publication_approvals) e vale per il contenuto attuale.
    const linkedKind = (await getOne(db, 'SELECT kind FROM requests WHERE id=?', draft.request_id))?.kind;
    const clientGate = await approvalFor(db, draft, linkedKind);
    checks.clientApproval = clientGate.valid;
    checks.clientApprovalEvidence = clientGate.valid ? clientGate.approval.approval_evidence : '';
    checks.fieldEvidence = Object.fromEntries(['prices', 'allergens', 'languages'].map((key) => [key,
      checks[key] ? clean(p.fieldEvidence?.[key], 500, EVIDENCE_LABELS[key]) : '']));
    checks.allergenOmissionConfirmed = checks.allergens && p.allergenOmissionConfirmed === true;
    // Approvazione creativa (obbligatoria solo per Premium): conferma di Riccardo, non del locale.
    checks.creativeApproval = p.creativeApproval === true;
    checks.creativeApprovalEvidence = checks.creativeApproval ? clean(p.creativeApprovalEvidence, 500, 'Riferimento approvazione creativa') : '';
    const request = await getOne(db, 'SELECT revision,plan FROM requests WHERE id=?', draft.request_id);
    const validation = validateMenu(JSON.parse(draft.menu_json));
    assert(!validation.errors.length, `Correggi il menù: ${validation.errors[0]}`);
    if (INTERNAL_CHECKS.every((key) => checks[key])) {
      const internal = internalIssues(JSON.parse(draft.menu_json), checks, request.plan);
      assert(!internal.length, internal[0], 422);
    }
    const ready = ['prices', 'allergens', 'languages', 'clientApproval'].every((key) => checks[key]);
    if (ready) {
      const review = reviewIssues(JSON.parse(draft.menu_json), checks, request.plan);
      assert(!review.issues.length, review.issues[0], 422);
    }
    const stamp = now();
    const changed = await auditedBatch(db, [
      db.prepare('UPDATE drafts SET checks_json=?,status=?,revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM requests WHERE requests.id=? AND requests.revision=?)')
        .bind(JSON.stringify(checks), ready ? 'pronta_pr' : 'revisione', stamp, id, revision, draft.request_id, request.revision),
      db.prepare('UPDATE requests SET status=?,revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM drafts WHERE drafts.id=? AND drafts.revision=? AND drafts.status=?)')
        .bind(ready ? 'approvata' : 'in_revisione', stamp, draft.request_id, request.revision, id, revision + 1, ready ? 'pronta_pr' : 'revisione')
    ], 'draft.review', ready ? 'Conferme editoriali registrate; PR solo simulata.' : 'Checklist editoriale aggiornata.', draft.request_id,
      { sql: 'SELECT 1 FROM drafts WHERE id=? AND revision=? AND updated_at=?', args: [id, revision + 1, stamp] });
    assert(changed[0].meta.changes === 1 && changed[1].meta.changes === 1, 'Revisione superata. Ricarica.', 409);
    result = { id, ready, validation };
  } else if (type === 'preparePr') {
    assert(String(env?.GITHUB_PROVIDER || 'mock').trim() !== 'live', 'GitHub reale attivo: usa Apri PR su GitHub e Pubblica.', 409);
    const id = identifier(p.id), revision = Number(p.revision);
    assert(p.confirmation === 'CONFERMO PR DI PROVA', 'Conferma esplicita mancante.', 403);
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', id);
    assert(draft, 'Bozza non trovata.', 404);
    assert(draft.revision === revision && draft.status === 'pronta_pr', 'Bozza o revisione non pronta. Ricarica.', 409);
    const checks = JSON.parse(draft.checks_json);
    const validation = validateMenu(JSON.parse(draft.menu_json));
    assert(!validation.errors.length, 'Validazione menù fallita.');
    const planRow = await getOne(db, 'SELECT plan FROM requests WHERE id=?', draft.request_id);
    assert(!reviewIssues(JSON.parse(draft.menu_json), checks, planRow?.plan ?? null).issues.length,
      'Conferme o fonti editoriali mancanti: torna alla checklist.', 403);
    const prKind = (await getOne(db, 'SELECT kind FROM requests WHERE id=?', draft.request_id))?.kind;
    const prGate = await approvalFor(db, draft, prKind);
    assert(prGate.valid, prGate.stale ? 'La bozza è cambiata dopo l’approvazione del cliente: prepara e invia una nuova anteprima.' : 'Manca l’approvazione del cliente: invia l’anteprima e registra la sua risposta.', 403);
    assert(!prGate.activationMissing, 'Menu nuovo: registra prima l’attivazione del servizio (prova, annuale o acconto Premium).', 403);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(draft.menu_json));
    const snapshotSha = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    const proposalId = uid();
    const request = await getOne(db, 'SELECT r.*,c.name AS client_name FROM requests r JOIN clients c ON c.id=r.client_id WHERE r.id=?', draft.request_id);
    const sourceFiles = (await rows(db, 'SELECT filename FROM materials WHERE request_id=? AND archived_at IS NULL', draft.request_id)).map((file) => file.filename);
    const proposal = integrations(env).github.prepare({ clientName: request.client_name, requestKind: request.kind,
      requestId: draft.request_id, slug: draft.slug, menu: JSON.parse(draft.menu_json), sourceFiles });
    const prepared = await auditedBatch(db, [
      db.prepare("UPDATE drafts SET status='pr_simulata',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND status='pronta_pr' AND EXISTS (SELECT 1 FROM requests WHERE requests.id=? AND requests.revision=?)")
        .bind(now(), id, revision, draft.request_id, request.revision),
      db.prepare("INSERT INTO pr_proposals (id,draft_id,revision,snapshot_sha,diff_json,branch_name,file_path,commit_message,pr_body,status,created_at) SELECT ?,id,?,?,?,?,?,?,?,?,? FROM drafts WHERE id=? AND revision=? AND status='pr_simulata'")
        .bind(proposalId, revision, snapshotSha, JSON.stringify(proposal.changes), proposal.branchName,
          proposal.filePath, proposal.commitMessage, proposal.prBody, 'mock', now(), id, revision + 1),
      db.prepare("UPDATE requests SET status='pronta_pubblicazione',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM drafts WHERE drafts.id=? AND drafts.revision=? AND drafts.status='pr_simulata')")
        .bind(now(), draft.request_id, request.revision, id, revision + 1)
    ], 'pr.mock', `PR simulata; SHA bozza ${snapshotSha.slice(0, 12)}. Nessuna scrittura su GitHub.`, draft.request_id,
      { sql: 'SELECT 1 FROM pr_proposals WHERE id=?', args: [proposalId] });
    assert(prepared.every((entry) => entry.meta.changes === 1), 'Bozza o pratica modificata da un’altra sessione. Ricarica.', 409);
    result = { id: proposalId, simulated: true, snapshotSha };
  } else if (type === 'simulatePublish') {
    assert(String(env?.GITHUB_PROVIDER || 'mock').trim() !== 'live', 'GitHub reale attivo: usa Apri PR su GitHub e Pubblica.', 409);
    const id = identifier(p.id), revision = Number(p.revision);
    assert(p.confirmation === 'CONFERMO PUBBLICAZIONE SIMULATA', 'Seconda conferma esplicita mancante.', 403);
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', id);
    assert(draft && draft.status === 'pr_simulata' && draft.revision === revision, 'PR simulata o revisione non disponibile.', 409);
    assert(await getOne(db, 'SELECT id FROM pr_proposals WHERE draft_id=? AND status=?', id, 'mock'), 'Nessuna proposta simulata.', 409);
    const stamp = now();
    const completed = await auditedBatch(db, [
      db.prepare("UPDATE drafts SET status='pubblicazione_simulata',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND status='pr_simulata'").bind(stamp, id, revision),
      db.prepare("UPDATE requests SET status='completata',revision=revision+1,updated_at=? WHERE id=? AND EXISTS (SELECT 1 FROM drafts WHERE drafts.id=? AND drafts.revision=? AND drafts.status='pubblicazione_simulata')")
        .bind(stamp, draft.request_id, id, revision + 1)
    ], 'publish.mock', 'Pubblicazione simulata: nessun deploy, QR reale o merge.', draft.request_id,
      { sql: 'SELECT 1 FROM drafts WHERE id=? AND revision=? AND updated_at=?', args: [id, revision + 1, stamp] });
    assert(completed[0].meta.changes === 1 && completed[1].meta.changes === 1, 'Revisione modificata da un’altra sessione. Ricarica.', 409);
    result = { id, simulated: true };
  } else if (type === 'mockIncomingWhatsapp') {
    const from = clean(p.from, 40, 'Numero WhatsApp');
    assert(/^\+?[0-9\s()-]{7,40}$/.test(from), 'Numero di prova non valido.');
    const body = clean(p.body, 5_000, 'Messaggio in entrata');
    const normalized = from.replace(/\D/g, '');
    const candidates = await rows(db, 'SELECT id,name,phone FROM clients WHERE phone IS NOT NULL');
    const client = candidates.find((item) => item.phone.replace(/\D/g, '') === normalized);
    assert(client, 'Numero non associato a una scheda cliente: collegalo prima della simulazione.', 422);
    const classified = integrations(env).whatsapp.classify(body);
    const requestId = uid(), messageId = uid(), stamp = now();
    await auditedBatch(db, [
      db.prepare('INSERT INTO requests (id,client_id,subject,source_channel,source_text,kind,status,plan,revision,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
        .bind(requestId, client.id, `WhatsApp demo · ${client.name}`, 'whatsapp', body, classified.request_type, 'nuova', 'da_definire', 1, stamp, stamp),
      db.prepare('INSERT INTO messages (id,request_id,channel,body,status,created_at) VALUES (?,?,?,?,?,?)')
        .bind(messageId, requestId, 'whatsapp', body, 'bozza_mock', stamp)
    ], 'whatsapp.incoming.mock', `Messaggio in ingresso simulato; classificazione ${classified.request_type}.`, requestId,
      { sql: 'SELECT 1 FROM messages WHERE id=? AND request_id=?', args: [messageId, requestId] });
    return { state: await state(db, env), result: { id: requestId, classification: classified, simulated: true } };
  } else if (type === 'mockCall') {
    const requestId = identifier(p.requestId);
    assert(await getOne(db, 'SELECT id FROM requests WHERE id=?', requestId), 'Pratica non trovata.', 404);
    const message = clean(p.message, 1000, 'Avviso telefonico');
    const id = uid();
    await auditedBatch(db, [db.prepare('INSERT INTO notifications (id,request_id,channel,subject,body,priority,status,created_at) VALUES (?,?,?,?,?,?,?,?)')
      .bind(id, requestId, 'telefono', 'Chiamata di prova · non avviata', message, 'urgente', 'mock', now())],
      'call.mock', 'Chiamata simulata verso il proprietario: non è stato composto alcun numero.', requestId,
      { sql: 'SELECT 1 FROM notifications WHERE id=?', args: [id] });
    result = { id, simulated: true };
  } else if (type === 'setMaterialTranscript') {
    const materialId = identifier(p.materialId), revision = Number(p.requestRevision);
    const sourceText = clean(p.text, 50_000, 'Trascrizione manuale');
    assert(sourceText.length >= 5, 'Trascrizione troppo breve.');
    const material = await getOne(db, 'SELECT * FROM materials WHERE id=? AND archived_at IS NULL', materialId);
    assert(material, 'Materiale non trovato o archiviato.', 404);
    const request = await getOne(db, 'SELECT id,revision,status FROM requests WHERE id=?', material.request_id);
    assert(Number.isInteger(revision) && request?.revision === revision, 'Pratica modificata nel frattempo. Ricarica.', 409);
    assert(!['completata', 'archiviata', 'chiusa'].includes(request.status), 'Pratica non modificabile.', 409);
    const linkedDraft = await getOne(db, 'SELECT status FROM drafts WHERE request_id=?', request.id);
    assert(!linkedDraft || !['pr_simulata', 'pubblicazione_simulata'].includes(linkedDraft.status), 'Fonte bloccata dopo la proposta.', 409);
    assert(env.BUCKET?.get, 'Archivio privato non configurato.', 503);
    const object = await env.BUCKET.get(material.r2_key);
    assert(object?.arrayBuffer, 'File originale privato non disponibile.', 404);
    const digest = await crypto.subtle.digest('SHA-256', await object.arrayBuffer());
    const hash = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    const stamp = now(), id = uid();
    const writes = [
      db.prepare(`INSERT INTO material_analyses (id,material_id,request_id,source_sha256,source_text,provenance_json,warnings_json,status,created_at)
        VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(material_id) DO UPDATE SET id=excluded.id, source_sha256=excluded.source_sha256,
        source_text=excluded.source_text, provenance_json=excluded.provenance_json, warnings_json=excluded.warnings_json,
        status=excluded.status, created_at=excluded.created_at`)
        .bind(id, materialId, request.id, hash, sourceText,
          JSON.stringify([{ materialId, method: 'manual', reviewed: false }]),
          JSON.stringify(['Trascrizione manuale: confrontare con il file originale; nessun OCR automatico.']), 'needs_review', stamp),
      db.prepare("UPDATE requests SET status='in_revisione',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM material_analyses WHERE material_id=? AND id=?)")
        .bind(stamp, request.id, revision, materialId, id),
      db.prepare("UPDATE drafts SET checks_json=?,status='revisione',revision=revision+1,updated_at=? WHERE request_id=? AND status IN ('bozza','revisione','pronta_pr') AND EXISTS (SELECT 1 FROM material_analyses WHERE material_id=? AND id=?)")
        .bind(JSON.stringify(checksDefault()), stamp, request.id, materialId, id)
    ];
    const changed = await auditedBatch(db, writes, 'material.transcription.manual',
      'Trascrizione manuale salvata; conferme editoriali invalidate.', request.id,
      { sql: 'SELECT 1 FROM requests WHERE id=? AND revision=? AND updated_at=?', args: [request.id, revision + 1, stamp] });
    assert(changed[1].meta.changes === 1, 'Pratica modificata nel frattempo. Ricarica.', 409);
    result = { id, materialId, sourceSha256: hash, status: 'needs_review' };
  } else if (type === 'readMaterial') {
    // Jarvis legge una foto (due modelli, solo voci concordi) o un PDF (testo incorporato).
    // Il risultato è una FONTE da verificare, non il menu: entra nella bozza alla generazione.
    const materialId = identifier(p.materialId);
    const material = await getOne(db, 'SELECT * FROM materials WHERE id=? AND archived_at IS NULL', materialId);
    assert(material, 'Materiale non trovato o archiviato.', 404);
    assert(material.mime === 'application/pdf' || PHOTO_TYPES.has(material.mime), 'Jarvis legge solo foto (JPG, PNG, WebP) e PDF.', 422);
    const request = await getOne(db, 'SELECT id,status FROM requests WHERE id=?', material.request_id);
    assert(!['completata', 'archiviata', 'chiusa'].includes(request?.status), 'Pratica chiusa.', 409);
    assert(env.BUCKET?.get, 'Archivio privato non configurato.', 503);
    const object = await env.BUCKET.get(material.r2_key);
    assert(object?.arrayBuffer, 'File originale privato non disponibile.', 404);
    const bytes = new Uint8Array(await object.arrayBuffer());
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    // Premium su misura: prima Jarvis guarda che cosa mostra la foto (una lettura sola). Logo,
    // bottiglie, piatti e locale non sono pagine di menu: vanno tra le «Foto per il menu», da
    // confermare in Revisione, e non consumano la lettura doppia. Nel dubbio si legge come menu.
    let premiumPhoto = false;
    if (material.mime !== 'application/pdf' && p.asMenu !== true) {
      const owner = await getOne(db, 'SELECT r.plan,r.category,r.subject,r.source_text,c.plan AS client_plan FROM requests r LEFT JOIN clients c ON c.id=r.client_id WHERE r.id=?', request.id);
      // Anche una pratica appena arrivata, non ancora classificata, se il testo chiede chiaramente il
      // Premium (un solo piano, senza esitazioni): le foto restano comunque proposte da confermare.
      const premium = owner && (owner.plan === 'premium' || owner.category === 'nuovo_premium' || owner.client_plan === 'premium'
        || (!['standard', 'annuale'].includes(owner.plan) && classifyRequest(owner.subject, owner.source_text).plan === 'premium'));
      premiumPhoto = Boolean(premium);
      if (premium) {
        const seen = await classifyPhoto(env.AI, bytes, material.mime);
        if (seen.ok && !isMenuPhotoKind(seen.kind)) {
          const stamp = now();
          const NAMES = { logo: 'logo del locale', bottiglia: 'bottiglia', piatto: 'piatto', locale: 'foto del locale' };
          const note = `Foto per il menu: ${NAMES[seen.kind]}${seen.description ? ` («${seen.description}»)` : ''}${seen.kind === 'bottiglia' && Object.keys(seen.label).length ? ` — etichetta: ${Object.values(seen.label).join(', ')}` : ''}`.slice(0, 400);
          let stored = true;
          try {
            await auditedBatch(db, [
              db.prepare(`INSERT INTO media_items (id,request_id,material_id,kind,description,label_json,status,created_at,updated_at) VALUES (?,?,?,?,?,?,'proposta',?,?)
                ON CONFLICT(material_id) DO UPDATE SET kind=excluded.kind, description=excluded.description, label_json=excluded.label_json, status='proposta', target=NULL, target_name=NULL, updated_at=excluded.updated_at`)
                .bind(uid(), request.id, materialId, seen.kind, seen.description, JSON.stringify(seen.label), stamp, stamp),
              db.prepare("UPDATE materials SET processing_status='foto_per_il_menu',text_preview=? WHERE id=?").bind(note, materialId)
            ], 'material.media.jarvis', `Jarvis ha riconosciuto «${material.filename}»: ${note}. Da confermare in Revisione.`.slice(0, 600), request.id);
          } catch { stored = false; } // tabella non ancora creata: si legge come prima
          if (stored) { result = { ok: true, media: true, kind: seen.kind, description: seen.description, label: seen.label, warnings: [note] }; return { state: await state(db, env), result }; }
        }
      }
    }
    // Gemini (chiave salvata cifrata da Riccardo nella Control Room): lettura più affidabile dei menu fitti.
    const gemini = await geminiConfig(db, env);
    // Lettura in coda (giro dell'orologio): se Google è lento o sovraccarico, Jarvis riprova dopo 2, 5 e 10 minuti
    // prima di ripiegare sui modelli di riserva. Il tasto «Rileggi» di Riccardo non aspetta mai.
    const RETRY_MINUTES = [2, 5, 10];
    let retries = {}; try { retries = JSON.parse(await missions.setting(db, 'read_retries') || '{}') || {}; } catch {}
    const tries = Number(retries[materialId]?.n) || 0;
    const read = material.mime === 'application/pdf' ? await readMenuPdf(env.AI, bytes, material.filename)
      : await readMenuPhoto(env.AI, bytes, material.mime, { gemini, deferOnTransient: p.allowDefer === true && tries < RETRY_MINUTES.length });
    const stamp = now();
    // Contatori di Gemini del giorno (per «stato»): richieste, problemi, ultimo errore.
    if (gemini && read.geminiStats) {
      try {
        const day = new Date().toISOString().slice(0, 10);
        let g = { day, requests: 0, failed: 0, deferred: 0, last: '' }; try { const c = JSON.parse(await missions.setting(db, 'gemini_day') || 'null'); if (c?.day === day) g = c; } catch {}
        g.requests += read.geminiStats.requests || 0; g.failed += read.geminiStats.failed || 0; if (read.retryLater) g.deferred += 1;
        if (read.geminiStats.errors?.length) g.last = String(read.geminiStats.errors[0]).slice(0, 120);
        if (/429|RESOURCE_EXHAUSTED/i.test(g.last)) g.quota = true;
        await missions.putSetting(db, 'gemini_day', JSON.stringify(g));
      } catch { /* solo statistiche */ }
    }
    if (read.retryLater) {
      const minutes = RETRY_MINUTES[tries];
      // Si rilegge subito prima di scrivere: altre foto lette nello stesso giro aggiornano lo stesso elenco.
      try { retries = JSON.parse(await missions.setting(db, 'read_retries') || '{}') || {}; } catch { retries = {}; }
      retries[materialId] = { n: tries + 1, next: new Date(Date.now() + minutes * 60_000).toISOString() };
      await missions.putSetting(db, 'read_retries', JSON.stringify(retries));
      await auditedBatch(db, [], 'material.read.deferred', `Google non risponde: rileggo «${material.filename}» tra ${minutes} minuti (tentativo ${tries + 1} di ${RETRY_MINUTES.length}).`.slice(0, 600), request.id);
      return { state: await state(db, env), result: { ok: true, deferred: { n: tries + 1, of: RETRY_MINUTES.length, minutes } } };
    }
    if (read.ok && Array.isArray(read.models)) {
      const worked = [...new Set(read.models.filter((m) => String(m).startsWith('gemini')))].slice(0, 3);
      if (worked.length) await missions.putSetting(db, 'gemini_good', JSON.stringify(worked)).catch(() => {});
    }
    if (tries) { try { retries = JSON.parse(await missions.setting(db, 'read_retries') || '{}') || {}; } catch { retries = {}; } delete retries[materialId]; await missions.putSetting(db, 'read_retries', JSON.stringify(retries)).catch(() => {}); }
    // Contatore delle letture del giorno (per «stato» e la quota gratuita): resta anche se la pratica viene eliminata.
    if (material.mime !== 'application/pdf') {
      try {
        const day = new Date().toISOString().slice(0, 10); // giorno della quota di Cloudflare (UTC)
        let count = { day, n: 0, failed: 0 }; try { const c = JSON.parse(await missions.setting(db, 'reads_day') || 'null'); if (c?.day === day) count = c; } catch {}
        count.n += 1; if (!read.ok) count.failed += 1;
        await missions.putSetting(db, 'reads_day', JSON.stringify(count));
      } catch { /* il contatore non deve mai bloccare la lettura */ }
    }
    // Letta come pagina di menu (anche su richiesta di Riccardo): non è più una «foto per il menu».
    if (read.ok && material.mime !== 'application/pdf') { try { await db.prepare("UPDATE media_items SET status='scartata',updated_at=? WHERE material_id=? AND status<>'confermata'").bind(stamp, materialId).run(); } catch { /* tabella assente */ } }
    // Premium: le letture erano tutte inventate (non è una pagina di menu). La foto resta tra le «Foto per il
    // menu», senza un posto sicuro: decide Riccardo in Revisione, Jarvis non la mette da solo.
    if (!read.ok && read.notMenu && premiumPhoto) {
      const note = 'Foto per il menu: non sembra una pagina di menu (forse un piatto o il locale): scegli tu dove metterla';
      let stored = true;
      try {
        await auditedBatch(db, [
          db.prepare(`INSERT INTO media_items (id,request_id,material_id,kind,description,label_json,status,created_at,updated_at) VALUES (?,?,?,'altro','','{}','proposta',?,?)
            ON CONFLICT(material_id) DO UPDATE SET kind='altro', description='', label_json='{}', status='proposta', target=NULL, target_name=NULL, updated_at=excluded.updated_at`)
            .bind(uid(), request.id, materialId, stamp, stamp),
          db.prepare("UPDATE materials SET processing_status='foto_per_il_menu',text_preview=? WHERE id=?").bind(note, materialId)
        ], 'material.media.jarvis', `Jarvis non vede un menu in «${material.filename}»: ${note}.`.slice(0, 600), request.id);
      } catch { stored = false; }
      if (stored) { result = { ok: true, media: true, kind: 'altro', description: '', label: {}, warnings: [note] }; return { state: await state(db, env), result }; }
    }
    if (!read.ok) {
      await auditedBatch(db, [db.prepare("UPDATE materials SET processing_status='non_leggibile' WHERE id=?").bind(materialId)],
        'material.read.failed', `Jarvis non è riuscito a leggere «${material.filename}»: ${read.reason}.`.slice(0, 600), request.id);
      assert(db.actor === 'jarvis', `Non riesco a leggere il file: ${read.reason}.`, 422);
      result = { ok: false, reason: read.reason };
    } else {
      const analysisId = uid();
      await auditedBatch(db, [
        db.prepare(`INSERT INTO material_analyses (id,material_id,request_id,source_sha256,source_text,provenance_json,warnings_json,status,created_at)
          VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(material_id) DO UPDATE SET id=excluded.id, source_sha256=excluded.source_sha256,
          source_text=excluded.source_text, provenance_json=excluded.provenance_json, warnings_json=excluded.warnings_json,
          status=excluded.status, created_at=excluded.created_at`)
          .bind(analysisId, materialId, request.id, hash, read.text.slice(0, 50_000), JSON.stringify([{ materialId, method: read.method, reviewed: false, ...(read.models ? { models: read.models } : {}), ...(read.checks?.length ? { checks: read.checks.slice(0, 150) } : {}), ...(read.raw ? { raw: read.raw.map((t) => String(t || '').slice(0, 6000)) } : {}) }]), JSON.stringify(read.warnings), 'needs_review', stamp),
        db.prepare("UPDATE materials SET processing_status='letto_da_jarvis',text_preview=? WHERE id=?").bind(read.text.slice(0, 2500), materialId)
      ], 'material.read.jarvis', `Jarvis ha letto «${material.filename}»: ${read.warnings[0]}`.slice(0, 600), request.id);
      result = { ok: true, agreed: read.agreed ?? null, doubts: read.doubts ?? 0, method: read.method, warnings: read.warnings };
    }
  } else if (type === 'rereadRequest') {
    // Rilettura di tutti i file di una pratica con le regole attuali: li rimette in coda, li legge il giro
    // dell'orologio (uno al minuto) e la bozza mai toccata viene rifatta. Una bozza già modificata non si tocca.
    const requestId = identifier(p.requestId);
    const target = await getOne(db, 'SELECT id,status,subject FROM requests WHERE id=?', requestId);
    assert(target, 'Pratica non trovata.', 404);
    assert(!['completata', 'archiviata', 'chiusa'].includes(target.status), 'Pratica chiusa.', 409);
    const IN = "processing_status IN ('letto_da_jarvis','non_leggibile','da_trascrivere') AND archived_at IS NULL AND (mime='application/pdf' OR mime IN ('image/jpeg','image/png','image/webp'))";
    const files = await rows(db, `SELECT id FROM materials WHERE request_id=? AND ${IN}`, requestId);
    assert(files.length, 'Nessun file da rileggere in questa pratica.', 422);
    await auditedBatch(db, [db.prepare(`UPDATE materials SET processing_status='da_trascrivere' WHERE request_id=? AND ${IN}`).bind(requestId)],
      'material.reread', `Rilettura in coda: ${files.length} file di «${String(target.subject || '').slice(0, 80)}».`.slice(0, 600), requestId);
    try { const open = JSON.parse(await missions.setting(db, 'tg_checks') || 'null'); if (open?.requestId === requestId) await missions.putSetting(db, 'tg_checks', 'null'); } catch { /* nessun dubbio aperto */ }
    try { const waiting = JSON.parse(await missions.setting(db, 'read_retries') || '{}') || {}; for (const f of files) delete waiting[f.id]; await missions.putSetting(db, 'read_retries', JSON.stringify(waiting)); } catch { /* niente rinvii */ }
    const draft = await getOne(db, 'SELECT id,status,revision FROM drafts WHERE request_id=?', requestId);
    result = { queued: files.length, subject: target.subject, draft: draft ? { status: draft.status, revision: draft.revision } : null };
  } else if (type === 'mediaPlace' || type === 'mediaRemove') {
    // Foto per il menu: Riccardo conferma il posto proposto da Jarvis (o ne sceglie un altro), la
    // toglie o la scarta. Solo lui: Jarvis propone e basta. La foto ridotta è già stata caricata
    // dal telefono (POST media/<id>); qui si scrive nella bozza, con revisione e audit.
    // Jarvis le mette da solo solo nella preparazione automatica (p.auto): Riccardo le approva col SÌ all'anteprima.
    assert(db.actor !== 'jarvis' || p.auto === true, 'Solo Riccardo conferma le foto del menu.', 403);
    const media = await getOne(db, 'SELECT * FROM media_items WHERE id=?', identifier(p.mediaId));
    assert(media, 'Foto non trovata.', 404);
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE request_id=?', media.request_id);
    const revision = Number(p.revision);
    let menu = draft ? JSON.parse(draft.menu_json) : null;
    if (draft) {
      assert(Number.isInteger(revision) && revision === draft.revision, 'Bozza modificata da un’altra sessione. Ricarica.', 409);
      assert(['bozza', 'revisione', 'pronta_pr'].includes(draft.status), 'Bozza già in pubblicazione: le foto non si cambiano più.', 409);
    }
    const material = await getOne(db, 'SELECT filename FROM materials WHERE id=?', media.material_id);
    const label = parseLabel(media.label_json);
    if (media.status === 'confermata' && menu && media.public_url) menu = removeMedia(menu, { target: resolveTarget(menu, media.target, media.target_name) || media.target, url: media.public_url });
    let target = null, summary, status;
    if (type === 'mediaPlace') {
      assert(draft, 'Prima genera la bozza: la foto va messa nel menu.', 409);
      assert(media.public_url && media.public_sha, 'La foto ridotta non è ancora caricata: riprova.', 409);
      target = resolveTarget(menu, String(p.target || ''), null);
      assert(target, 'Scegli dove mettere la foto.', 422);
      if (target === 'galleria') assert((menu.premium?.galleria || []).length < 8, 'La «Storia» ha già 8 foto: togline una prima.', 422);
      // Trattoria Blanch (formato proprio): solo le foto delle bottiglie sui vini, senza scheda.
      if (isBlanchSlug(draft.slug)) assert(/^voce:\d+:\d+$/.test(target) && isBlanchBottleSection(menu.sezioni[Number(target.split(':')[1])]), 'Nel menu di Trattoria Blanch le foto vanno solo sui vini in bottiglia.', 422);
      // Una foto per voce: quella già confermata lì torna «da sistemare».
      const others = await rows(db, "SELECT * FROM media_items WHERE request_id=? AND status='confermata' AND id<>?", media.request_id, media.id);
      const displaced = target === 'galleria' ? [] : others.filter((o) => resolveTarget(menu, o.target, o.target_name) === target);
      for (const o of displaced) menu = removeMedia(menu, { target, url: o.public_url });
      const withLabel = p.withLabel === true && media.kind === 'bottiglia' && target.startsWith('voce:') && !isBlanchSlug(draft.slug);
      menu = applyMedia(menu, { target, url: media.public_url, label, withLabel, alt: media.description });
      status = 'confermata';
      summary = `Foto «${material?.filename || 'foto'}» → ${targetLabel(menu, target)}${withLabel ? ' (con i dati dell’etichetta nella scheda)' : ''}.`;
      media._displaced = displaced; media._withLabel = withLabel;
    } else {
      status = p.discard === true ? 'scartata' : 'proposta';
      summary = `Foto «${material?.filename || 'foto'}» ${status === 'scartata' ? 'scartata' : 'tolta dal menu (torna da sistemare)'}.`;
    }
    const timestamp = now();
    const writes = [];
    if (draft && JSON.stringify(menu) !== draft.menu_json) {
      const validation = validateMenu(menu);
      assert(!validation.errors.length, `Menù non valido con questa foto: ${validation.errors.slice(0, 3).join(' ')}`);
      const menuJson = JSON.stringify(menu);
      writes.push(db.prepare('UPDATE drafts SET menu_json=?,provenance_json=?,revision=revision+1,updated_at=? WHERE id=? AND revision=?')
        .bind(menuJson, JSON.stringify(keepProvenance(parseList(draft.provenance_json), menu)), timestamp, draft.id, revision),
      db.prepare('INSERT INTO draft_versions (id,draft_id,revision,menu_json,actor,created_at) SELECT ?,id,?,?,?,? FROM drafts WHERE id=? AND revision=?')
        .bind(uid(), revision + 1, menuJson, db.actor === 'jarvis' ? 'jarvis_foto' : 'owner_foto', timestamp, draft.id, revision + 1));
    }
    writes.push(db.prepare('UPDATE media_items SET status=?,target=?,target_name=?,with_label=?,updated_at=? WHERE id=?')
      .bind(status, target, target && target.startsWith('voce:') ? (targetLabel(menu, target).split(' › ').pop() || null) : null, media._withLabel ? 1 : 0, timestamp, media.id));
    for (const o of media._displaced || []) writes.push(db.prepare("UPDATE media_items SET status='proposta',target=NULL,target_name=NULL,updated_at=? WHERE id=?").bind(timestamp, o.id));
    await auditedBatch(db, writes, type === 'mediaPlace' ? 'media.place' : 'media.remove', db.actor === 'jarvis' ? `Jarvis (preparazione automatica): ${summary}` : summary, media.request_id);
    result = { id: media.id, status, target };
  } else if (type === 'addVenueNote') {
    const clientId = identifier(p.clientId);
    const client = await getOne(db, 'SELECT name FROM clients WHERE id=?', clientId);
    assert(client, 'Cliente non trovato.', 404);
    await auditedBatch(db, [noteStatement(db, clientId, p.text, 'Control Room (Riccardo)')], 'memory.note', `Jarvis ricorda una nuova nota su ${client.name}.`, null);
  } else if (type === 'forgetVenueNote') {
    const id = identifier(p.id);
    const note = await getOne(db, "SELECT m.id,c.name FROM venue_memory m JOIN clients c ON c.id=m.client_id WHERE m.id=? AND m.kind='nota' AND m.archived_at IS NULL", id);
    assert(note, 'Nota non trovata.', 404);
    await auditedBatch(db, [db.prepare('UPDATE venue_memory SET archived_at=? WHERE id=?').bind(now(), id)], 'memory.forget', `Nota dimenticata su ${note.name}.`, null);
  } else if (type === 'archiveMaterial') {
    const id = identifier(p.id);
    assert(p.confirmation === 'ARCHIVIA MATERIALE', 'Conferma archiviazione mancante.', 403);
    const material = await getOne(db, 'SELECT request_id,archived_at FROM materials WHERE id=?', id);
    assert(material, 'Materiale non trovato.', 404);
    assert(!material.archived_at, 'Materiale già archiviato.', 409);
    const request = await getOne(db, 'SELECT revision,status FROM requests WHERE id=?', material.request_id);
    const linkedDraft = await getOne(db, 'SELECT status FROM drafts WHERE request_id=?', material.request_id);
    assert(!['completata', 'archiviata', 'chiusa'].includes(request.status) &&
      (!linkedDraft || !['pr_simulata', 'pubblicazione_simulata'].includes(linkedDraft.status)), 'Fonte bloccata dopo la proposta: apri una nuova pratica.', 409);
    const stamp = now();
    const archived = await auditedBatch(db, [
      db.prepare('UPDATE materials SET archived_at=? WHERE id=? AND archived_at IS NULL AND EXISTS (SELECT 1 FROM requests WHERE requests.id=? AND requests.revision=?)')
        .bind(stamp, id, material.request_id, request.revision),
      db.prepare("UPDATE requests SET status='in_revisione',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM materials WHERE id=? AND archived_at=?)")
        .bind(stamp, material.request_id, request.revision, id, stamp),
      db.prepare("UPDATE drafts SET checks_json=?,status='revisione',revision=revision+1,updated_at=? WHERE request_id=? AND status IN ('bozza','revisione','pronta_pr') AND EXISTS (SELECT 1 FROM materials WHERE id=? AND archived_at=?)")
        .bind(JSON.stringify(checksDefault()), stamp, material.request_id, id, stamp)
    ], 'material.archive', 'Materiale archiviato: file privato conservato, non cancellato.', material.request_id,
      { sql: 'SELECT 1 FROM materials WHERE id=? AND archived_at=?', args: [id, stamp] });
    assert(archived[0].meta.changes === 1 && archived[1].meta.changes === 1, 'Archiviazione concorrente. Ricarica.', 409);
    result = { id, archived: true };
  } else if (type === 'purgePublishedEmail') {
    result = await purgePublishedEmail({ db, input: p,
      fetch: typeof env.PUBLIC_MENU_FETCH === 'function' ? env.PUBLIC_MENU_FETCH : globalThis.fetch,
      now, uid });
  } else if (type === 'markNotificationRead') {
    const id = identifier(p.id);
    assert(typeof p.read === 'boolean', 'Stato letto non valido.');
    const notice = await getOne(db, 'SELECT id,request_id FROM notifications WHERE id=?', id);
    assert(notice, 'Notifica non trovata.', 404);
    await auditedBatch(db, [db.prepare('UPDATE notifications SET read_at=? WHERE id=?').bind(p.read ? now() : null, id)],
      'notification.read', p.read ? 'Notifica letta.' : 'Notifica da leggere.', notice.request_id,
      { sql: 'SELECT 1 FROM notifications WHERE id=?', args: [id] });
    result = { id };
  } else if (type === 'sendOwnerEmail') {
    assert(p.confirmation === 'CONFERMO EMAIL AL PROPRIETARIO', 'Conferma esplicita per l’email al proprietario mancante.', 403);
    const requestId = identifier(p.requestId);
    const request = await getOne(db, 'SELECT id FROM requests WHERE id=?', requestId);
    assert(request, 'Pratica non trovata.', 404);
    const subject = clean(p.subject, 180, 'Oggetto avviso');
    const text = clean(p.text, 4_000, 'Testo avviso');
    assert(['normale', 'importante', 'urgente'].includes(p.priority || 'normale'), 'Priorità non valida.');
    const sent = await sendOwnerNotification({ db, env, requestId, subject, text,
      priority: p.priority || 'normale', fetchImpl: typeof env.RESEND_FETCH === 'function' ? env.RESEND_FETCH : globalThis.fetch });
    result = { ...sent, recipient: OWNER_NOTIFICATION_RECIPIENT };
  } else if (type === 'addNotification' || type === 'sendMessage') {
    const requestId = p.requestId ? identifier(p.requestId) : null;
    if (type === 'sendMessage') assert(requestId, 'Pratica obbligatoria per i messaggi.');
    if (requestId) assert(await getOne(db, 'SELECT id FROM requests WHERE id=?', requestId), 'Pratica non trovata.', 404);
    const channel = clean(p.channel, 30, 'Canale');
    assert(['in_app', 'email', 'whatsapp', 'telefono'].includes(channel), 'Canale non supportato.');
    const body = clean(p.body, 5_000, 'Messaggio');
    const id = uid(), timestamp = now();
    let entry;
    if (type === 'addNotification') {
      const subject = clean(p.subject, 160, 'Oggetto');
      const priority = p.priority || 'normale';
      assert(['normale', 'importante', 'urgente'].includes(priority), 'Priorità non valida.');
      entry = db.prepare('INSERT INTO notifications (id,request_id,channel,subject,body,priority,due_at,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
        .bind(id, requestId, channel, subject, body, priority, optionalDate(p.dueAt), 'mock', timestamp);
    } else entry = db.prepare('INSERT INTO messages (id,request_id,channel,body,status,created_at) VALUES (?,?,?,?,?,?)')
      .bind(id, requestId, channel, body, 'bozza_mock', timestamp);
    await auditedBatch(db, [entry], type === 'addNotification' ? 'notification.mock' : 'message.mock',
      `${channel}: ${type === 'addNotification' ? 'notifica simulata' : 'bozza messaggio non inviata'}.`, requestId,
      { sql: `SELECT 1 FROM ${type === 'addNotification' ? 'notifications' : 'messages'} WHERE id=?`, args: [id] });
    result = { id, simulated: true };
  } else if (type === 'logVoice') {
    const requestId = p.requestId ? identifier(p.requestId) : null;
    if (requestId) assert(await getOne(db, 'SELECT id FROM requests WHERE id=?', requestId), 'Pratica non trovata.', 404);
    const transcript = clean(p.transcript, 2_000, 'Trascrizione');
    const messageId = uid();
    const writes = requestId ? [db.prepare('INSERT INTO messages (id,request_id,channel,body,status,created_at) VALUES (?,?,?,?,?,?)')
      .bind(messageId, requestId, 'voce', transcript, 'bozza_mock', now())] : [];
    await auditedBatch(db, writes, 'voice.mock', 'Trascrizione registrata come bozza: nessuna azione privilegiata.', requestId,
      requestId ? { sql: 'SELECT 1 FROM messages WHERE id=?', args: [messageId] } : null);
    result = { simulated: true };
  } else {
    throw Object.assign(new Error('Operazione non supportata: nessuna azione esterna disponibile.'), { status: 404 });
  }
  return { state: await state(db, env), result };
}

const allowedTypes = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/plain', 'audio/mpeg', 'audio/mp4', 'audio/webm']);
function validSignature(bytes, mime) {
  const head = bytes.subarray(0, 16);
  const starts = (...values) => values.every((value, i) => head[i] === value);
  if (mime === 'application/pdf') return starts(37, 80, 68, 70, 45);
  if (mime === 'image/jpeg') return starts(255, 216, 255);
  if (mime === 'image/png') return starts(137, 80, 78, 71, 13, 10, 26, 10);
  if (mime === 'image/webp') return new TextDecoder().decode(head.subarray(0, 4)) === 'RIFF' && new TextDecoder().decode(head.subarray(8, 12)) === 'WEBP';
  if (mime === 'audio/webm') return starts(26, 69, 223, 163);
  if (mime === 'audio/mpeg') return new TextDecoder().decode(head.subarray(0, 3)) === 'ID3' || (head[0] === 255 && (head[1] & 0xe0) === 0xe0);
  if (mime === 'audio/mp4') return new TextDecoder().decode(head.subarray(4, 8)) === 'ftyp';
  if (mime === 'text/plain') {
    try { new TextDecoder('utf-8', { fatal: true }).decode(bytes); return !bytes.includes(0); } catch { return false; }
  }
  return false;
}

async function uploadMaterial(context) {
  assert(context.env.BUCKET?.put, 'Archivio privato non configurato.', 503);
  const request = context.request;
  assert(Number(request.headers.get('content-length') || 0) <= 12_000_000, 'File troppo grande.');
  const form = await request.formData();
  const requestId = identifier(form.get('requestId'));
  const linkedRequest = await getOne(context.env.DB, 'SELECT id,status,revision FROM requests WHERE id=?', requestId);
  assert(linkedRequest, 'Pratica non trovata.', 404);
  assert(!['completata', 'archiviata', 'chiusa'].includes(linkedRequest.status), 'Pratica chiusa: non aggiungere fonti.', 409);
  const linkedDraft = await getOne(context.env.DB, 'SELECT status FROM drafts WHERE request_id=?', requestId);
  assert(!linkedDraft || !['pr_simulata', 'pubblicazione_simulata'].includes(linkedDraft.status), 'PR già preparata: apri una nuova pratica.', 409);
  const count = await getOne(context.env.DB, 'SELECT COUNT(*) AS n FROM materials WHERE request_id=?', requestId);
  assert(count.n < 20, 'Massimo 20 materiali per pratica.');
  const file = form.get('file');
  assert(file instanceof File && file.size > 0 && file.size <= 10_000_000 && allowedTypes.has(file.type), 'Formato o dimensione del file non supportati.');
  const name = clean(file.name, 180, 'Nome file');
  const bytes = new Uint8Array(await file.arrayBuffer());
  assert(validSignature(bytes, file.type), 'La firma del file non corrisponde al formato dichiarato.');
  const id = uid(), key = `private/requests/${requestId}/${id}`;
  await context.env.BUCKET.put(key, bytes, { httpMetadata: { contentType: file.type } });
  try {
    const stamp = now();
    const saved = await auditedBatch(context.env.DB, [
      context.env.DB.prepare("INSERT INTO materials (id,request_id,r2_key,filename,mime,size,source,processing_status,text_preview,created_at) SELECT ?,id,?,?,?,?,?,?,?,? FROM requests WHERE id=? AND revision=? AND status NOT IN ('completata','archiviata','chiusa')")
        .bind(id, key, name, file.type, file.size, 'caricamento_manuale',
          file.type === 'text/plain' ? 'testo_disponibile' : 'da_trascrivere',
          file.type === 'text/plain' ? new TextDecoder().decode(bytes.subarray(0, 2500)) : null, stamp, requestId, linkedRequest.revision),
      context.env.DB.prepare("UPDATE requests SET status='materiale_ricevuto',revision=revision+1,updated_at=? WHERE id=? AND revision=? AND EXISTS (SELECT 1 FROM materials WHERE id=?)")
        .bind(stamp, requestId, linkedRequest.revision, id),
      context.env.DB.prepare("UPDATE drafts SET checks_json=?,status='revisione',revision=revision+1,updated_at=? WHERE request_id=? AND status IN ('bozza','revisione','pronta_pr') AND EXISTS (SELECT 1 FROM materials WHERE id=?)")
        .bind(JSON.stringify(checksDefault()), stamp, requestId, id)
    ], 'material.add', `Materiale privato acquisito: ${file.type}, ${file.size} byte.`, requestId,
      { sql: 'SELECT 1 FROM materials WHERE id=?', args: [id] });
    assert(saved[0].meta.changes === 1 && saved[1].meta.changes === 1, 'Pratica modificata mentre caricavi: riprova.', 409);
  } catch (error) { await context.env.BUCKET.delete(key); throw error; }
  return answer({ state: await state(context.env.DB, context.env), result: { id } });
}

async function downloadMaterial(context, id) {
  assert(context.env.BUCKET?.get, 'Archivio privato non configurato.', 503);
  const material = await getOne(context.env.DB, 'SELECT * FROM materials WHERE id=? AND archived_at IS NULL', identifier(id));
  assert(material, 'Materiale non trovato.', 404);
  const item = await context.env.BUCKET.get(material.r2_key);
  assert(item, 'Materiale non disponibile.', 404);
  return new Response(item.body, { headers: {
    'Content-Type': material.mime, 'Content-Disposition': `attachment; filename="materiale"; filename*=UTF-8''${encodeURIComponent(material.filename)}`,
    'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'
  } });
}

// Copia ridotta (fatta dal telefono di Riccardo, ~1600 px) di una foto per il menu. Resta privata
// finché Riccardo non la conferma in un posto: /jarvis-hook/media/<sha> serve solo le foto confermate.
async function uploadMediaImage(context, id) {
  const { env, request } = context, db = env.DB;
  assert(env.BUCKET?.put, 'Archivio privato non configurato.', 503);
  const media = await getOne(db, 'SELECT m.*, r.status AS request_status FROM media_items m JOIN requests r ON r.id=m.request_id WHERE m.id=?', identifier(id));
  assert(media, 'Foto non trovata.', 404);
  assert(!['completata', 'archiviata', 'chiusa'].includes(media.request_status), 'Pratica chiusa.', 409);
  // Foto già nel menu: il menu punta al suo indirizzo. Una nuova copia (schermata vecchia del telefono) lo cambierebbe
  // e nel menu resterebbe un indirizzo che non si apre più: si tiene quella che c'è.
  if (media.status === 'confermata' && media.public_url) return { id: media.id, publicUrl: media.public_url, size: 0 };
  const mime = String(request.headers.get('content-type') || '').split(';')[0].trim();
  assert(PUBLIC_EXT[mime], 'Serve una foto JPG, PNG o WebP.', 415);
  assert(Number(request.headers.get('content-length') || 0) <= 900_000, 'Foto ridotta ancora troppo grande (oltre 900 KB).', 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  assert(publicImageOk(bytes, mime), 'File non valido o troppo grande (massimo 900 KB).', 422);
  const sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const key = `public/media/${sha}.${PUBLIC_EXT[mime]}`;
  await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: mime } });
  const url = `${new URL(request.url).origin}/jarvis-hook/media/${sha}.${PUBLIC_EXT[mime]}`;
  await auditedBatch(db, [db.prepare('UPDATE media_items SET public_key=?,public_sha=?,public_url=?,updated_at=? WHERE id=?').bind(key, sha, url, now(), media.id)],
    'media.upload', `Copia ridotta pronta (${Math.round(bytes.length / 1024)} KB), ancora privata finché non la confermi.`, media.request_id);
  return { id: media.id, publicUrl: url, size: bytes.length };
}

export async function onRequest(context) {
  try {
    if (!await verifyOwner(context.request, context.env)) return failure(403, 'Area riservata. Accesso negato.');
    assert(context.env.DB?.prepare, 'Database privato non configurato.', 503);
    const request = context.request, method = request.method;
    const route = context.params.route;
    const segments = Array.isArray(route) ? route : typeof route === 'string' ? route.split('/') : [];
    if (method === 'GET' && segments.join('/') === 'state') return answer(await state(context.env.DB, context.env));
    if (method === 'GET' && segments[0] === 'material' && segments.length === 2) return await downloadMaterial(context, segments[1]);
    if (method === 'POST') {
      assert(isSameOriginWrite(request), 'Origine non autorizzata.', 403);
      if (segments.join('/') === 'material') return uploadMaterial(context);
      if (segments[0] === 'media' && segments.length === 2) return answer({ result: await uploadMediaImage(context, segments[1]) });
      if (segments.join('/') === 'jarvis/hear') {
        assert(/^audio\//.test(request.headers.get('content-type') || ''), 'Serve un audio.', 415);
        assert(Number(request.headers.get('content-length') || 0) <= 2_500_000, 'Frase troppo lunga: massimo una ventina di secondi.', 413);
        const bytes = new Uint8Array(await request.arrayBuffer());
        assert(bytes.length <= 2_500_000, 'Frase troppo lunga: massimo una ventina di secondi.', 413);
        return answer(await jarvisHear(context.env, bytes));
      }
      if (segments.join('/') === 'jarvis/live') return answer(await jarvisLive(context.env));
      if (segments.join('/') === 'jarvis/pronto') return answer(await jarvisReady(context.env));
      if (segments[0] === 'jarvis' && ['ask', 'voice'].includes(segments[1]) && segments.length === 2) {
        assert(request.headers.get('content-type')?.startsWith('application/json'), 'Serve application/json.', 415);
        assert(Number(request.headers.get('content-length') || 0) <= 20_000, 'Messaggio troppo lungo.');
        const input = await request.json();
        return segments[1] === 'ask' ? answer(await jarvisAsk(context.env, input)) : await jarvisVoice(context.env, input);
      }
      if (segments.join('/') === 'actions') {
        assert(request.headers.get('content-type')?.startsWith('application/json'), 'Serve application/json.', 415);
        assert(Number(request.headers.get('content-length') || 0) <= 300_000, 'Payload troppo grande.');
        const { type, payload } = await request.json();
        assert(typeof type === 'string', 'Tipo operazione obbligatorio.');
        return answer(await action(context.env.DB, type, payload, context.env));
      }
    }
    return failure(404, 'Risorsa privata non trovata.');
  } catch (error) {
    if (error instanceof SyntaxError) return failure(400, 'JSON non valido.');
    if (error?.status) return failure(error.status, error.message);
    // Internal details and data are deliberately not returned to clients or console logs.
    if (globalThis.process?.env?.JARVIS_DEBUG) console.error(error);
    // Per capire un «Errore interno» senza dati: solo il tipo d'errore e le righe di codice, mai il messaggio.
    try {
      const where = String(error?.stack || '').split('\n').slice(1, 7).map((l) => l.trim().replace(/^at /, '').slice(0, 160));
      await missions.putSetting(context.env.DB, 'last_internal_error', JSON.stringify({ at: new Date().toISOString(), path: new URL(context.request.url).pathname.slice(0, 80), name: String(error?.name || typeof error).slice(0, 40), where }));
    } catch { /* il registro dell'errore non deve mai fare danni */ }
    return failure(500, 'Errore interno. Nessuna azione esterna è stata eseguita.');
  }
}
