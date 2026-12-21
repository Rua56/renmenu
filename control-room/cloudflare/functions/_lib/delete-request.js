// Eliminazione di una pratica di PROVA o mai pubblicata, su richiesta di Riccardo (pulsante di conferma su Telegram).
// Mai eliminabile: una pratica già pubblicata o in pubblicazione, con anteprima mandata al locale o approvata,
// un cliente con menu online (il suo QR non si tocca). Il registro delle azioni resta, senza il legame con la pratica.
// Eccezione: i locali di PROVA il cui menu è stato tolto dal sito (15 ottobre 2026, su richiesta di Riccardo) si possono
// cancellare del tutto, anche con pratiche chiuse: il loro QR non porta più a niente.
import { readCurrentMenu } from './github-live.js';

const OPEN_BLOCKED = new Set(['completata']);
export const RETIRED_MENUS = Object.freeze(new Set(['al-chiostro-bistrot', 'buffet-alla-valletta', 'caffe-bon-bon', 'demo', 'demo-premium', 'enoteca-il-calice-storto', 'la-chincaglieria-gastronomica', 'osteria-al-tralcio', 'pub-underground', 'riccardo-the-best-one', 'osteria-prova-jarvis']));
const DONE_MISSIONS = new Set(['pubblicazione', 'verifica', 'completata']);


const plain = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const isTestClient = (client) => Boolean(client && (RETIRED_MENUS.has(client.menu_id)
  || /\b(prova|test|demo)\b/.test(plain(`${client.name || ''} ${String(client.menu_id || '').replaceAll('-', ' ')}`))
  || /\[menu depubblicato\b/i.test(String(client.internal_notes || ''))));
export const wasDepublished = (client) => /\[menu depubblicato\b/i.test(String(client?.internal_notes || ''));

/**
 * Stato online reale del menu: true presente su main, false assente,
 * null non verificabile. Senza provider live si resta fail-closed, salvo
 * slug già noti come ritirati.
 */
export async function menuOnlineState(env, client, onlineChecker = null) {
  const slug = String(client?.menu_id || '').trim();
  if (!slug) return false;
  if (RETIRED_MENUS.has(slug)) return false;
  try {
    if (typeof onlineChecker === 'function') {
      const out = await onlineChecker(slug, client);
      return typeof out === 'boolean' ? out : Boolean(out?.exists);
    }
    if (String(env?.GITHUB_PROVIDER || '').trim() !== 'live' || !env?.GITHUB_TOKEN) return null;
    const current = await readCurrentMenu(env, slug, typeof (env.GITHUB_FETCH || env.fetch) === 'function' ? { fetch: env.GITHUB_FETCH || env.fetch } : {});
    return Boolean(current.exists);
  } catch { return null; }
}

export async function deletionPlan(db, { getOne, rows }, { requestId = null, clientId = null, retired = false, env = null, onlineChecker = null }) {
  const safe = async (fn, fallback) => { try { return await fn(); } catch { return fallback; } };
  const tables = new Set((await safe(() => rows(db, "SELECT name FROM sqlite_master WHERE type='table'"), [])).map((t) => t.name));
  const has = (name) => tables.has(name);
  const plan = { ok: false, blockers: [], tables, request: null, client: null, drafts: [], materials: [], mediaKeys: [], deleteClient: false, clientNote: '', retired: false, testClient: false, menuOnline: null };
  if (requestId) {
    plan.request = await getOne(db, 'SELECT id,client_id,subject,status,kind,plan FROM requests WHERE id=?', requestId);
    if (!plan.request) { plan.blockers.push('La pratica non esiste più.'); return plan; }
    clientId = plan.request.client_id;
  }
  plan.client = clientId ? await getOne(db, 'SELECT id,name,menu_id,menu_url,internal_notes FROM clients WHERE id=?', clientId) : null;
  if (!requestId && !plan.client) { plan.blockers.push('Non trovo il cliente.'); return plan; }
  // Stato online dinamico: menu_id in scheda non basta. Se il file non è più
  // su main il locale è depubblicato; se GitHub non è verificabile, fail-closed.
  plan.testClient = isTestClient(plan.client);
  plan.menuOnline = plan.client ? await menuOnlineState(env, plan.client, onlineChecker) : false;
  plan.retired = Boolean(plan.client && plan.menuOnline === false && (plan.testClient || wasDepublished(plan.client)));
  if (retired && !plan.retired) {
    plan.blockers.push(plan.menuOnline === null && plan.testClient
      ? 'Non riesco a verificare su GitHub se il menu è ancora online: per sicurezza non elimino niente.'
      : 'Non è un locale di prova con il menu già tolto dal sito.');
    return plan;
  }
  if (requestId) {
    if (!plan.retired && OPEN_BLOCKED.has(plan.request.status)) plan.blockers.push(plan.menuOnline === null ? 'La pratica è chiusa e non riesco a verificare su GitHub se il menu è ancora online: per sicurezza non elimino niente.' : 'La pratica è chiusa: il menu risulta già pubblicato.');
    plan.drafts = await rows(db, 'SELECT id,status,revision,menu_json FROM drafts WHERE request_id=?', requestId);
    const ids = plan.drafts.map((d) => d.id);
    for (const table of plan.retired ? [] : ['pr_proposals', 'live_pr_operations']) {
      if (!has(table)) continue;
      for (const id of ids) if (await safe(() => getOne(db, `SELECT 1 AS x FROM ${table} WHERE draft_id=?`, id), null)) { plan.blockers.push('La bozza è già stata portata in pubblicazione.'); break; }
    }
    if (has('jarvis_missions') && !plan.retired) {
      const busy = await safe(() => rows(db, 'SELECT status FROM jarvis_missions WHERE request_id=?', requestId), []);
      if (busy.some((m) => DONE_MISSIONS.has(m.status))) plan.blockers.push('Jarvis l’ha già pubblicata o la sta pubblicando.');
    }
    if (has('publication_approvals') && !plan.retired) {
      const approvals = await safe(() => rows(db, 'SELECT recipient,sent_at,approved_at,activation_at FROM publication_approvals WHERE request_id=?', requestId), []);
      if (approvals.some((a) => a.approved_at || a.activation_at)) plan.blockers.push('L’anteprima è già stata approvata.');
      else if (approvals.some((a) => a.sent_at && !String(a.recipient || '').startsWith('telegram:'))) plan.blockers.push('L’anteprima è già stata mandata al locale.');
    }
    plan.materials = await rows(db, 'SELECT id,r2_key FROM materials WHERE request_id=?', requestId);
    if (has('media_items')) plan.mediaKeys = (await safe(() => rows(db, 'SELECT public_key,public_sha FROM media_items WHERE request_id=? AND public_key IS NOT NULL', requestId), [])).map((m) => m.public_key);
  }
  if (plan.client) {
    const others = await getOne(db, 'SELECT COUNT(*) AS n FROM requests WHERE client_id=?' + (requestId ? ' AND id<>?' : ''), ...(requestId ? [plan.client.id, requestId] : [plan.client.id]));
    if (plan.client.menu_id && plan.menuOnline === true) plan.clientNote = `«${plan.client.name}» ha un menu online: il cliente resta (il suo QR non si tocca). Depubblicalo prima, se è un locale di prova.`;
    else if (plan.client.menu_id && plan.menuOnline === null) plan.clientNote = `Non riesco a verificare su GitHub se il menu di «${plan.client.name}» è ancora online: per sicurezza il cliente resta.`;
    else if (Number(others?.n)) plan.clientNote = `«${plan.client.name}» ha altre pratiche: il cliente resta.`;
    else plan.deleteClient = true;
    if (!requestId && !plan.deleteClient) plan.blockers.push(plan.clientNote);
  }
  plan.ok = !plan.blockers.length;
  return plan;
}

export function deletionStatements(db, plan) {
  const id = plan.request?.id;
  const out = [];
  const add = (table, sql, ...args) => { if (plan.tables.has(table)) out.push(db.prepare(sql).bind(...args)); };
  if (id) {
    add('mail_files', 'DELETE FROM mail_files WHERE material_id IN (SELECT id FROM materials WHERE request_id=?)', id);
    add('media_items', 'DELETE FROM media_items WHERE request_id=?', id);
    add('jarvis_outbox', 'DELETE FROM jarvis_outbox WHERE request_id=?', id);
    add('jarvis_missions', 'DELETE FROM jarvis_missions WHERE request_id=?', id);
    add('publication_approvals', 'DELETE FROM publication_approvals WHERE request_id=?', id);
    if (plan.retired) for (const table of ['live_pr_operations', 'pr_proposals']) add(table, `DELETE FROM ${table} WHERE draft_id IN (SELECT id FROM drafts WHERE request_id=?)`, id);
    add('draft_versions', 'DELETE FROM draft_versions WHERE draft_id IN (SELECT id FROM drafts WHERE request_id=?)', id);
    add('drafts', 'DELETE FROM drafts WHERE request_id=?', id);
    add('material_analyses', 'DELETE FROM material_analyses WHERE request_id=?', id);
    add('materials', 'DELETE FROM materials WHERE request_id=?', id);
    for (const table of ['notifications', 'messages', 'external_events', 'outbound_deliveries', 'ai_inference_attempts']) add(table, `DELETE FROM ${table} WHERE request_id=?`, id);
    add('audit_events', 'UPDATE audit_events SET request_id=NULL WHERE request_id=?', id);
    add('requests', 'DELETE FROM requests WHERE id=?', id);
  }
  if (plan.deleteClient && plan.client) {
    add('venue_memory', 'DELETE FROM venue_memory WHERE client_id=?', plan.client.id);
    if (plan.retired) add('clients', 'DELETE FROM clients WHERE id=? AND NOT EXISTS (SELECT 1 FROM requests WHERE client_id=?)', plan.client.id, plan.client.id);
    else add('clients', "DELETE FROM clients WHERE id=? AND (menu_id IS NULL OR menu_id='') AND NOT EXISTS (SELECT 1 FROM requests WHERE client_id=?)", plan.client.id, plan.client.id);
  }
  return out;
}
