import { readSealedSetting } from './sealed.js';
import { applyCheck, checkQuestion, normalizePrice } from './checks.js';
import { notesSummary } from './notes.js';
// Jarvis autonomo: una «missione» per ogni pratica che Riccardo affida a Jarvis dopo aver
// controllato la bozza. Jarvis porta la pratica fino alla pubblicazione usando le stesse
// operazioni (con gli stessi controlli) dell'interfaccia, con «jarvis» come autore nel registro.
// Si ferma e chiede a Riccardo quando qualcosa non è chiaro; pubblica solo dopo il suo SÌ.
import { RETIRED_MENUS, deletionPlan, isTestClient, menuOnlineState, wasDepublished } from './delete-request.js';
import { missingPriceNames, reviewIssues } from './editorial.js';
import { allExtras } from './extras.js';
import { assessReply, proposeReplyChanges, referenceCode, sha256Hex, stripQuoted } from './approvals.js';
import { sendOwnerNotification } from './owner-notifications.js';
import { clientMailConfig, sendClientMail } from './client-mail.js';
import { briefingDue, buildBriefing, romeDay } from './briefing.js';
import { COMMANDS, COMMANDS_VERSION, KEYBOARD_VERSION, MENU_BUTTON, answerCallback, clearButtons, downloadTelegramFile, randomToken, sendDocument, sendMenuKeyboard, sendPhoto, sendTelegram, sendVoice, setMyCommands, telegramReady, TELEGRAM_HOOK_URL } from './telegram.js';
import { buildMenuQr, menuLink } from './qr.js';
import { GLASSES_FEED, GLASSES_KEY, addToFeed, glassesAppLink, glassesPhoneLink, glassesQr } from './glasses.js';
import { isBlanchBottleSection, isBlanchSlug, publicMenuJsonUrl, publicMenuPageUrl } from './blanch.js';
import { CHAT_MODEL, chat as freeChat, matchVenue, planFromText, speak, transcribe, understand, venueSaid } from './voice.js';
import { classifyRequest } from './autopilot.js';
import { editFingerprints, editLogKey, proposeOps, validateOps } from './draft-edit.js';
import { GEMINI_PREFERRED } from './vision.js';
import { findDishes, findLocales, guessIntent, hintsText } from './understanding.js';
import { memoryContext, memoryFor, menuStatements, noteStatement } from './memory.js';
import { buildDigest, digestText, recordEvent } from './journal.js';
import { acceptProposals, askForProposals, decideProposal, pastProposals, proposalButtons, proposalsList, proposalText, reflectionDue, saveProposals, weekOf } from './reflection.js';
import { slugify } from './menu.js';
import { DIREZIONI } from './premium.js';
import { MAX_ROUNDS as PREP_MAX_ROUNDS, enrollPrep, parsePrep, PREP_KEY } from './autoprep.js';
import { PER_ROUND as BOTTLES_PER_ROUND, winesWithoutPhoto } from './bottle-search.js';
import { claudeKey } from './claude.js';
import { parseVisit, visitKey, visitStartText } from './visit.js';
import { GUARD_KEY, GUARD_STATE_KEY, alertText as guardAlertText, dueSlugs, listText as guardListText, parseGuard, parseList as parseGuardList, parseState as parseGuardState, problemsOf, step as guardStep } from './guard.js';
import { AGENDA_KEY, AGENDA_WAIT_KEY, AGENDA_WAIT_MS, addItems, agendaText, createdText, doneText, findItem, markDone, newAgenda, parseAgenda, parseStored, remaining, reminderDue, reminderText, splitNames } from './agenda.js';
import { pickButton } from './short-reply.js';
import { normalizePhone, parseClientPhone } from './phone-number.js';
import { HABITS, HABITS_KEY, habitOf, isAuto, parseHabits, recordChoice, rulesView, setRule } from './habits.js';
import { AGENT_VERSION, callOutcome, callOwner, ensureAgent, phoneNumber, twilioNumber } from './phone.js';
import { approveSender, blockSender, contactVerdict, heldSenders, pickHeld, saysReallyPrivate, senderStatus, takeUnannouncedHeld } from './whatsapp-in.js';
import { lastReadingTest, startReadingTest } from './reading-test.js';
import { LATER_MS, MUTE_MS, REPEAT_MS, activeInitiatives, loadInitiatives } from './initiative.js';
import { draftClientReply, lastMessage, originalSubject, sendWhatsAppReply } from './client-reply.js';
import { deployLine, practiceLabel } from './deploy-info.js';


export const PARTIAL_MARK = '[Testo parziale: leggi l’email completa in Gmail prima di decidere]';
export const OWNER_REVIEW = 'telegram:riccardo';
const ACTIVE = ['affidata', 'attesa_invio', 'attesa_cliente', 'attesa_si', 'pubblicazione', 'verifica'];
// Modifiche che Jarvis applica da solo; gli allergeni restano sempre a Riccardo.
const HARMLESS = /^(?!.*\d)(?!.*\b(?:ma|però|pero|tranne|cambi\w*|modific\w*|sbagliat\w*|manca\w*|togli\w*|aggiung\w*|non)\b).*\b(?:perfett\w*|benissimo|bene|ottim\w*|grazie|approv\w*|ok|confermo|tutto|bellissim\w*)\b/i;
const AUTO_CHANGES = new Set(['prezzo', 'aggiungi', 'rimuovi', 'coperto']);
const MAX_ROUNDS = 3;
const MINUTE = 60_000;
const ACTIVATION_BY_PLAN = { standard: 'prova_30_giorni', annuale: 'annuale_pagato', premium: 'premium_acconto' };
const PLAN_LABEL = { standard: 'Standard, prova gratuita di 30 giorni', annuale: 'Annuale (249 €/anno)', premium: 'Premium (acconto 490 € + 39 €/mese)' };
const CONTROL_ROOM = 'https://renmenu-jarvis-stage.pages.dev/control-room/';
export const OUTBOX_SUBJECT = 'Jarvis · invio anteprima';
export const ONLINE_SUBJECT = 'Jarvis · invio menu online';

const romeDate = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
const describeChange = (entry) => entry.type === 'prezzo' ? `${entry.name}: ${entry.before} → ${entry.after}`
  : entry.type === 'aggiungi' ? `aggiunto ${entry.name} ${entry.price}` : entry.type === 'rimuovi' ? `tolto ${entry.name}`
    : entry.type === 'coperto' ? `coperto ${entry.value}` : `${entry.name}: ${entry.label || entry.type}`;

const EDIT_WORDS = /(?:\d|\beuro\b|€|\bcost\w*|\bprezz\w*|\baggiung\w*|\btogli\w*|\brimuov\w*|\belimin\w*|\bcancell\w*|\bcambia\w*|\bmetti\w*|\bsposta\w*|\brinomin\w*|\bdescrizion\w*|\bchiam\w*|\bdividi\w*|\bspezza\w*|\bsono\b)/i;
// Frasi che chiedono di cambiare il menu, non il QR (es. «metti il QR nel menu»): non sono richieste di QR.
const EDIT_WORDS_STRICT = /\b(?:aggiung\w*|togli\w*|rimuov\w*|prezzo|costa\w*|rinomin\w*)\b/i;
// «Aggiungi le foto delle bottiglie alla carta dei vini di Blanch», «cerca le immagini delle bottiglie di Al Bakaro».
export const BOTTLE_QUEUE = 'bottle_queue';
const BOTTLE_PHOTOS = /\b(?:foto\w*|immagin\w*)\b[^.?!\n]{0,50}\bbottigli\w*|\bbottigli\w*[^.?!\n]{0,40}\b(?:foto\w*|immagin\w*)\b/i;
const BOTTLE_ACTION = /\b(?:aggiung\w*|mett\w*|inserisc\w*|inserir\w*|cerc\w*|trov\w*|carica\w*|vorrei|voglio|puoi|potresti|fai|fammi)\b/i;
const REREAD = /\b(?:rileggi\w*|rilegg\w+|rileggere|rifai la lettura|leggi(?:le|li)? (?:di nuovo|ancora))\b/i;
// «cosa mi proponi?», «che faccio adesso?»: le proposte di Jarvis (initiative.js).
const IDEAS_WORDS = /^\W*(?:ok\s+)?(?:jarvis[\s,!.]*)?(?:cosa|che cosa|che)\s+(?:mi\s+)?(?:proponi|suggerisci|consigli|dovrei fare|faccio(?:\s+adesso|\s+ora)?|c[’']?è da fare)[\s?!.]*$/i;
// «le mie regole», «cosa fai da solo?»: le abitudini che Riccardo ha trasformato in regole (habits.js).
const RULES_WORDS = /^\W*(?:ok\s+)?(?:jarvis[\s,!.]*)?(?:(?:le\s+)?(?:mie\s+)?regole(?:\s+imparate)?|cosa\s+(?:fai|puoi\s+fare)\s+da\s+solo|cosa\s+hai\s+imparato)[\s?!.]*$/i;
const STATUS_WORDS = /^\W*(?:ok\s+)?(?:jarvis[\s,!.]*)?(?:\/)?stato[\s?!.]*$/i;

export function createMissions(deps) {
  const { action, auditedBatch, getOne, rows, now, uid } = deps;
  const jarvisDb = (db) => ({ prepare: (sql) => db.prepare(sql), batch: (s) => db.batch(s), actor: 'jarvis' });

  async function setting(db, key) {
    try { return (await getOne(db, 'SELECT value FROM jarvis_settings WHERE key=?', key))?.value ?? null; }
    catch (error) { if (/no such table/i.test(String(error?.message))) return null; throw error; }
  }
  // ——— Dubbi della lettura foto, uno alla volta su Telegram ———
  async function checkQueue(db, requestId) {
    const list = await rows(db, "SELECT a.id,a.provenance_json FROM material_analyses a JOIN materials m ON m.id=a.material_id WHERE a.request_id=? AND m.archived_at IS NULL ORDER BY m.created_at ASC", requestId).catch(() => []);
    const queue = [];
    for (const row of list) {
      let prov = []; try { prov = JSON.parse(row.provenance_json || '[]'); } catch {}
      (prov[0]?.checks || []).forEach((check, idx) => { if (check && check.resolved === undefined && check.options?.length) queue.push({ analysisId: row.id, idx }); });
    }
    return queue;
  }
  async function askCheck(db, env, chat, state) {
    const item = state.queue[state.k];
    const row = item && await getOne(db, 'SELECT provenance_json FROM material_analyses WHERE id=?', item.analysisId);
    let check = null; try { check = JSON.parse(row?.provenance_json || '[]')[0]?.checks?.[item.idx]; } catch {}
    if (!check) return finishChecks(db, env, chat, state);
    const q = checkQuestion(check, state.k, state.queue.length);
    await sendTg(db, env, chat, q.text, q.buttons, deps.fetchImpl, { stacked: true });
    return null;
  }
  /** Dopo la lettura: se ci sono dubbi con prezzi, Jarvis li chiede uno alla volta (prima della bozza). */
  async function startChecks(db, env, requestId) {
    const chat = await setting(db, 'telegram_chat_id');
    if (!chat || !telegramReady(env)) return 0;
    const queue = await checkQueue(db, requestId);
    if (!queue.length) return 0;
    const state = { requestId, queue, k: 0, applied: 0, at: now() };
    await putSetting(db, 'tg_checks', JSON.stringify(state));
    await askCheck(db, env, chat, state);
    return queue.length;
  }
  async function finishChecks(db, env, chat, state) {
    await putSetting(db, 'tg_checks', 'null');
    const request = await getOne(db, 'SELECT id,category,plan,subject FROM requests WHERE id=?', state.requestId);
    const draft = await getOne(db, 'SELECT id FROM drafts WHERE request_id=?', state.requestId);
    let text = `Dubbi chiusi: ${state.applied} voci aggiunte al menu.`;
    if (!request) text += ' La pratica non c’è più.';
    else if (draft) text += ' C’è già una bozza: per includerle, in Revisione tocca «Rifai la bozza con tutti i materiali».';
    else if (request.plan === 'premium' || request.category === 'nuovo_premium') text += ' È un Premium: avvia tu la bozza dalla Control Room (scheda creativa).';
    else if (!request.category) text += ' Manca ancora il tipo di pratica: dimmi il piano e preparo la bozza.';
    else {
      // La bozza (con traduzioni) richiede tempo: la prepara il giro dell'orologio di Jarvis, non la risposta a Telegram
      // (che verrebbe interrotta). Al massimo pochi minuti.
      await putSetting(db, 'draft_after_checks', JSON.stringify({ requestId: request.id, at: now() }));
      text += ' Preparo la bozza adesso: ti scrivo appena è pronta (pochi minuti).';
    }
    await sendTg(db, env, chat, text, null, deps.fetchImpl);
    return { text };
  }
  async function answerCheck(db, env, chat, k, choice) {
    let state = null; try { state = JSON.parse(await setting(db, 'tg_checks') || 'null'); } catch {}
    if (!state?.queue) return { text: 'Non ho dubbi aperti in questo momento.' };
    if (choice === 'end') { await finishChecks(db, env, chat, state); return { text: 'Va bene, preparo la bozza.', silent: true }; }
    if (k !== state.k) return { text: 'Questo dubbio è già stato chiuso.', silent: true };
    const item = state.queue[k];
    const row = await getOne(db, 'SELECT id,source_text,provenance_json FROM material_analyses WHERE id=?', item.analysisId);
    let prov = []; try { prov = JSON.parse(row?.provenance_json || '[]'); } catch {}
    const check = prov[0]?.checks?.[item.idx];
    if (row && check) {
      let price;
      if (choice === 's') price = undefined; // resta da verificare
      else if (choice === 'n') price = null; // non è nel menu: tolta
      else if (/^\d$/.test(choice)) price = check.options[Number(choice)];
      else price = normalizePrice(choice);
      if (price !== undefined) {
        const text = applyCheck(row.source_text, check, price);
        check.resolved = price === null ? 'tolta' : price;
        await db.prepare('UPDATE material_analyses SET source_text=?, provenance_json=? WHERE id=?').bind(text, JSON.stringify(prov), row.id).run();
        if (price !== null) state.applied += 1;
      } else { check.resolved = 'saltata'; await db.prepare('UPDATE material_analyses SET provenance_json=? WHERE id=?').bind(JSON.stringify(prov), row.id).run(); }
      await auditedBatch(jarvisDb(db), [], 'material.check', `Dubbio «${String(check.name).slice(0, 80)}»: ${price === undefined ? 'saltato' : price === null ? 'non è nel menu' : `${price} € (scelto da Riccardo)`}.`, state.requestId).catch(() => {});
    }
    state.k += 1; state.awaitPrice = false;
    await putSetting(db, 'tg_checks', JSON.stringify(state));
    if (state.k >= state.queue.length) { await finishChecks(db, env, chat, state); return { text: 'Ultimo dubbio chiuso.', silent: true }; }
    await askCheck(db, env, chat, state);
    return { text: 'Segnato.', silent: true };
  }
  // Punto della situazione con dati certi dal database (scritto o a voce: «Jarvis, stato»).
  async function statusText(db, env = {}) {
    const list = await rows(db, "SELECT m.status,m.note,d.menu_json FROM jarvis_missions m JOIN drafts d ON d.id=m.draft_id WHERE m.status NOT IN ('completata','annullata') ORDER BY m.updated_at DESC LIMIT 10");
    const pending = (await getOne(db, "SELECT COUNT(*) AS n FROM requests WHERE status NOT IN ('completata','archiviata','chiusa')"))?.n || 0;
    const lines = list.map((row) => { let name = 'pratica'; try { name = JSON.parse(row.menu_json).nome; } catch {} return `- ${name}: ${row.status.replace('_', ' ')}${row.note ? ` (${row.note})` : ''}`; });
    // Salute di Jarvis: letture foto di oggi (quota gratuita di Cloudflare), ultimo file da Gmail, letture in corso.
    const safe = async (sql, ...args) => { try { return await getOne(db, sql, ...args); } catch { return null; } };
    let count = null; try { count = JSON.parse(await setting(db, 'reads_day') || 'null'); } catch {}
    const quotaDay = new Date().toISOString().slice(0, 10); // la quota di Cloudflare si azzera a mezzanotte UTC (le 2 in Italia d'estate)
    const reads = count?.day === quotaDay ? count.n : 0, failedReads = count?.day === quotaDay ? count.failed : 0;
    const queued = (await safe("SELECT COUNT(*) AS n FROM materials WHERE processing_status='da_trascrivere' AND archived_at IS NULL"))?.n || 0;
    const lastMail = (await safe('SELECT MAX(created_at) AS at FROM mail_files'))?.at;
    let gem = null; try { const g = JSON.parse(await setting(db, 'gemini_day') || 'null'); if (g?.day === quotaDay) gem = g; } catch {}
    let retrying = 0; try { const w = JSON.parse(await setting(db, 'read_retries') || '{}') || {}; retrying = Object.values(w).filter((r) => r?.next > new Date().toISOString()).length; } catch {}
    const when = (iso) => new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
    const health = [
      `Foto lette oggi: ${reads}${failedReads ? ` (${failedReads} non riuscite)` : ''}. La quota gratuita regge circa 20 letture al giorno e si azzera alle 2 di notte.`,
      ...(gem ? [`Gemini oggi: ${gem.requests} richieste, ${gem.failed} senza risposta${gem.deferred ? `, ${gem.deferred} letture rimandate e riprovate` : ''}${gem.last ? ` (ultimo errore: ${gem.last})` : ''}.${gem.quota ? ' Google ha segnalato la quota esaurita: si ripristina da sola, intanto leggo con i modelli di riserva.' : ''}`] : []),
      queued ? `File in attesa di lettura: ${queued}${retrying ? `, di cui ${retrying} rimandati perché Google era lento` : ''}.` : 'Nessun file in attesa di lettura.',
      lastMail ? `Ultimo allegato arrivato da Gmail: ${when(lastMail)}.` : 'Da Gmail non è ancora arrivato nessun allegato.'
    ];
    const byStatus = await safe("SELECT status,COUNT(*) AS n FROM requests WHERE status NOT IN ('completata','archiviata','chiusa') GROUP BY status ORDER BY n DESC");
    const outbox = await safe("SELECT SUM(status='in_coda') AS queued,SUM(status='errore') AS errors,MAX(updated_at) AS at FROM jarvis_outbox");
    let backup = null; try { backup = JSON.parse(await setting(db, 'last_backup') || 'null'); } catch {}
    const lastTick = await setting(db, 'last_tick_at').catch(() => null);
    health.push(deployLine(env));
    health.push(byStatus?.length ? `Pratiche aperte per stato: ${byStatus.map((r) => `${String(r.status).replace(/_/g, ' ')} ${r.n}`).join(', ')}.` : 'Pratiche aperte per stato: nessuna.');
    health.push(outbox ? `Outbox email: ${outbox.queued || 0} in coda, ${outbox.errors || 0} in errore${outbox.at ? `, ultimo aggiornamento ${when(outbox.at)}` : ''}.` : 'Outbox email: dato non disponibile.');
    health.push(backup?.at || backup?.created_at ? `Ultimo backup: ${when(backup.at || backup.created_at)}.` : 'Ultimo backup: non registrato.');
    health.push(lastTick ? `Ultimo giro orologio: ${when(lastTick)}.` : 'Ultimo giro orologio: non tracciato.');
    const ideas = (await initiatives(db).catch(() => [])).slice(0, 3);
    return `${lines.length ? `Pratiche affidate a me:\n${lines.join('\n')}` : 'Nessuna pratica affidata in corso.'}\nRichieste aperte nella Control Room: ${pending}.${ideas.length ? `\n\nCosa ti propongo:\n${ideas.map((i) => `- ${i.text}`).join('\n')}` : ''}\n\n${health.join('\n')}`;
  }
  async function putSetting(db, key, value) {
    await db.prepare('INSERT INTO jarvis_settings (key,value,updated_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at')
      .bind(key, String(value), now()).run();
  }
  // Ogni messaggio con pulsanti viene ricordato: Riccardo può rispondere anche a parole («la seconda», «sì»).
  async function sendTg(db, env, chat, text, buttons, fetchImpl, options) {
    const sent = await sendTelegram(env, chat, text, buttons, fetchImpl, options);
    if (Array.isArray(buttons) && buttons.length) await putSetting(db, 'tg_buttons', JSON.stringify({ at: now(), text: String(text).slice(0, 600), buttons: buttons.slice(0, 12), messageId: sent?.result?.message_id || null })).catch(() => {});
    if (!deps.captured) await glassesFeed(db, text, buttons, options).catch(() => {});
    return sent;
  }
  // Con gli occhiali collegati, ogni messaggio di Jarvis su Telegram compare anche sulle lenti (vedi _lib/glasses.js).
  // Quelli chiesti dagli occhiali, dal telefono o dalla Control Room no: lì la risposta arriva già.
  async function glassesFeed(db, text, buttons, options) {
    if (!(await setting(db, GLASSES_KEY))) return;
    let feed = []; try { feed = JSON.parse(await setting(db, GLASSES_FEED) || '[]'); } catch { feed = []; }
    await putSetting(db, GLASSES_FEED, JSON.stringify(addToFeed(feed, { id: uid(), at: now(), text, buttons, quiet: Boolean(options?.silent) })));
  }

  // Ogni messaggio va sia nella Control Room (riquadro JARVIS) sia su Telegram, se collegato.
  // Di notte (22-7) gli avvisi normali arrivano senza suono; quelli importanti suonano sempre e, se la
  // voce è configurata, Jarvis li dice anche a voce (impostazione /voce: importanti, tutti, nessuno).
  async function tell(db, env, mission, subject, text, buttons = null, priority = 'normale') {
    const id = uid();
    await db.prepare('INSERT INTO notifications (id,request_id,channel,subject,body,priority,due_at,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(id, mission?.request_id || null, 'in_app', `Jarvis · ${subject}`, String(text).slice(0, 5000), priority, null, 'mock', now()).run();
    await ping(db, env, text, buttons, priority, mission?.request_id || null);
  }
  // Solo Telegram (per chi ha già scritto la riga della Control Room, come l'autopilota).
  async function ping(db, env, text, buttons = null, priority = 'normale', requestId = null) {
    const chat = await setting(db, 'telegram_chat_id');
    if (!chat || !telegramReady(env)) return;
    const important = priority === 'importante' || priority === 'urgente';
    const night = isNight(new Date(now()));
    await sendTg(db, env, chat, `${text}`, buttons, deps.fetchImpl, { silent: !important && night });
    const mode = await voiceAlerts(db);
    if ((mode === 'tutti' && !night) || (mode !== 'nessuno' && important)) await speakAlert(db, env, chat, text).catch(() => null);
    if (important) await phoneAlert(db, env, chat, text, requestId).catch(() => null);
  }
  const isNight = (at) => { const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' }).format(at)); return hour >= 22 || hour < 7; };
  const VOICE_ALERT_MODES = { importanti: 'solo gli avvisi importanti', tutti: 'tutti gli avvisi (di giorno)', nessuno: 'nessun avviso' };
  async function voiceAlerts(db) { const mode = await setting(db, 'voice_alerts').catch(() => null); return VOICE_ALERT_MODES[mode] ? mode : 'importanti'; }
  // L'avviso a voce: le prime frasi, senza link né elenchi, come lo direbbe Jarvis.
  async function speakAlert(db, env, chat, text) {
    const plain = String(text).replace(/https?:\/\/\S+/g, '').split('\n').filter((line) => line.trim() && !/^\s*(\d+\.|[-•])\s/.test(line)).join(' ');
    const short = (plain.match(/[^.!?]+[.!?]+/g) || [plain]).reduce((out, sentence) => (out.length + sentence.length <= 320 ? out + sentence : out), '').trim() || plain.slice(0, 320);
    const audio = await speak(await voiceSettings(db, env), `Riccardo, ${short.charAt(0).toLowerCase()}${short.slice(1)}`, deps.fetchImpl);
    if (audio) await sendVoice(env, chat, audio, '', deps.fetchImpl);
  }
  async function voiceAlertsMenu(db) {
    const mode = await voiceAlerts(db);
    return { text: `Avvisi a voce: ${VOICE_ALERT_MODES[mode]}. Di notte, dalle 22 alle 7, gli avvisi normali arrivano senza suono; quelli importanti suonano sempre.${(await setting(db, 'voice_api_key')) ? '' : ' La voce non è ancora configurata: impostala nella Control Room, sezione Jarvis.'}`,
      buttons: [['Solo importanti', 'voce:importanti'], ['Tutti', 'voce:tutti'], ['Nessuno', 'voce:nessuno']] };
  }

  async function move(db, mission, status, note, extra = {}) {
    const stamp = now();
    const fields = { status, note: note ? String(note).slice(0, 500) : null, step_started_at: stamp, attempts: 0, ...extra };
    const keys = Object.keys(fields);
    const result = await db.prepare(`UPDATE jarvis_missions SET ${keys.map((k) => `${k}=?`).join(',')},revision=revision+1,updated_at=? WHERE id=? AND revision=?`)
      .bind(...keys.map((k) => fields[k]), stamp, mission.id, mission.revision).run();
    if (result.meta.changes !== 1) throw Object.assign(new Error('Missione aggiornata da un altro passaggio.'), { status: 409, quiet: true });
    return { ...mission, ...fields, revision: mission.revision + 1, updated_at: stamp };
  }
  async function bump(db, mission, extra = {}) {
    const keys = Object.keys(extra);
    await db.prepare(`UPDATE jarvis_missions SET attempts=attempts+1${keys.map((k) => `,${k}=?`).join('')},updated_at=? WHERE id=? AND revision=?`)
      .bind(...keys.map((k) => extra[k]), now(), mission.id, mission.revision).run();
  }
  async function stop(db, env, mission, why) {
    const venue = await venueOf(db, mission);
    const stopped = await move(db, mission, 'ferma', why);
    await tell(db, env, mission, 'serve una tua decisione', `Riccardo, mi sono fermato su «${venue}»: ${why}\nApri la Control Room → Approvazioni: ${CONTROL_ROOM}`, null, 'importante');
    return stopped;
  }
  async function venueOf(db, mission) {
    const draft = await getOne(db, 'SELECT menu_json FROM drafts WHERE id=?', mission.draft_id);
    try { return JSON.parse(draft.menu_json).nome || 'pratica'; } catch { return 'pratica'; }
  }
  const load = async (db, mission) => {
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', mission.draft_id);
    const request = await getOne(db, 'SELECT r.*,c.name AS client_name,c.email AS client_email FROM requests r JOIN clients c ON c.id=r.client_id WHERE r.id=?', mission.request_id);
    const approval = await getOne(db, 'SELECT * FROM publication_approvals WHERE draft_id=?', mission.draft_id);
    return { draft, request, approval, menu: JSON.parse(draft.menu_json) };
  };

  // Riccardo attesta la revisione interna con un solo gesto; Jarvis la registra a suo nome.
  // creativeEvidence: il SÌ di Riccardo al riepilogo su Telegram vale anche come approvazione creativa Premium.
  async function attest(db, env, draftId, evidence, actorDb = db, creativeEvidence = '') {
    const draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', draftId);
    // L'approvazione creativa Premium registrata da Riccardo resta: l'affido non la cancella.
    let saved = {};
    try { saved = JSON.parse(draft.checks_json || '{}') || {}; } catch { saved = {}; }
    const creative = saved.creativeApproval === true ? { creativeApproval: true, creativeApprovalEvidence: saved.creativeApprovalEvidence }
      : creativeEvidence ? { creativeApproval: true, creativeApprovalEvidence: creativeEvidence } : {};
    await action(actorDb, 'reviewDraft', {
      id: draft.id, revision: draft.revision,
      checks: { prices: true, allergens: true, languages: true, clientApproval: false },
      fieldEvidence: { prices: evidence, allergens: evidence, languages: evidence },
      allergenOmissionConfirmed: true, ...creative
    }, env);
  }

  async function entrust(db, env, p) {
    const draftId = String(p.draftId || ''), revision = Number(p.revision);
    if (p.confirmation !== 'AFFIDO A JARVIS') throw Object.assign(new Error('Conferma «Approva e affida a Jarvis» mancante.'), { status: 403 });
    let draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', draftId);
    if (!draft || draft.revision !== revision) throw Object.assign(new Error('Bozza modificata da un’altra sessione. Ricarica.'), { status: 409 });
    const existing = await getOne(db, 'SELECT * FROM jarvis_missions WHERE request_id=?', draft.request_id);
    if (existing && ACTIVE.includes(existing.status)) throw Object.assign(new Error('Jarvis sta già seguendo questa pratica.'), { status: 409 });
    const request = await getOne(db, 'SELECT r.*,c.email AS client_email FROM requests r JOIN clients c ON c.id=r.client_id WHERE r.id=?', draft.request_id);
    if (['completata', 'archiviata', 'chiusa'].includes(request.status) || existing?.status === 'completata')
      throw Object.assign(new Error('Questo menu è già pubblicato: per modificarlo apri una pratica di aggiornamento (o dimmelo su Telegram).'), { status: 409 });
    if (request.kind === 'nuovo' && !ACTIVATION_BY_PLAN[request.plan]) throw Object.assign(new Error('Piano non confermato: scegli Standard, Annuale o Premium prima di affidare la pratica.'), { status: 422 });
    const pendingReply = await getOne(db, "SELECT 1 AS x FROM publication_approvals WHERE draft_id=? AND status='risposta_ricevuta'", draftId);
    if (pendingReply) throw Object.assign(new Error('C’è una risposta del locale ancora da decidere: valutala in Approvazioni, poi affida di nuovo.'), { status: 422 });
    const accept = Array.isArray(p.accept) ? p.accept.map(String).filter(Boolean) : [];
    if (accept.length) { await action(db, 'applySourceExtras', { draftId, revision, accept }, env); draft = await getOne(db, 'SELECT * FROM drafts WHERE id=?', draftId); }
    const day = romeDate();
    await attest(db, env, draftId, `Bozza controllata da Riccardo e affidata a Jarvis il ${day} («Approva e affida a Jarvis»).`, db, request.plan === 'premium' && typeof p.creativeEvidence === 'string' ? p.creativeEvidence.slice(0, 400) : '');
    const stamp = now(), id = existing?.id || uid();
    const write = existing
      ? db.prepare("UPDATE jarvis_missions SET draft_id=?,status='affidata',note=NULL,attempts=0,step_started_at=?,reminded_at=NULL,rounds=0,revision=revision+1,updated_at=? WHERE id=?").bind(draftId, stamp, stamp, id)
      : db.prepare("INSERT INTO jarvis_missions (id,request_id,draft_id,status,step_started_at,created_at,updated_at) VALUES (?,?,?,'affidata',?,?,?)").bind(id, draft.request_id, draftId, stamp, stamp, stamp);
    await auditedBatch(db, [write], 'jarvis.entrust', 'Pratica affidata a Jarvis da Riccardo: anteprima, risposta del locale e modifiche; pubblicazione solo dopo il suo SÌ.', draft.request_id,
      { sql: 'SELECT 1 FROM jarvis_missions WHERE id=? AND updated_at=?', args: [id, stamp] });
    const mission = await getOne(db, 'SELECT * FROM jarvis_missions WHERE id=?', id);
    const after = await step(db, env, mission);
    return { missionId: id, status: after?.status || mission.status };
  }

  // ——— passi della missione ———
  // Il locale ha già approvato proprio questo menu (es. pubblicazione interrotta e pratica riaffidata):
  // niente nuova anteprima, serve solo il SÌ di Riccardo.
  const clientApproved = async (approval, draft) => approval?.status === 'approvata_cliente' && approval.snapshot_sha === await sha256Hex(draft.menu_json);
  async function askPublishApproved(db, env, mission, menu) {
    const next = await move(db, mission, 'attesa_si', 'Il locale aveva già approvato questa versione: attendo solo il SÌ di Riccardo.');
    await tell(db, env, next, 'posso pubblicare?', `«${menu.nome || 'menu'}» è già approvato dal locale, nella versione attuale: non serve un’altra anteprima.\nPubblico il menu? Al tuo SÌ pubblico e verifico online.`,
      [['SÌ, pubblica', `pub:${mission.id}`], ['Non ancora', `no:${mission.id}`]], 'importante');
    return next;
  }
  async function stepEntrusted(db, env, mission) {
    const jarvis = jarvisDb(db);
    const { draft, request, menu, approval: before } = await load(db, mission);
    if (await clientApproved(before, draft)) return askPublishApproved(db, env, mission, menu);
    // Pratica senza email del locale (es. aperta da Riccardo su Telegram): l'anteprima la approva lui, su Telegram.
    if (!request.client_email) return stepOwnerPreview(db, env, mission, draft, menu);
    let prepared;
    try { prepared = (await action(jarvis, 'preparePreview', { draftId: draft.id, revision: draft.revision }, env)).result; }
    catch (error) { return stop(db, env, mission, `non riesco a preparare l’anteprima (${String(error?.message || 'errore').slice(0, 200)})`); }
    const approval = await getOne(db, 'SELECT * FROM publication_approvals WHERE draft_id=?', draft.id);
    const stamp = now();
    await db.prepare("UPDATE jarvis_outbox SET status='annullata',updated_at=? WHERE mission_id=? AND status='in_coda'").bind(stamp, mission.id).run();
    await db.prepare("INSERT INTO jarvis_outbox (id,mission_id,request_id,approval_id,reference_code,recipient,subject,body,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,'in_coda',?,?)")
      .bind(uid(), mission.id, mission.request_id, approval.id, prepared.referenceCode, prepared.recipient, prepared.subject, prepared.body, stamp, stamp).run();
    const next = await move(db, mission, 'attesa_invio', `Anteprima ${prepared.referenceCode} in partenza da ${senderName(env)}.`);
    await trigger(db, env, next, prepared.referenceCode);
    return next;
  }
  async function stepOwnerPreview(db, env, mission, draft, menu) {
    const chat = await setting(db, 'telegram_chat_id');
    if (!chat || !telegramReady(env)) return stop(db, env, mission, 'il locale non ha un’email e Telegram non è collegato: non ho a chi mandare l’anteprima');
    let prepared;
    try { prepared = (await action(jarvisDb(db), 'preparePreview', { draftId: draft.id, revision: draft.revision, ownerReview: true }, env)).result; }
    catch (error) { return stop(db, env, mission, `non riesco a preparare l’anteprima (${String(error?.message || 'errore').slice(0, 200)})`); }
    const stamp = now();
    await db.prepare("UPDATE publication_approvals SET status='anteprima_inviata',sent_at=?,revision=revision+1,updated_at=? WHERE draft_id=? AND status='anteprima_pronta'").bind(stamp, stamp, draft.id).run();
    const request = await getOne(db, 'SELECT kind,plan FROM requests WHERE id=?', mission.request_id);
    const activation = request.kind === 'nuovo' ? `\nAl SÌ attivo: ${PLAN_LABEL[request.plan]} da oggi (${romeDate()}).` : '';
    const next = await move(db, mission, 'attesa_si', `Anteprima ${prepared.referenceCode} mandata a Riccardo su Telegram (il locale non ha email): attendo il suo SÌ.`);
    await tell(db, env, next, 'anteprima da approvare', `Ecco l’anteprima di «${menu.nome || 'menu'}» (rif. ${prepared.referenceCode}):\n${String(env.JARVIS_ORIGIN || 'https://renmenu-jarvis-stage.pages.dev').replace(/\/+$/, '')}/jarvis-hook/anteprima/${prepared.referenceCode}\n\nIl locale non ha un’email, quindi l’approvazione è tua.${activation}\nSe va bene pubblico; se c’è da correggere tocca «Non ancora», sistemala in Revisione e affidamela di nuovo.`,
      [['SÌ, pubblica', `pub:${mission.id}`], ['Non ancora', `no:${mission.id}`]], 'importante');
    return next;
  }
  // Chi spedisce: Jarvis stesso da renmenu.com (CLIENT_MAIL_FROM impostato) oppure, come prima,
  // l'automazione Gmail di renmenu1569, che riceve un comando interno con il solo codice.
  const directMail = (env) => clientMailConfig(env).ok;
  const senderName = (env) => directMail(env) ? clientMailConfig(env).sender : 'renmenu1569';
  // Invio diretto di una riga della coda: «inviata» con l'ID di Resend, oppure l'errore annotato
  // (l'orologio riprova). Stessa chiave a ogni tentativo finché il fornitore non rifiuta: niente doppioni.
  async function deliverOutbox(db, env, code) {
    const outbox = await getOne(db, "SELECT * FROM jarvis_outbox WHERE reference_code=? AND status='in_coda'", code);
    if (!outbox) return null;
    const attempt = outbox.trigger_count + 1;
    let attachments = [];
    const qr = await setting(db, `outbox_qr_${code}`).catch(() => null);
    if (qr) { try { const v = JSON.parse(qr); const file = String(v.slug || 'menu').replace(/[^a-z0-9-]/gi, '').slice(0, 40) || 'menu'; attachments = [{ filename: `qr-${file}.png`, content: v.png }, { filename: `qr-${file}.svg`, content: b64(new TextEncoder().encode(v.svg)) }]; } catch { attachments = []; } }
    const rejected = /^RESEND_4/.test(String(outbox.error || '')) && !/^RESEND_429/.test(String(outbox.error || ''));
    const sent = await sendClientMail({ env, to: outbox.recipient, subject: outbox.subject, text: outbox.body, attachments,
      idempotencyKey: `renmenu-${code}${rejected ? `-${attempt}` : ''}`, fetchImpl: deps.fetchImpl });
    const stamp = now();
    if (sent.ok) await db.prepare("UPDATE jarvis_outbox SET status='inviata',sent_at=?,gmail_message_id=?,trigger_count=?,triggered_at=?,error=NULL,updated_at=? WHERE id=? AND status='in_coda'").bind(stamp, `resend:${sent.id}`, attempt, stamp, stamp, outbox.id).run();
    else await db.prepare('UPDATE jarvis_outbox SET trigger_count=?,triggered_at=?,error=?,updated_at=? WHERE id=?').bind(attempt, stamp, String(sent.reason || 'INVIO_FALLITO').slice(0, 120), stamp, outbox.id).run();
    return sent;
  }
  async function trigger(db, env, mission, code) {
    if (directMail(env)) { await deliverOutbox(db, env, code); return; }
    const outbox = await getOne(db, "SELECT * FROM jarvis_outbox WHERE reference_code=? AND status='in_coda'", code);
    if (!outbox) return;
    const attempt = outbox.trigger_count + 1;
    const sent = await sendOwnerNotification({ db: jarvisDb(db), env, requestId: mission.request_id,
      subject: `${OUTBOX_SUBJECT} ${code}`,
      text: `Comando interno di Jarvis per l'automazione Gmail di renmenu1569: invia l'anteprima ${code} dalla coda di Jarvis. Tentativo ${attempt}. Nessun dato del cliente in questa email.`,
      // Comando tecnico, non un avviso per Riccardo: non rispetta le ore di silenzio (21–8).
      priority: 'urgente', now: new Date(), fetchImpl: deps.fetchImpl });
    await db.prepare('UPDATE jarvis_outbox SET trigger_count=?,triggered_at=?,error=?,updated_at=? WHERE id=?')
      .bind(attempt, now(), sent?.ok ? null : String(sent?.reason || sent?.code || 'TRIGGER_FAILED').slice(0, 120), now(), outbox.id).run();
  }
  async function stepSending(db, env, mission) {
    const outbox = await getOne(db, 'SELECT * FROM jarvis_outbox WHERE mission_id=? ORDER BY created_at DESC LIMIT 1', mission.id);
    if (!outbox) return stop(db, env, mission, 'coda di invio vuota');
    if (outbox.status === 'errore') return stop(db, env, mission, `l’anteprima ${outbox.reference_code} non è partita (${outbox.error || 'errore'})`);
    if (outbox.status === 'inviata') {
      const approval = await getOne(db, 'SELECT * FROM publication_approvals WHERE id=?', outbox.approval_id);
      if (approval.status === 'anteprima_pronta') await action(jarvisDb(db), 'markPreviewSent', { id: approval.id, revision: approval.revision }, env);
      const venue = await venueOf(db, mission);
      const reminder = /^Promemoria:/.test(outbox.subject || '');
      const next = await move(db, mission, 'attesa_cliente', reminder ? 'Promemoria inviato; attendo la risposta del locale.' : `Anteprima ${outbox.reference_code} inviata; attendo la risposta del locale.`, reminder ? { reminded_at: now() } : {});
      await tell(db, env, next, reminder ? 'promemoria inviato' : 'anteprima inviata', reminder ? `Promemoria inviato a «${venue}» da ${senderName(env)}. Ti scrivo appena risponde.` : `Anteprima di «${venue}» inviata al locale da ${senderName(env)} (rif. ${outbox.reference_code}). Ti scrivo appena risponde.`);
      return next;
    }
    const waited = Date.now() - Date.parse(outbox.triggered_at || outbox.created_at);
    if (outbox.status === 'in_coda' && outbox.error) {
      // Invio o comando non partito (es. Resend non raggiungibile): si riprova al minuto successivo.
      if (outbox.trigger_count >= 5) return stop(db, env, mission, `non riesco a spedire l’email (${outbox.error})`);
      await trigger(db, env, mission, outbox.reference_code);
      return mission;
    }
    if (outbox.status === 'in_coda' && waited > 20 * MINUTE) {
      if (outbox.trigger_count >= 2) return stop(db, env, mission, `l’automazione Gmail non ha inviato l’anteprima ${outbox.reference_code} dopo 2 tentativi`);
      await trigger(db, env, mission, outbox.reference_code);
    }
    return mission;
  }
  function approvalButtons(approval) {
    return [['È approvazione', `crd:${approval.id}:approva`], ['Chiede modifiche', `crd:${approval.id}:modifiche`]];
  }
  async function decideReplyFromTelegram(db, env, approvalId, decision) {
    const approval = await getOne(db, 'SELECT * FROM publication_approvals WHERE id=?', approvalId);
    if (!approval || approval.status !== 'risposta_ricevuta') return { text: 'Questa risposta non è più da decidere.' };
    try {
      await action(jarvisDb(db), 'decideClientReply', { id: approval.id, revision: approval.revision, decision, ...(decision === 'approva' ? { confirmation: 'APPROVAZIONE CHIARA VERIFICATA' } : {}) }, env);
    } catch (error) { return { text: `Non riesco a registrarla: ${String(error?.message || 'errore').slice(0, 220)}` }; }
    const mission = await getOne(db, 'SELECT * FROM jarvis_missions WHERE request_id=? ORDER BY updated_at DESC LIMIT 1', approval.request_id).catch(() => null);
    if (decision === 'approva' && mission && ['ferma', 'attesa_cliente'].includes(mission.status)) {
      const next = await move(db, mission, 'attesa_si', `Approvazione del locale registrata da Riccardo su Telegram (rif. ${approval.reference_code}); attendo il SÌ di pubblicazione.`);
      return { text: `Approvazione registrata (rif. ${approval.reference_code}). Pubblico il menu? Al tuo SÌ apro la PR, pubblico e verifico online.`, buttons: [['SÌ, pubblica', `pub:${next.id}`], ['Non ancora', `no:${next.id}`]] };
    }
    return { text: decision === 'approva' ? `Approvazione registrata (rif. ${approval.reference_code}).` : `Segnata come richiesta di modifiche (rif. ${approval.reference_code}): bozza riaperta in revisione.` };
  }
  async function stepWaitingClient(db, env, mission) {
    const { approval, menu, draft } = await load(db, mission);
    const venue = menu.nome || 'pratica';
    if (!approval) return stop(db, env, mission, 'anteprima non trovata');
    // Nessuna risposta: il promemoria lo propone il giro mattutino (con il testo da approvare), non un avviso a ogni ora.
    if (approval.status === 'anteprima_inviata') return mission;
    if (approval.status !== 'risposta_ricevuta') return mission;
    const reply = String(approval.reply_text || '');
    if (reply.startsWith(PARTIAL_MARK)) return stop(db, env, mission, 'la risposta del locale è lunga o con allegati: leggila tu in Gmail');
    const assessment = assessReply(reply);
    const proposals = proposeReplyChanges(reply, menu);
    const changes = proposals.filter((entry) => entry.type !== 'manuale');
    // Frasi che Jarvis non sa tradurre in una modifica precisa: mai ignorarle in silenzio.
    // Restano innocue solo le conferme di cortesia ("perfetto così", "va benissimo").
    const doubts = proposals.filter((entry) => entry.type === 'manuale' && !HARMLESS.test(entry.source || ''));
    const quote = reply.trim().replace(/\s+/g, ' ').slice(0, 300);
    if (doubts.length) return clientEditsByAi(db, env, mission, approval, reply, venue, `nella risposta del locale c’è qualcosa che non so applicare da solo: «${String(doubts[0].source).slice(0, 200)}»${doubts[0].note ? ` (${doubts[0].note})` : ''}`);
    if (assessment.suggestion === 'approvazione' && !changes.length) {
      const request = await getOne(db, 'SELECT kind,plan FROM requests WHERE id=?', mission.request_id);
      const activation = request.kind === 'nuovo' ? `\nAttivo: ${PLAN_LABEL[request.plan]} da oggi (${romeDate()}).` : '';
      const next = await move(db, mission, 'attesa_si', `Il locale ha approvato (rif. ${approval.reference_code}); attendo il SÌ di Riccardo.`);
      await tell(db, env, next, 'posso pubblicare?', `«${venue}» ha approvato l’anteprima (rif. ${approval.reference_code}).\nRisposta: «${quote}»${activation}\nPubblico il menu? Al tuo SÌ apro la PR, pubblico e verifico online.`,
        [['SÌ, pubblica', `pub:${mission.id}`], ['Non ancora', `no:${mission.id}`]], 'importante');
      return next;
    }
    const unclear = !changes.length || changes.some((entry) => !AUTO_CHANGES.has(entry.type));
    if (unclear) return clientEditsByAi(db, env, mission, approval, reply, venue, `risposta del locale da valutare: «${quote}»`);
    if (mission.rounds >= MAX_ROUNDS) return stop(db, env, mission, `già ${MAX_ROUNDS} giri di modifiche: meglio che lo senta tu`);
    const jarvis = jarvisDb(db);
    try {
      await action(jarvis, 'decideClientReply', { id: approval.id, revision: approval.revision, decision: 'modifiche' }, env);
      const fresh = await getOne(db, 'SELECT * FROM drafts WHERE id=?', draft.id);
      await action(jarvis, 'applyReplyChanges', { draftId: fresh.id, revision: fresh.revision, accept: changes.map((entry) => entry.id) }, env);
      await attest(db, env, draft.id, `Modifiche scritte dal locale nella risposta rif. ${approval.reference_code}, applicate da Jarvis su mandato di Riccardo.`, jarvis);
    } catch (error) { return stop(db, env, mission, `non riesco ad applicare le modifiche (${String(error?.message || 'errore').slice(0, 200)})`); }
    const next = await move(db, mission, 'affidata', 'Modifiche applicate; preparo la nuova anteprima.', { rounds: mission.rounds + 1 });
    await tell(db, env, next, 'modifiche applicate', `«${venue}» ha chiesto modifiche e le ho applicate:\n- ${changes.map(describeChange).join('\n- ')}\nInvio la nuova anteprima al locale.`);
    return stepEntrusted(db, env, next);
  }
  // Correzioni scritte a parole che le regole fisse non leggono («mancano le lasagne a 11 €…»): il modello
  // gratuito le traduce in modifiche della bozza, con i soliti controlli (nomi e prezzi solo dal testo).
  // Jarvis NON rimanda l'anteprima: Riccardo guarda la bozza, sistema il resto (foto, schede…) e la riaffida.
  async function clientEditsByAi(db, env, mission, approval, reply, venue, why) {
    let out;
    try { out = await editDraftFromClient(db, env, mission.request_id, stripQuoted(reply), 'email'); }
    catch (error) { out = { applied: false, text: String(error?.message || 'errore') }; }
    const current = await getOne(db, 'SELECT * FROM jarvis_missions WHERE id=?', mission.id);
    // Nessuna modifica applicata: la risposta resta da decidere a Riccardo, come prima.
    if (!out.applied) {
      if (!ACTIVE.includes(current.status)) return current;
      const stopped = await move(db, current, 'ferma', `${why}. Ho provato a leggerla io, senza riuscirci: ${String(out.text).slice(0, 200)}`);
      await tell(db, env, stopped, 'serve una tua decisione', `Riccardo, mi sono fermato su «${venue}» (rif. ${approval.reference_code}): ${why}.\nRisposta del locale: «${stripQuoted(reply).replace(/\s+/g, ' ').slice(0, 300)}»\nDecidi qui: è approvazione o chiede modifiche?`, approvalButtons(approval), 'importante');
      return stopped;
    }
    // Le modifiche sono in bozza: la risposta del locale è gestita, la pratica si riaffida dopo la revisione.
    try { const fresh = await getOne(db, 'SELECT id,revision FROM publication_approvals WHERE id=?', approval.id); await action(jarvisDb(db), 'decideClientReply', { id: fresh.id, revision: fresh.revision, decision: 'modifiche' }, env); }
    catch { /* resta in Approvazioni: Riccardo la chiude lui */ }
    const quote = stripQuoted(reply).replace(/\s+/g, ' ').slice(0, 400);
    await tell(db, env, current, 'modifiche del locale in bozza', `«${venue}» ha chiesto modifiche all’anteprima (rif. ${approval.reference_code}): «${quote}»\n\n${out.text}\n\nQuello che non è una modifica precisa (foto, schede, richieste generiche) non l’ho toccato: rileggi la risposta, sistema il resto in Revisione e riaffidamela.`, out.buttons, 'importante');
    return current;
  }
  async function stepPublishing(db, env, mission) {
    const jarvis = jarvisDb(db);
    let { draft, request } = await load(db, mission);
    const operation = await getOne(db, 'SELECT * FROM live_pr_operations WHERE draft_id=?', draft.id);
    try {
      if (!operation || operation.status === 'reserved') {
        const read = (await action(jarvis, 'githubReadMenu', { slug: draft.slug }, env)).result;
        if (request.kind === 'nuovo' && read.exists) return stop(db, env, mission, `esiste già un menu «${draft.slug}» sul sito: non lo sovrascrivo`);
        await action(jarvis, 'githubOpenPr', { draftId: draft.id, revision: draft.revision, requestRevision: request.revision,
          operationKey: `${draft.id}.r${draft.revision}`, expectedBaseSha: read.baseSha, expectedFileSha: read.exists ? read.sha : null,
          confirmation: 'CONFERMO APERTURA PR LIVE' }, env);
        ({ draft, request } = await load(db, mission));
      } else if (operation.status !== 'pr_open' || Number(operation.revision) !== Number(draft.revision)) {
        // Esito incerto (risposta di GitHub persa, due aperture insieme) o bozza solo rinumerata:
        // Jarvis ritrova da solo la PR del branch esatto della riserva. Se non c'è, si ferma e lo dice.
        try {
          await action(jarvis, 'githubReconcilePr', { draftId: draft.id, confirmation: 'CONFERMO RICONCILIAZIONE PR LIVE' }, env);
        } catch (error) {
          return stop(db, env, mission, `la PR è in uno stato da controllare (${operation.status}: ${String(error?.message || 'errore').slice(0, 160)})`);
        }
        ({ draft, request } = await load(db, mission));
      }
      await action(jarvis, 'githubMergePr', { draftId: draft.id, revision: draft.revision, requestRevision: request.revision, confirmation: 'CONFERMO MERGE MENU APPROVATO' }, env);
    } catch (error) {
      if (mission.attempts >= 8) return stop(db, env, mission, `pubblicazione non riuscita (${String(error?.message || 'errore').slice(0, 200)})`);
      await bump(db, mission, { note: `Nuovo tentativo: ${String(error?.message || 'errore').slice(0, 200)}` });
      return mission;
    }
    return move(db, mission, 'verifica', 'Menu unito a main: verifico la pubblicazione online.');
  }
  // Menu online: la scheda cliente si allinea (Menu ID, link, piano e prova/rinnovo dell'attivazione),
  // così Jarvis lo riconosce subito per gli aggiornamenti a voce e nel briefing.
  async function syncClientAfterPublish(db, draft, request, publicUrl) {
    const client = await getOne(db, 'SELECT * FROM clients WHERE id=?', request.client_id);
    if (!client || (client.menu_id && client.menu_id !== draft.slug)) return;
    const day = romeDate();
    const plus = (months) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + months); return d.toISOString().slice(0, 10); };
    const plusDays = (n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
    const fresh = request.kind === 'nuovo' && ACTIVATION_BY_PLAN[request.plan];
    const plan = fresh ? request.plan : client.plan;
    const payment = !fresh ? client.payment_status : request.plan === 'standard' ? 'in_prova' : 'attivo';
    const trial = fresh && request.plan === 'standard' ? plusDays(30) : client.trial_ends_at;
    const renewal = fresh && request.plan === 'annuale' ? plus(12) : fresh && request.plan === 'premium' ? plus(1) : client.renewal_at;
    // Cliente arrivato via email senza nome del locale («Nuovo contatto email»): prende il nome del menu pubblicato.
    let published = ''; try { published = String(JSON.parse(draft.menu_json).nome || '').trim().slice(0, 140); } catch {}
    const name = /^nuovo contatto/i.test(client.name || '') && published ? published : client.name;
    await auditedBatch(jarvisDb(db), [db.prepare('UPDATE clients SET name=?,menu_id=?,menu_url=?,plan=?,payment_status=?,trial_ends_at=?,renewal_at=?,revision=revision+1,updated_at=? WHERE id=?')
      .bind(name, draft.slug, publicUrl || client.menu_url, plan, payment, trial, renewal, now(), client.id)],
    'client.publish_sync', `Scheda cliente aggiornata dopo la pubblicazione: menu ${draft.slug}${fresh ? `, piano ${PLAN_LABEL[request.plan]}` : ''}.`, request.id).catch(() => {});
    // Memoria: Jarvis ricorda com'è fatto il menu appena andato online.
    let menu = null; try { menu = JSON.parse(draft.menu_json); } catch {}
    if (menu) await db.batch(menuStatements(db, client.id, menu, `pubblicazione ${draft.slug}`)).catch(() => {});
  }
  // ——— QR del menu: dopo il SÌ e la verifica online, link e QR su Telegram ———
  // Standard: QR classico. Premium e Annuale: logo del locale al centro (se il logo si legge).
  const QR_WITH_LOGO = new Set(['premium', 'annuale']);
  async function makeMenuQr({ slug, name, plan, logoUrl, baseUrl }) {
    const wantsLogo = QR_WITH_LOGO.has(plan) && logoUrl;
    let absolute = '';
    try { absolute = wantsLogo ? new URL(logoUrl, baseUrl || menuLink(slug)).href : ''; } catch { absolute = ''; }
    return buildMenuQr({ slug, name, logoUrl: absolute, fetchImpl: deps.fetchImpl || globalThis.fetch });
  }
  async function sendMenuQr(db, env, { slug, name, plan, logoUrl, baseUrl, qr = null }) {
    qr = qr || await makeMenuQr({ slug, name, plan, logoUrl, baseUrl });
    const chat = await setting(db, 'telegram_chat_id');
    if (!chat || !telegramReady(env)) return { ok: false, why: 'Telegram non collegato', qr };
    const kind = qr.withLogo ? 'con il logo del locale' : 'classico';
    const note = QR_WITH_LOGO.has(plan) && !qr.withLogo ? `\nIl logo non l’ho potuto inserire (${qr.logoProblem || 'nessun logo nel menu'}): questo è il QR classico, dimmi se vuoi che lo rifaccia con il logo.` : '';
    await sendTg(db, env, chat, `QR del menu di «${name}» (${kind}).\nLink: ${qr.link}\nIl QR non cambia con gli aggiornamenti del menu: puoi stamparlo.${note}`, null, deps.fetchImpl);
    const slugName = String(slug).replace(/[^a-z0-9-]/gi, '').slice(0, 40) || 'menu';
    const photo = await sendPhoto(env, chat, qr.png, `QR ${name}`, deps.fetchImpl);
    await sendDocument(env, chat, qr.png, `qr-${slugName}.png`, 'image/png', 'Per stampare: file PNG a piena qualità.', deps.fetchImpl);
    await sendDocument(env, chat, qr.svg, `qr-${slugName}.svg`, 'image/svg+xml', 'Per la stampa professionale: file vettoriale SVG.', deps.fetchImpl);
    return { ok: Boolean(photo?.ok), withLogo: qr.withLogo, link: qr.link, qr };
  }
  // ——— Email al locale con link e QR (parte come l'anteprima: da Jarvis su renmenu.com, o dal ponte Gmail) ———
  const INTERNAL_MAIL = /^(?:iuran56|renmenu1569)@gmail\.com$/i;
  const b64 = (bytes) => { let t = ''; for (let i = 0; i < bytes.length; i += 0x8000) t += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(t); };
  function onlineMailText(name, qr, slug) {
    const file = String(slug).replace(/[^a-z0-9-]/gi, '').slice(0, 40) || 'menu';
    return [
      'Buongiorno,', '',
      `il menu di «${name}» è online. Questo è il link da condividere con i vostri clienti:`, qr.link, '',
      `In allegato trovate il QR code del menu${qr.withLogo ? ', con il logo del locale al centro' : ''}:`,
      `- qr-${file}.png: per stamparlo o inviarlo dal telefono`,
      `- qr-${file}.svg: per la stampa professionale (cartelli, adesivi, tovagliette)`, '',
      'Il link e il QR non cambiano mai: quando il menu viene aggiornato, il QR resta lo stesso e non serve ristampare nulla.',
      'Per modificare prezzi, piatti o lingue basta rispondere a questa email.', '',
      'A presto,', 'Il Team RenMenu'
    ].join('\n');
  }
  async function triggerOnlineMail(db, env, code, requestId, attempt) {
    if (directMail(env)) { await deliverOutbox(db, env, code); return; }
    const sent = await sendOwnerNotification({ db: jarvisDb(db), env, requestId,
      subject: `${ONLINE_SUBJECT} ${code}`,
      text: `Comando interno di Jarvis per l'automazione Gmail di renmenu1569: invia l'email del menu online ${code} dalla coda di Jarvis. Tentativo ${attempt}. Nessun dato del cliente in questa email.`,
      priority: 'urgente', now: new Date(), fetchImpl: deps.fetchImpl });
    await db.prepare('UPDATE jarvis_outbox SET trigger_count=?,triggered_at=?,error=?,updated_at=? WHERE reference_code=?')
      .bind(attempt, now(), sent?.ok ? null : String(sent?.reason || sent?.code || 'TRIGGER_FAILED').slice(0, 120), now(), code).run();
  }
  async function queueOnlineEmail(db, env, { mission, request, draft, menu, qr }) {
    const to = String(request.client_email || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return { queued: false, why: 'il locale non ha un’email' };
    if (INTERNAL_MAIL.test(to)) return { queued: false, why: `l’email registrata per il locale è un indirizzo interno/di prova (${to.toLowerCase()}), non quella di un cliente vero` };
    const approval = await getOne(db, 'SELECT id FROM publication_approvals WHERE draft_id=?', mission.draft_id);
    if (!approval) return { queued: false, why: 'approvazione non trovata' };
    const code = referenceCode(), stamp = now();
    const name = String(menu.nome || draft.slug).replace(/[\u0000-\u001f]/g, ' ').slice(0, 80);
    await putSetting(db, `outbox_qr_${code}`, JSON.stringify({ slug: draft.slug, png: b64(qr.png), svg: qr.svg }));
    await db.prepare("INSERT INTO jarvis_outbox (id,mission_id,request_id,approval_id,reference_code,recipient,subject,body,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,'in_coda',?,?)")
      .bind(uid(), mission.id, mission.request_id, approval.id, code, to, `Il tuo menu RenMenu è online · ${name}`, onlineMailText(name, qr, draft.slug), stamp, stamp).run();
    await putSetting(db, `onlinemail_${code}`, JSON.stringify({ requestId: mission.request_id, name, to, at: stamp }));
    await triggerOnlineMail(db, env, code, mission.request_id, 1);
    return { queued: true, code, to };
  }
  // Ogni minuto: l'email è partita? Riprova il comando dopo 6 minuti (al massimo 3 volte), poi avvisa Riccardo.
  async function checkOnlineMails(db, env) {
    const pending = await rows(db, "SELECT key,value FROM jarvis_settings WHERE key LIKE 'onlinemail\\_%' ESCAPE '\\' LIMIT 10").catch(() => []);
    for (const row of pending) {
      let info; try { info = JSON.parse(row.value); } catch { await db.prepare('DELETE FROM jarvis_settings WHERE key=?').bind(row.key).run(); continue; }
      const code = row.key.slice('onlinemail_'.length);
      const outbox = await getOne(db, 'SELECT status,trigger_count,triggered_at,error FROM jarvis_outbox WHERE reference_code=?', code);
      const done = async (text) => {
        await db.prepare('DELETE FROM jarvis_settings WHERE key IN (?,?)').bind(row.key, `outbox_qr_${code}`).run();
        await tell(db, env, { request_id: info.requestId }, 'email del menu online', text, null, 'importante');
      };
      if (!outbox || outbox.status === 'annullata') { await db.prepare('DELETE FROM jarvis_settings WHERE key IN (?,?)').bind(row.key, `outbox_qr_${code}`).run(); continue; }
      if (outbox.status === 'inviata') { await done(`Email con link e QR di «${info.name}» inviata al locale (${info.to}).`); continue; }
      if (outbox.status === 'errore') { await done(`L’email con link e QR di «${info.name}» non è partita (${outbox.error || 'errore'}). Il QR l’hai su Telegram: inoltralo tu al locale (${info.to}).`); continue; }
      const waited = Date.now() - Date.parse(outbox.triggered_at || info.at);
      if (waited < 6 * 60_000) continue;
      if (outbox.trigger_count >= 3) { await db.prepare("UPDATE jarvis_outbox SET status='errore',error='NON_PARTITA',updated_at=? WHERE reference_code=? AND status='in_coda'").bind(now(), code).run(); await done(`L’email con link e QR di «${info.name}» non è partita dopo tre tentativi. Il QR l’hai su Telegram: inoltralo tu al locale (${info.to}).`); continue; }
      await triggerOnlineMail(db, env, code, info.requestId, outbox.trigger_count + 1);
    }
  }
  // «mandami il QR di …»: stesso QR di sempre (il link del menu non cambia), per i locali già online.
  async function qrOnRequest(db, env, chat, text) {
    const plain = (v) => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const said = plain(text).split(' ');
    const clients = await rows(db, "SELECT id,name,plan,menu_id FROM clients WHERE menu_id IS NOT NULL AND menu_id<>'' ORDER BY name LIMIT 200").catch(() => []);
    const generic = new Set(['osteria', 'trattoria', 'ristorante', 'bar', 'enoteca', 'pizzeria', 'locale', 'menu', 'del', 'della', 'dello', 'dei', 'di', 'da', 'al', 'il', 'la', 'le']);
    const hits = clients.filter((c) => plain(c.name).split(' ').some((w) => w.length >= 3 && !generic.has(w) && said.includes(w)));
    if (hits.length !== 1) {
      const names = (hits.length ? hits : clients).slice(0, 8).map((c) => `«${c.name}»`).join(', ');
      await sendTg(db, env, chat, hits.length ? `Quale locale? ${names}.` : (clients.length ? `Di quale locale vuoi il QR? Quelli già online: ${names}.` : 'Nessun menu è ancora online: il QR lo preparo dopo la pubblicazione.'), null, deps.fetchImpl);
      return;
    }
    const client = hits[0];
    if (isBlanchSlug(client.menu_id)) {
      // Menu in formato Blanch: il QR è quello già stampato e non si rigenera mai.
      await sendTg(db, env, chat, `Il QR di «${client.name}» è quello già stampato e non cambia mai.\nLink: ${publicMenuPageUrl('https://renmenu.pages.dev', client.menu_id)}\nFile del QR: https://renmenu.pages.dev/blanch/qr/trattoria-blanch-qr.png (PNG) e https://renmenu.pages.dev/blanch/qr/trattoria-blanch-qr.svg (SVG).`, null, deps.fetchImpl);
      return;
    }
    let menu = null;
    try { const r = await (deps.fetchImpl || globalThis.fetch)(`https://renmenu.com/menus/${encodeURIComponent(client.menu_id)}.json`); if (r.ok) menu = await r.json(); } catch { menu = null; }
    if (!menu) { await sendTg(db, env, chat, `Non riesco a leggere il menu online di «${client.name}»: riprova tra poco.`, null, deps.fetchImpl); return; }
    await sendMenuQr(db, env, { slug: client.menu_id, name: client.name, plan: client.plan, logoUrl: menu.premium?.logo || '', baseUrl: menuLink(client.menu_id) });
  }
  async function stepVerifying(db, env, mission) {
    if (Date.now() - Date.parse(mission.step_started_at) < 75_000) return mission;
    const { draft, request, menu } = await load(db, mission);
    try {
      const done = (await action(jarvisDb(db), 'githubVerifyPublication', { draftId: draft.id, revision: draft.revision, requestRevision: request.revision, confirmation: 'CONFERMO VERIFICA PUBBLICAZIONE' }, env)).result;
      await syncClientAfterPublish(db, draft, request, done.publicUrl);
      const next = await move(db, mission, 'completata', `Menu online e verificato: ${done.publicUrl}`);
      await watchRegister(db, mission, draft.slug, menu.nome, done.publicUrl).catch(() => null);
      await guardAdd(db, draft.slug).catch(() => null);
      await tell(db, env, next, 'menu online', `Fatto: «${menu.nome}» è online e verificato.\n${done.publicUrl}\nPR #${done.prNumber}.`, null, 'importante');
      // Menu nuovo: link e QR su Telegram e, se il locale ha un'email, anche a lui. Per un aggiornamento il QR resta quello già distribuito.
      if (request.kind === 'nuovo') {
        const info = { slug: draft.slug, name: menu.nome || draft.slug, plan: request.plan, logoUrl: menu.premium?.logo || '', baseUrl: done.publicUrl };
        const sentQr = await sendMenuQr(db, env, info).catch(() => null);
        if (!sentQr?.ok) await tell(db, env, next, 'QR del menu', `Non sono riuscito a mandarti il QR di «${info.name}». Scrivimi «mandami il QR di ${info.name}» e lo rifaccio.`, null, 'importante').catch(() => {});
        const qr = sentQr?.qr || await makeMenuQr(info).catch(() => null);
        const mail = qr ? await queueOnlineEmail(db, env, { mission, request, draft, menu, qr }).catch((error) => ({ queued: false, why: String(error?.message || 'errore').slice(0, 120) })) : { queued: false, why: 'QR non generato' };
        await tell(db, env, next, 'email del menu online', mail.queued
          ? `Sto mandando al locale (${mail.to}) l’email con link e QR in allegato: ti avviso appena parte.`
          : `Al locale non ho mandato l’email (${mail.why}). Link e QR li hai qui sopra: inoltrali tu a «${info.name}».`, null, 'importante').catch(() => {});
      }
      return next;
    } catch (error) {
      if (mission.attempts >= 15) return stop(db, env, mission, `il menu non risulta ancora online (${String(error?.message || 'errore').slice(0, 200)})`);
      await bump(db, mission);
      return mission;
    }
  }
  async function step(db, env, mission) {
    if (mission.status === 'affidata') return stepEntrusted(db, env, mission);
    if (mission.status === 'attesa_invio') return stepSending(db, env, mission);
    if (mission.status === 'attesa_cliente') return stepWaitingClient(db, env, mission);
    if (mission.status === 'pubblicazione') return stepPublishing(db, env, mission);
    if (mission.status === 'verifica') return stepVerifying(db, env, mission);
    return mission;
  }

  async function tick(db, env) {
    await putSetting(db, 'last_tick_at', now()).catch(() => null);
    let missions;
    // Una pubblicazione appena partita dal SÌ su Telegram la porta avanti quel passaggio: l'orologio
    // la riprende solo dopo un tentativo fallito o dopo 2 minuti (mai due aperture della stessa PR insieme).
    const fresh = new Date(Date.parse(now()) - 120_000).toISOString();
    try { missions = await rows(db, "SELECT * FROM jarvis_missions WHERE status IN ('affidata','attesa_invio','attesa_cliente','pubblicazione','verifica') AND NOT (status='pubblicazione' AND attempts=0 AND updated_at>?) ORDER BY updated_at ASC LIMIT 5", fresh); }
    catch (error) { if (/no such table/i.test(String(error?.message))) return []; throw error; }
    const out = [];
    for (const mission of missions) {
      try { const after = await step(db, env, mission); out.push({ id: mission.id, from: mission.status, to: after?.status }); }
      catch (error) {
        const reason = error?.quiet ? 'concorrente' : String(error?.message || 'errore').slice(0, 160);
        if (!error?.quiet) await recordEvent(db, 'errore.missione', { requestId: mission.request_id, detail: { stato: mission.status, errore: reason } });
        out.push({ id: mission.id, from: mission.status, error: reason });
      }
    }
    return out;
  }

  // Risposta di Riccardo dai pulsanti Telegram (o dalla Control Room).
  async function decide(db, env, missionId, yes) {
    const mission = await getOne(db, 'SELECT * FROM jarvis_missions WHERE id=?', missionId);
    if (!mission || mission.status !== 'attesa_si') return { ok: false, text: 'Questa domanda non è più attiva.' };
    if (!yes) {
      await move(db, mission, 'ferma', 'Riccardo ha risposto «Non ancora»: pubblicazione sospesa.');
      return { ok: true, text: 'Va bene, non pubblico. La pratica resta ferma in Approvazioni.' };
    }
    let { approval, draft, request } = await load(db, mission);
    if (approval?.recipient === OWNER_REVIEW && approval.status === 'anteprima_inviata') {
      // L'approvazione è di Riccardo: il suo SÌ su Telegram è la risposta registrata.
      const stamp = now();
      await db.prepare("UPDATE publication_approvals SET status='risposta_ricevuta',reply_from='Riccardo (Telegram)',reply_text='Approvo: SÌ, pubblica.',reply_received_at=?,revision=revision+1,updated_at=? WHERE id=? AND status='anteprima_inviata'")
        .bind(stamp, stamp, approval.id).run();
      ({ approval, draft, request } = await load(db, mission));
    }
    // Approvazione del locale già registrata (pubblicazione ripresa): si va dritti alla pubblicazione.
    const already = await clientApproved(approval, draft);
    if (!already && (approval?.status !== 'risposta_ricevuta' || approval.snapshot_sha !== await sha256Hex(draft.menu_json)))
      return { ok: false, text: 'La bozza o la risposta sono cambiate: controlla in Approvazioni.' };
    const jarvis = jarvisDb(db);
    try {
      if (!already) await action(jarvis, 'decideClientReply', { id: approval.id, revision: approval.revision, decision: 'approva' }, env);
      const fresh0 = await getOne(db, 'SELECT activation FROM publication_approvals WHERE id=?', approval.id);
      if (request.kind === 'nuovo' && !fresh0?.activation) {
        const fresh = await getOne(db, 'SELECT * FROM publication_approvals WHERE id=?', approval.id);
        await action(jarvis, 'setActivation', { id: fresh.id, revision: fresh.revision, activation: ACTIVATION_BY_PLAN[request.plan], date: romeDate(),
          note: 'Confermata da Riccardo con il SÌ su Telegram.' }, env);
      }
    } catch (error) { await stop(db, env, mission, `non riesco a registrare l’approvazione (${String(error?.message || 'errore').slice(0, 200)})`); return { ok: false, text: 'Mi sono fermato: dettagli nel prossimo messaggio.' }; }
    const next = await move(db, mission, 'pubblicazione', 'SÌ di Riccardo ricevuto: apro la PR e pubblico.');
    await auditedBatch(jarvis, [], 'jarvis.publish_ok', 'Riccardo ha confermato la pubblicazione (SÌ su Telegram).', mission.request_id);
    let after = next;
    try { after = await stepPublishing(db, env, next); }
    catch (error) { if (!error?.quiet) throw error; } // l'orologio ha già preso il passaggio: va avanti lui
    return { ok: true, text: after.status === 'verifica' ? 'Pubblicato. Verifico online tra un minuto e ti scrivo.' : 'Ricevuto: sto pubblicando, ti aggiorno.' };
  }

  // Un pulsante premuto: con un tocco (query) o scelto da una risposta scritta o detta («la seconda», «sì»).
  // Ogni tocco che insegna qualcosa (anteprima, promemoria, risposta) passa da qui: dopo la risposta, se
  // Riccardo ha detto sì abbastanza volte di fila, Jarvis chiede una volta se d'ora in poi può farlo da solo.
  async function pressButton(db, env, chat, data, query = null) {
    await handleButton(db, env, chat, data, query);
    const habit = habitOf(data);
    if (habit) await learnChoice(db, env, chat, habit).catch(() => null);
  }
  async function habits(db) { return parseHabits(await setting(db, HABITS_KEY).catch(() => null)); }
  async function learnChoice(db, env, chat, habit) {
    const { state, ask } = recordChoice(await habits(db), habit, now());
    await putSetting(db, HABITS_KEY, JSON.stringify(state));
    if (!ask) return;
    await sendTg(db, env, chat, HABITS[habit.kind].ask(state[habit.kind].streak), [['Sì, fallo da solo', `hab:on:${habit.kind}`], ['No, chiedimelo sempre', `hab:never:${habit.kind}`]], deps.fetchImpl, { stacked: true });
  }
  async function answerHabit(db, choice, kind) {
    if (!HABITS[kind]) return 'Regola sconosciuta.';
    await putSetting(db, HABITS_KEY, JSON.stringify(setRule(await habits(db), kind, choice === 'on' ? 'on' : 'off', now())));
    await auditedBatch(jarvisDb(db), [], 'jarvis.habit', `Regola «${HABITS[kind].title}»: ${choice === 'on' ? 'accesa' : choice === 'off' ? 'tolta' : 'rifiutata'} da Riccardo.`, null).catch(() => {});
    if (choice === 'on') return `D’accordo: ${HABITS[kind].rule}. Ti avviso ogni volta. Per toglierla scrivimi «le mie regole».`;
    if (choice === 'off') return `Tolta: per «${HABITS[kind].title}» torno a chiederti prima.`;
    return 'Va bene, continuo a chiedertelo. Se cambi idea scrivimi «le mie regole».';
  }
  /** La regola è accesa? (per l'orologio: anteprime, promemoria, risposte) */
  async function habitOn(db, kind) { return isAuto(await habits(db), kind); }
  async function handleButton(db, env, chat, data, query = null) {
    const [verb, missionId, extra, arg4] = String(data || '').split(':');
    const ack = (text) => (query?.id ? answerCallback(env, query.id, text, deps.fetchImpl) : null);
    const clear = () => (query?.message?.message_id ? clearButtons(env, chat, query.message.message_id, deps.fetchImpl) : null);
    await putSetting(db, 'tg_buttons', 'null').catch(() => {});
    if (verb !== 'rep') await putSetting(db, 'reply_editing', 'null').catch(() => {}); // un altro pulsante chiude la modifica della risposta
    if (verb === 'chk') {
      await clear();
      const outcome = missionId === 'end' ? await answerCheck(db, env, chat, -1, 'end') : await answerCheck(db, env, chat, Number(missionId), String(extra || ''));
      await ack(outcome.text);
      if (!outcome.silent) await sendTg(db, env, chat, outcome.text, null, deps.fetchImpl);
      return;
    }
    if (verb === 'hab') {
      const text = await answerHabit(db, missionId, extra);
      await ack(missionId === 'on' ? 'Regola accesa' : missionId === 'off' ? 'Regola tolta' : 'Ti chiedo sempre');
      await clear();
      await sendTg(db, env, chat, text, null, deps.fetchImpl);
      return;
    }
    if (verb === 'ini') {
      const text = await answerInitiative(db, `${extra}:${arg4}`, missionId === 'mute' ? 'mute' : 'later');
      await ack(missionId === 'mute' ? 'Lascio stare' : 'Più tardi');
      await clear();
      await sendTg(db, env, chat, text, null, deps.fetchImpl);
      return;
    }
    if (verb === 'cmd') {
      // Pulsante del menu dei comandi: come se Riccardo avesse scritto il comando.
      const known = COMMANDS.find(([name]) => name === missionId);
      await ack(known ? known[2] : 'Comando sconosciuto');
      if (known) await telegramUpdate(db, env, { message: { chat: { id: chat, type: 'private' }, text: `/${known[0]}` } });
      return;
    }
    if (verb === 'rep') {
      const outcome = await answerReply(db, env, missionId, extra);
      await ack(missionId === 'send' ? (outcome.ok ? 'Mandata' : 'Non partita') : missionId === 'edit' ? 'Dimmi come' : 'Non rispondo');
      await clear();
      await sendTg(db, env, chat, outcome.text, outcome.buttons || null, deps.fetchImpl, { stacked: true });
      return;
    }
    if (verb === 'tel') {
      await phoneAlertsOn(db);
      await putSetting(db, 'phone_alerts', missionId === 'si' ? 'si' : 'no');
      await ack('Fatto');
      await clear();
      await sendTg(db, env, chat, phoneAlertsMenu(missionId === 'si').text, null, deps.fetchImpl);
      return;
    }
    if (verb === 'voce') {
      if (VOICE_ALERT_MODES[missionId]) await putSetting(db, 'voice_alerts', missionId);
      await ack('Fatto');
      await clear();
      await sendTg(db, env, chat, `Va bene: avvisi a voce per ${VOICE_ALERT_MODES[await voiceAlerts(db)]}.`, null, deps.fetchImpl);
      return;
    }
    if (verb === 'undo') {
      const outcome = await undoDraftEdit(db, env, missionId);
      await ack(outcome.text);
      await clear();
      await sendTg(db, env, chat, outcome.text, null, deps.fetchImpl);
      return;
    }
    if (verb === 'peek') {
      const found = (await openDrafts(db).catch(() => [])).find((d) => d.id === missionId);
      const shown = found ? await showDraft(db, env, found) : { text: 'Quella bozza non è più aperta.' };
      await ack('Ecco la bozza');
      await sendTg(db, env, chat, shown.text, shown.buttons || null, deps.fetchImpl);
      return;
    }
    if (verb === 'prop') {
      const outcome = await decideProposal(db, env, missionId, String(extra || ''), { fetchImpl: deps.fetchImpl });
      if (outcome.status) await auditedBatch(jarvisDb(db), [], 'jarvis.proposal', `Proposta «${String(outcome.title).slice(0, 80)}»: ${outcome.status} da Riccardo.`, null).catch(() => {});
      await ack(outcome.status ? 'Ricevuto' : 'Già risposto');
      await clear();
      await sendTg(db, env, chat, outcome.text, null, deps.fetchImpl);
      return;
    }
    if (verb === 'soll' || verb === 'sollno') {
      await ack(verb === 'sollno' ? 'Aspetto ancora' : 'Lo metto in coda');
      await clear();
      const out = verb === 'sollno' ? { text: 'Va bene, aspetto ancora: te lo riproporrò fra qualche giorno.' } : await runReminder(db, env, missionId);
      await sendTg(db, env, chat, out.text, null, deps.fetchImpl);
      return;
    }
    if (verb === 'affq' || verb === 'aff' || verb === 'affno') {
      await ack(verb === 'affno' ? 'Ok, non affido' : 'Un attimo');
      if (verb !== 'affq') await clear();
      const out = verb === 'affno' ? { text: 'Va bene, non affido niente: la pratica resta in Revisione.' }
        : verb === 'affq' ? await entrustBrief(db, env, missionId) : await runEntrust(db, env, missionId, Number(extra), String(arg4 || 'n'));
      await sendTg(db, env, chat, out.text, out.buttons || null, deps.fetchImpl, { stacked: true });
      return;
    }
    if (verb === 'crd') {
      const out = await decideReplyFromTelegram(db, env, missionId, String(extra || ''));
      await ack('Registrato');
      await clear();
      await sendTg(db, env, chat, out.text, out.buttons || null, deps.fetchImpl, { stacked: true });
      return;
    }
    if (verb === 'wak' || verb === 'wap') {
      // wak: il numero WhatsApp è un locale (pratica dai messaggi in attesa) · wap: è privato, sempre ignorato
      await ack(verb === 'wak' ? 'Fatto' : 'Va bene');
      await clear();
      await sendTg(db, env, chat, await markContact(db, env, verb, missionId), null, deps.fetchImpl);
      return;
    }
    if (verb === 'pia' || verb === 'piano') {
      const out = verb === 'piano' ? { text: 'Va bene, il piano resta com’è.' } : await runPlan(db, missionId, String(extra || ''));
      await ack(verb === 'piano' ? 'Resta com’è' : 'Fatto');
      await clear();
      await sendTg(db, env, chat, out.text, null, deps.fetchImpl);
      return;
    }
    if (verb === 'delt') {
      // delt: cancella tutti i locali di prova con il menu già tolto dal sito (clienti, pratiche, bozze, file)
      await ack('Cancello');
      await clear();
      await sendTg(db, env, chat, (await runTestClean(db, env)).text, null, deps.fetchImpl);
      return;
    }
    if (verb === 'dep' || verb === 'dep2' || verb === 'depno') {
      const outcome = verb === 'depno' ? { text: 'Va bene, non depubblico niente.' } : await runDepublish(db, env, missionId, verb === 'dep2');
      await ack(verb === 'depno' ? 'Non depubblico' : 'Depubblico');
      await clear();
      await sendTg(db, env, chat, outcome.text, outcome.buttons || null, deps.fetchImpl, { stacked: true });
      return;
    }
    if (['del', 'delc', 'dela', 'delq', 'delno'].includes(verb)) {
      // del: una pratica · delc: un cliente senza pratiche · dela: tutte le pratiche aperte di un cliente · delq: scegli fra le pratiche di un cliente
      const outcome = verb === 'delno' ? { text: 'Va bene, non elimino niente.' } : verb === 'delq' ? await deleteOffer(db, env, missionId, '')
        : verb === 'dela' ? await runDeleteAll(db, env, missionId) : await runDelete(db, env, verb === 'del' ? { requestId: missionId } : { clientId: missionId });
      await ack(verb === 'delno' ? 'Non elimino' : verb === 'delq' ? 'Ecco le pratiche' : 'Fatto');
      await clear();
      if (verb === 'delq') await putSetting(db, 'tg_pending', outcome.pending ? JSON.stringify({ text: 'elimina pratica', at: now(), ...outcome.pending }) : 'null').catch(() => {});
      await sendTg(db, env, chat, outcome.text, outcome.buttons || null, deps.fetchImpl, { stacked: true });
      return;
    }
    const outcome = ['pub', 'no'].includes(verb) ? await decide(db, env, missionId, verb === 'pub')
      : verb === 'att' ? await attachTelegramFile(db, env, missionId) : verb === 'attno' ? (await putSetting(db, 'tg_pending_file', ''), { text: 'Va bene, la foto non viene usata.' }) : { text: 'Comando sconosciuto.' };
    await ack(outcome.text);
    await clear();
    await sendTg(db, env, chat, outcome.text, null, deps.fetchImpl);
  }
  // Telegram ripete lo stesso aggiornamento finché non riceve risposta: se un messaggio blocca Jarvis
  // (lavoro troppo lungo, errore a metà) la coda si ferma e i messaggi dopo non arrivano più. Ogni
  // update_id si lavora una volta sola: alla ripetizione Jarvis lo dice a Riccardo e lascia passare la coda.
  const SEEN_KEY = 'tg_seen';
  async function retriedUpdate(db, env, chat, update) {
    const uid = Number(update?.update_id);
    if (!Number.isSafeInteger(uid) || !chat) return false;
    let seen = []; try { seen = JSON.parse(await setting(db, SEEN_KEY) || '[]'); } catch { seen = []; }
    if (!Array.isArray(seen)) seen = [];
    const hit = seen.find((e) => e?.id === uid);
    if (!hit) {
      seen.push({ id: uid, at: now() });
      await putSetting(db, SEEN_KEY, JSON.stringify(seen.slice(-60))).catch(() => {});
      return false;
    }
    if (!hit.told) {
      hit.told = true;
      await putSetting(db, SEEN_KEY, JSON.stringify(seen)).catch(() => {});
      const said = String(update.message?.text || update.message?.caption || '').trim().slice(0, 120);
      await auditedBatch(jarvisDb(db), [], 'jarvis.telegram_retry', `Messaggio ripetuto da Telegram e lasciato passare: ${said || 'senza testo'}`.slice(0, 240), null).catch(() => {});
      if (update.message) await sendTg(db, env, chat, `Il messaggio${said ? ` «${said}»` : ''} mi ha bloccato a metà e Telegram continuava a rimandarmelo, così lo lascio perdere per non fermare gli altri. Se serve ancora, riscrivimelo in un altro modo.`, null, deps.fetchImpl).catch(() => {});
    }
    return true;
  }
  async function telegramUpdate(db, env, update) {
    const chat = await setting(db, 'telegram_chat_id');
    if (await retriedUpdate(db, env, chat, update)) return;
    if (update?.callback_query) {
      const query = update.callback_query, from = String(query.message?.chat?.id || '');
      if (!chat || from !== chat) return;
      await pressButton(db, env, chat, String(query.data || ''), query);
      return;
    }
    const message = update?.message;
    if (message?.chat?.id && String(message.chat.id) === chat && (message.photo || message.document)) { await receiveTelegramFile(db, env, chat, message); return; }
    if (message?.chat?.id && String(message.chat.id) === chat && (message.voice || message.audio)) { await receiveVoice(db, env, chat, message); return; }
    if (!message?.chat?.id || typeof message.text !== 'string') return;
    const from = String(message.chat.id), text = message.text.trim();
    const start = /^\/start\s+([a-f0-9]{16,64})$/i.exec(text);
    if (start && message.chat.type === 'private') {
      const code = await setting(db, 'telegram_pair_code'), until = Date.parse(await setting(db, 'telegram_pair_until') || '');
      if (code && start[1] === code && Date.now() < until) {
        await putSetting(db, 'telegram_chat_id', from);
        await putSetting(db, 'telegram_pair_code', '');
        await auditedBatch(jarvisDb(db), [], 'jarvis.telegram_linked', 'Telegram collegato alla Control Room.', null);
        await sendTg(db, env, from, 'Ciao Riccardo, sono Jarvis. Da ora ti scrivo qui per le pratiche RenMenu e ti chiedo il SÌ prima di pubblicare. Scrivi /stato per il punto della situazione.', null, deps.fetchImpl);
      }
      return;
    }
    if (!chat || from !== chat) return;
    await syncCommands(db, env, chat);
    // Solo «/menu» o «comandi»: «menu» da solo può essere la risposta a un pulsante (titolo di una pratica).
    if (/^\/menu\b/i.test(text) || text === MENU_BUTTON || /^☰\s*menu$/i.test(text) || /^\W*(?:jarvis[\s,!.]*)?(?:i\s+)?comandi[\s?!.]*$/i.test(text)) { await commandsMenu(db, env, chat); return; }
    if (await replyEditTurn(db, env, chat, text)) return;
    // Modalità visita («visita Bar Centrale»): Riccardo è nel locale e manda subito le foto del menù.
    const visiting = parseVisit(text);
    if (visiting) { await sendTg(db, env, chat, (await startVisit(db, visiting.venue)).text, null, deps.fetchImpl); return; }
    // Agenda delle visite («questa settimana devo visitare: …», «ho visitato …», «agenda»).
    const planned = await agendaTurn(db, text);
    if (planned) { await sendTg(db, env, chat, planned, null, deps.fetchImpl); return; }
    // Sorveglianza dei menu online («sorveglianza», «non sorvegliare …»).
    const guarded = await guardTurn(db, text);
    if (guarded) { await sendTg(db, env, chat, guarded, null, deps.fetchImpl); return; }
    // «togli i locali di prova»: elenco e pulsante di conferma.
    if (DEPUBLISH.test(text)) { const offer = await depublishOffer(db, env, text); await sendTg(db, env, chat, offer.text, offer.buttons || null, deps.fetchImpl, { stacked: true }); return; }
    if (TEST_CLEAN.test(text)) { const offer = await testCleanOffer(db, env); await sendTg(db, env, chat, offer.text, offer.buttons || null, deps.fetchImpl, { stacked: true }); return; }
    // «il numero di Trattoria Blanch è 333…»: telefono sulla scheda cliente.
    // «è un privato, ignoralo» / «è un locale»: risposta a parole all'avviso di un numero WhatsApp sconosciuto.
    const contact = await contactTurn(db, env, text);
    if (contact) { await sendTg(db, env, chat, contact.text, contact.buttons || null, deps.fetchImpl, { stacked: true }); return; }
    const phoned = await clientPhoneTurn(db, text, env);
    if (phoned) { await sendTg(db, env, chat, phoned, null, deps.fetchImpl); return; }
    // «menu da stampare di Al Tralcio»: link alla versione A4 (stessa grafica, QR in fondo).
    const printable = await printTurn(db, text);
    if (printable) { await sendTg(db, env, chat, printable, null, deps.fetchImpl); return; }
    // Dubbi aperti: un prezzo scritto («7,50») risponde al dubbio in corso.
    if (normalizePrice(text)) {
      let open = null; try { open = JSON.parse(await setting(db, 'tg_checks') || 'null'); } catch {}
      if (open?.queue && open.k < open.queue.length) { const outcome = await answerCheck(db, env, chat, open.k, normalizePrice(text)); if (!outcome.silent) await sendTg(db, env, chat, outcome.text, null, deps.fetchImpl); return; }
    }
    if (/\bqr\b/i.test(text) && /\b(?:mand\w*|dammi|dai|gener\w*|invi\w*|rifai|prepar\w*|voglio|serve)\b/i.test(text) && !EDIT_WORDS_STRICT.test(text)) { await qrOnRequest(db, env, chat, text); return; }
    if (/^\/briefing\b/i.test(text)) { await briefing(db, env, { force: true }); return; }
    if (/^\/proposte\b/i.test(text)) { await sendTg(db, env, chat, await proposalsList(db), null, deps.fetchImpl); return; }
    if (/^\/rifletti\b/i.test(text)) {
      await sendTg(db, env, chat, 'Rileggo il diario della settimana e preparo le proposte: ci vuole qualche istante.', null, deps.fetchImpl);
      await reflect(db, env, { force: true });
      return;
    }
    // /provaemail: una email di prova dal mittente dei locali a Riccardo, per verificare dominio e chiave.
    if (/^\/provaemail\b/i.test(text)) {
      const config = clientMailConfig(env);
      const to = env.OWNER_EMAIL || '';
      const out = config.ok && to ? await sendClientMail({ env, to, subject: 'Prova di invio di Jarvis da renmenu.com', text: `Se leggi questa email, Jarvis può scrivere ai locali da ${config.sender}.\n\nLe risposte a questo indirizzo tornano a Jarvis.\n\nJarvis · RenMenu`, idempotencyKey: `renmenu-prova-${Date.now()}`, fetchImpl: deps.fetchImpl }) : { ok: false, reason: config.ok ? 'OWNER_EMAIL mancante' : config.reason };
      await sendTg(db, env, chat, out.ok ? `Email di prova partita da ${config.sender} a ${to}. Controlla la casella (anche lo spam).` : `L’email di prova non è partita: ${out.reason}.`, null, deps.fetchImpl);
      return;
    }
    // /occhiali: chiave nuova per la web app degli occhiali (QR da inquadrare + link); «/occhiali spegni» la toglie.
    if (/^\/occhiali\b/i.test(text) || /^(?:jarvis[,\s]+)?collega (?:gli )?occhiali\b/i.test(text.trim())) {
      if (/\b(?:spegni|scollega|no|off|togli)\b/i.test(text)) {
        await db.prepare('DELETE FROM jarvis_settings WHERE key=?').bind(GLASSES_KEY).run();
        await sendTg(db, env, chat, 'Occhiali scollegati: la chiave non vale più. Scrivi /occhiali per crearne una nuova.', null, deps.fetchImpl);
        return;
      }
      const key = randomToken(32);
      await putSetting(db, GLASSES_KEY, JSON.stringify({ key, at: now() }));
      await auditedBatch(jarvisDb(db), [], 'jarvis.glasses_key', 'Nuova chiave per gli occhiali (quella di prima non vale più).', null).catch(() => {});
      await sendTg(db, env, chat, `👓 Occhiali collegati con una chiave nuova (quella di prima non vale più).\n\n1. Inquadra il QR qui sotto con la fotocamera del telefono (app Meta AI in modalità sviluppatore): Jarvis si installa sugli occhiali.\n2. Per parlarmi dal telefono e leggere la risposta sulle lenti apri: ${glassesPhoneLink(key)}\n\nNon girare questo messaggio: chi ha il link può parlare con me. «/occhiali spegni» toglie la chiave.`, null, deps.fetchImpl);
      try { await sendPhoto(env, chat, await glassesQr(key), 'Jarvis per gli occhiali', deps.fetchImpl); }
      catch { await sendTg(db, env, chat, `Il QR non è partito. Link da aprire sugli occhiali: ${glassesAppLink(key)}`, null, deps.fetchImpl); }
      return;
    }
    // /chiamami (o «chiamami», «telefonami»): Jarvis telefona a Riccardo con la sua voce. A pagamento: solo su richiesta.
    if (/^\/chiamami\b/i.test(text) || /^(?:jarvis[,\s]+)?(?:chiamami|telefonami|fammi una (?:chiamata|telefonata))\b/i.test(text.trim())) {
      const out = await phoneCall(db, env, text);
      await sendTg(db, env, chat, out?.text ?? out, out?.buttons || null, deps.fetchImpl);
      return;
    }
    if (/^\/voce\b/i.test(text) || (/\b(avvis\w*|notific\w*)\b/i.test(text) && /\b(a\s+voce|vocal[ei])\b/i.test(text) && text.split(/\s+/).length <= 12)) { const menu = await voiceAlertsMenu(db); await sendTg(db, env, chat, menu.text, menu.buttons, deps.fetchImpl); return; }
    if (/^\/claude\b/i.test(text)) {
      const want = /(?:^|\s)(?:si|sì|on|acceso|accendi|attiva)(?:\s|$)/i.test(text) ? 'si' : /(?:^|\s)(?:no|off|spento|spegni|disattiva)(?:\s|$)/i.test(text) ? 'no' : null;
      if (want) await putSetting(db, 'claude_enabled', want);
      const on = (await setting(db, 'claude_enabled')) === 'si';
      await sendTg(db, env, chat, `${on ? 'Claude è acceso: lo uso per capirti, rispondere e per le proposte del lunedì. Costa a ogni messaggio sul tuo account Anthropic.' : 'Claude è spento: rispondo e preparo le proposte solo con i modelli gratuiti (Gemini e Cloudflare).'}${on && !claudeKey(env) ? ' Però manca la chiave ANTHROPIC_API_KEY, quindi uso comunque i gratuiti.' : ''} Scrivi «/claude sì» o «/claude no» per cambiare.`, null, deps.fetchImpl);
      return;
    }
    // /prova lettura: Jarvis rilegge i menu di prova e misura gli errori (piatti persi, prezzi sbagliati).
    if (/^\/prova\s*lettur/i.test(text) || /^\/provalettura\b/i.test(text)) {
      const answer = /\b(esito|risultat\w*|com.e andata)\b/i.test(text) ? await lastReadingTest(db) : await startReadingTest(db, env, { fetchImpl: deps.fetchImpl });
      await sendTg(db, env, chat, answer, null, deps.fetchImpl);
      return;
    }
    if (/^\/settimana\b/i.test(text)) { await sendTg(db, env, chat, digestText(await buildDigest(db)), null, deps.fetchImpl); return; }
    if (/^\/risposte\b/i.test(text)) {
      const want = /(?:^|\s)(?:si|sì|on)(?:\s|$)/i.test(text) ? 'si' : /(?:^|\s)(?:no|off)(?:\s|$)/i.test(text) ? 'no' : null;
      if (want) await putSetting(db, 'reply_enabled', want);
      const on = (await setting(db, 'reply_enabled')) !== 'no';
      await sendTg(db, env, chat, on ? 'Risposte pronte accese: quando un locale scrive su WhatsApp o per email ti preparo la risposta dai dati della pratica, e parte solo se tocchi «Manda». Scrivi «/risposte no» per spegnerle.' : 'Risposte pronte spente: ti avviso dei messaggi dei locali ma non ti preparo la risposta. «/risposte sì» per riaccenderle.', null, deps.fetchImpl);
      return;
    }
    if (/^\/idee\b/i.test(text) || IDEAS_WORDS.test(text)) {
      const on = /^\/idee\s+(?:si|sì|on)\b/i.test(text) ? 'si' : /^\/idee\s+(?:no|off)\b/i.test(text) ? 'no' : null;
      if (on) { await putSetting(db, 'ini_enabled', on); await sendTg(db, env, chat, on === 'si' ? 'Va bene: tra le 11 e le 19 ti propongo io le cose ferme o in scadenza, al massimo due al giorno.' : 'Va bene: durante il giorno non ti propongo più nulla da solo. Restano il giro delle 8 e «/idee» quando vuoi.', null, deps.fetchImpl); return; }
      await ideasText(db, chat, env);
      return;
    }
    if (/^\/regole\b/i.test(text) || RULES_WORDS.test(text)) {
      const view = rulesView(await habits(db));
      await sendTg(db, env, chat, view.text, view.buttons.length ? view.buttons : null, deps.fetchImpl, { stacked: true });
      return;
    }
    if (/^\/stato\b/i.test(text) || STATUS_WORDS.test(text)) {
      await sendTg(db, env, chat, await statusText(db, env), null, deps.fetchImpl);
      return;
    }
    if (/^\/aiuto\b|^\/help\b/i.test(text) || text.startsWith('/')) {
      await commandsMenu(db, env, chat, 'Puoi scrivermi o mandarmi un vocale: «com’è la situazione?», «al Bakaro il frico ora costa 14», «crea una nuova pratica per il locale … con piano Standard», «pubblica il menu di …», «visita Bar Centrale» (sei nel locale: mi mandi le foto del menù e ti torna subito l’anteprima da mostrare), «questa settimana devo visitare: …» e poi «ho visitato …» per l’agenda delle visite. Capisco anche le foto e i PDF dei menu. Pubblicare richiede sempre il tuo SÌ col pulsante. Tocca un comando qui sotto.');
      return;
    }
    await converse(db, env, chat, text, false);
  }

  // ——— Menu dei comandi: pulsanti in chat (/menu) e menu «/» di Telegram ———
  async function commandsMenu(db, env, chat, intro = 'Ecco i comandi: tocca quello che ti serve. Puoi sempre anche scrivermi o mandarmi un vocale.') {
    await sendTg(db, env, chat, intro, COMMANDS.filter(([name]) => name !== 'menu').map(([name, , label]) => [label, `cmd:${name}`]), deps.fetchImpl, { columns: 2 });
  }
  // Il menu «/» accanto al campo di scrittura si aggiorna una volta per versione dell'elenco.
  // Anche il pulsante fisso «☰ Menu» sotto il campo di scrittura: si mette una volta, con un breve messaggio.
  async function syncCommands(db, env, chat) {
    if (deps.captured) return; // dalla Control Room le chiamate a Telegram non partono davvero
    if ((await setting(db, 'tg_commands_v').catch(() => null)) !== COMMANDS_VERSION) {
      const out = await setMyCommands(env, deps.fetchImpl).catch(() => null);
      if (out?.ok) await putSetting(db, 'tg_commands_v', COMMANDS_VERSION).catch(() => {});
    }
    if (chat && (await setting(db, 'tg_keyboard_v').catch(() => null)) !== KEYBOARD_VERSION) {
      const out = await sendMenuKeyboard(env, chat, `Sotto il campo di scrittura trovi il pulsante «${MENU_BUTTON}»: toccalo quando vuoi e ti mostro tutti i comandi.`, deps.fetchImpl).catch(() => null);
      if (out?.ok) await putSetting(db, 'tg_keyboard_v', KEYBOARD_VERSION).catch(() => {});
    }
  }

  // ——— Telefonata vera (ElevenLabs + numero Twilio importato) ———
  async function phoneCall(db, env, text) {
    // «/chiamami avvisi sì|no»: telefonata automatica per gli avvisi importanti.
    if (/\bavvis\w*\b/i.test(text)) {
      const on = /(?:^|\s)(?:si|sì|on|accend\w*|attiv\w*)(?:\s|$)/i.test(text) ? true : /(?:^|\s)(?:no|off|spegn\w*|disattiv\w*)(?:\s|$)/i.test(text) ? false : null;
      await phoneAlertsOn(db); // prima la nuova impostazione di base, poi la scelta di Riccardo
      if (on !== null) await putSetting(db, 'phone_alerts', on ? 'si' : 'no');
      const menu = phoneAlertsMenu((await setting(db, 'phone_alerts')) === 'si');
      if (on === null) return menu;
      return on && !(await setting(db, 'owner_phone')) ? `${menu.text}\n\nPrima però dimmi il numero: «/chiamami +39 …».` : menu.text;
    }
    // «/chiamami esito»: com'è andata l'ultima telefonata (serve quando la linea cade).
    if (/\b(esito|com.e andata|perch\w*)\b/i.test(text)) {
      const last = await setting(db, 'phone_last_call');
      if (!last) return 'Non ho ancora fatto telefonate da controllare.';
      const voice = await voiceSettings(db, env);
      try { return `Ultima telefonata: ${await callOutcome(deps.fetchImpl, voice.apiKey, last)}.`; }
      catch (error) { return `Non riesco a leggere l’esito della telefonata: ${String(error?.message || 'errore').slice(0, 200)}`; }
    }
    const written = String(text).match(/(?:\+|00)?\d[\d\s.-]{7,18}\d/)?.[0];
    if (written) {
      const number = phoneNumber(written);
      if (!number) return 'Quel numero non lo capisco: scrivilo così, «/chiamami +39 333 1234567».';
      await putSetting(db, 'owner_phone', number);
    }
    const to = await setting(db, 'owner_phone');
    if (!to) return 'A quale numero ti chiamo? Scrivimi «/chiamami +39 …» con il cellulare che hai verificato su Twilio: lo ricordo per le prossime volte.';
    return dial(db, env, to, 'Mi hai chiesto di chiamarti: dimmi pure, ti racconto come vanno le cose.');
  }
  const PHONE_HOOK_URL = TELEGRAM_HOOK_URL.replace(/\/telegram$/, '/telefono');
  /** Fa partire la telefonata. Restituisce il testo per Riccardo (anche in caso di errore). */
  async function dial(db, env, to, reason) {
    const voice = await voiceSettings(db, env);
    if (voice.provider !== 'elevenlabs' || !voice.apiKey) return 'Per telefonarti mi serve la voce di ElevenLabs: impostala nella Control Room, sezione Jarvis.';
    try {
      const line = await twilioNumber(deps.fetchImpl, voice.apiKey);
      if (!line) return 'Su ElevenLabs non trovo ancora il numero Twilio: Agents → Phone Numbers → Import → Twilio, con numero, Account SID e Auth Token. Poi riscrivimi «chiamami».';
      // Agente con lo strumento per agire (versione 2): quello vecchio, che sapeva solo parlare, viene sostituito.
      const saved = (await setting(db, 'phone_agent_v')) === AGENT_VERSION ? await setting(db, 'phone_agent_id') : '';
      let toolError = null;
      const agentId = await ensureAgent(deps.fetchImpl, voice.apiKey, { agentId: saved, voiceId: voice.voiceId, hookUrl: PHONE_HOOK_URL, onToolError: (error) => { toolError = error; } });
      await putSetting(db, 'phone_agent_id', agentId);
      // Senza strumento l'agente resta della versione vecchia: alla prossima chiamata si riprova.
      await putSetting(db, 'phone_agent_v', toolError ? '1' : AGENT_VERSION);
      if (toolError) await auditedBatch(jarvisDb(db), [], 'jarvis.phone_tool', `Strumento per agire al telefono non accettato da ElevenLabs: ${String(toolError?.message || 'errore').slice(0, 200)}`, null).catch(() => null);
      const situation = await statusText(db, env).catch(() => '');
      // Chiave di questa telefonata: l'agente la manda a /jarvis-hook/telefono e vale solo per PHONE_KEY_MS.
      const callKey = `${uid()}${uid()}`.replace(/[^A-Za-z0-9]/g, '');
      await putSetting(db, 'phone_call_key', JSON.stringify({ key: callKey, at: now() }));
      await putSetting(db, 'phone_buttons', '[]');
      const out = await callOwner(deps.fetchImpl, voice.apiKey, { agentId, phoneNumberId: line.id, to, situation, reason, callKey });
      if (out.conversationId) await putSetting(db, 'phone_last_call', out.conversationId);
      await putSetting(db, 'phone_last_at', now());
      await auditedBatch(jarvisDb(db), [], 'jarvis.phone_call', `Telefonata a Riccardo partita dal numero ${line.number || 'Twilio'}${out.callSid ? ` (Twilio ${out.callSid})` : ''}: ${String(reason).slice(0, 160)}`, null).catch(() => {});
      return `Ti sto chiamando dal ${line.number || 'numero Twilio'}. Se non squilla entro un minuto, dimmelo.${toolError ? ' Stavolta al telefono posso solo parlare: ElevenLabs non ha accettato lo strumento per agire.' : ''}`;
    } catch (error) {
      if (error?.status === 401) return 'ElevenLabs rifiuta la chiave della voce per le telefonate: serve una chiave con il permesso «Conversational AI» (Agents). Creane una nuova su ElevenLabs e salvala nella Control Room, sezione Jarvis.';
      return `La telefonata non è partita: ${String(error?.message || 'errore').slice(0, 220)}`;
    }
  }
  // Chiamata automatica per gli avvisi importanti: spenta di base (costa), solo dalle 8 alle 22, al massimo una ogni 30 minuti.
  // Nessun limite al numero di chiamate (richiesta di Riccardo, 14 ott). Solo due regole di buon senso:
  // non si chiama mentre un'altra chiamata è appena partita (gli avvisi aspettano e partono insieme nella
  // chiamata dopo) e più messaggi della stessa pratica in pochi minuti fanno una chiamata sola.
  const PHONE_BUSY_MS = 3 * MINUTE;
  const PHONE_SAME_REQUEST_MS = 10 * MINUTE;
  const romeHour = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' }).format(new Date(now())));
  // Chiamata accesa per gli avvisi importanti: di base sì (Riccardo l'ha chiesto); «/chiamami avvisi no» la spegne.
  async function phoneAlertsOn(db) {
    if ((await setting(db, 'phone_alerts_default').catch(() => null)) !== '2') {
      await putSetting(db, 'phone_alerts', 'si').catch(() => {});
      await putSetting(db, 'phone_alerts_default', '2').catch(() => {});
    }
    return (await setting(db, 'phone_alerts').catch(() => null)) === 'si';
  }
  const alertReason = (text) => {
    const plain = String(text).replace(/https?:\/\/\S+/g, '').split('\n').filter((line) => line.trim() && !/^\s*(\d+\.|[-•])\s/.test(line)).join(' ').replace(/\s+/g, ' ');
    return (plain.match(/[^.!?]+[.!?]+/g) || [plain]).reduce((out, sentence) => (out.length + sentence.length <= 280 ? out + sentence : out), '').trim() || plain.slice(0, 280);
  };
  async function phoneAlert(db, env, chat, text, requestId = null) {
    if (!(await phoneAlertsOn(db))) return;
    const hour = romeHour();
    if (hour < 8 || hour >= 22) return;
    let recent = {}; try { recent = JSON.parse(await setting(db, 'phone_requests') || '{}') || {}; } catch {}
    const stamp = Date.parse(now());
    if (requestId && stamp - Date.parse(recent[requestId] || '') < PHONE_SAME_REQUEST_MS) return;
    if (requestId) {
      recent[requestId] = now();
      for (const [id, at] of Object.entries(recent)) if (stamp - Date.parse(at) > PHONE_SAME_REQUEST_MS) delete recent[id];
      await putSetting(db, 'phone_requests', JSON.stringify(recent)).catch(() => {});
    }
    const reason = alertReason(text);
    const last = Date.parse(await setting(db, 'phone_last_at') || '');
    if (Number.isFinite(last) && stamp - last < PHONE_BUSY_MS) {
      let queued = []; try { queued = JSON.parse(await setting(db, 'phone_pending') || '[]') || []; } catch {}
      queued.push(reason);
      await putSetting(db, 'phone_pending', JSON.stringify(queued.slice(-6)));
      return;
    }
    await callAlert(db, env, chat, [reason]);
  }
  async function callAlert(db, env, chat, reasons) {
    const to = await setting(db, 'owner_phone');
    if (!to) return;
    const said = reasons.length === 1 ? `Ti chiamo per un avviso importante: ${reasons[0]}` : `Ti chiamo per ${reasons.length} avvisi importanti: ${reasons.map((r, i) => `${i + 1}) ${r}`).join(' ')}`;
    const outcome = await dial(db, env, to, said.slice(0, 900));
    if (!/^Ti sto chiamando/.test(outcome)) await sendTg(db, env, chat, `Volevo chiamarti per ${reasons.length === 1 ? 'questo avviso' : 'questi avvisi'}, ma ${outcome.charAt(0).toLowerCase()}${outcome.slice(1)}`, null, deps.fetchImpl);
  }
  /** Dall'orologio: gli avvisi arrivati mentre una chiamata era appena partita, tutti in una chiamata. */
  async function phoneTick(db, env) {
    let queued = []; try { queued = JSON.parse(await setting(db, 'phone_pending') || '[]') || []; } catch {}
    if (!queued.length) return null;
    const last = Date.parse(await setting(db, 'phone_last_at') || '');
    if (Number.isFinite(last) && Date.parse(now()) - last < PHONE_BUSY_MS) return null;
    await putSetting(db, 'phone_pending', '[]');
    const hour = romeHour();
    if (hour < 8 || hour >= 22 || !(await phoneAlertsOn(db))) return null;
    const chat = await setting(db, 'telegram_chat_id');
    await callAlert(db, env, chat, queued);
    return queued.length;
  }
  function phoneAlertsMenu(on) {
    return { text: `Chiamata automatica per gli avvisi importanti: ${on ? 'accesa' : 'spenta'}. Quando è accesa ti telefono per ogni nuova richiesta di un cliente e per ogni avviso importante, senza limite di chiamate, dalle 8 alle 22 (di notte resta il messaggio). Se arrivano più avvisi insieme li senti in una sola chiamata. Ogni chiamata costa minuti Twilio ed ElevenLabs.`,
      buttons: [[on ? 'Spegni' : 'Accendi', on ? 'tel:no' : 'tel:si']] };
  }

  // ——— Conversazione (testo o voce) ———
  async function voiceSettings(db, env) {
    return { provider: await setting(db, 'voice_provider'), apiKey: await readSealedSetting(env, setting, putSetting, db, 'voice_api_key'), voiceId: await setting(db, 'voice_id') };
  }
  async function reply(db, env, chat, text, spoken, buttons = null) {
    // La trascrizione di ciò che ha detto Riccardo resta solo scritta: a voce Jarvis dice solo la risposta.
    const audio = spoken ? await speak(await voiceSettings(db, env), String(text).replace(/^«[\s\S]*?»\n\n/, ''), deps.fetchImpl) : null;
    if (audio && !buttons) { const sent = await sendVoice(env, chat, audio, text, deps.fetchImpl); if (sent?.ok) return; }
    if (audio && buttons) await sendVoice(env, chat, audio, '', deps.fetchImpl);
    await sendTg(db, env, chat, text, buttons, deps.fetchImpl, { stacked: (buttons?.length || 0) > 2 });
  }
  async function receiveVoice(db, env, chat, message) {
    const media = message.voice || message.audio;
    if (Number(media.duration || 0) > 180) { await sendTg(db, env, chat, 'Il vocale è troppo lungo: tienilo sotto i 3 minuti.', null, deps.fetchImpl); return; }
    const file = await downloadTelegramFile(env, media.file_id, deps.fetchImpl);
    if (!file?.bytes?.length) { await sendTg(db, env, chat, 'Non riesco a scaricare il vocale da Telegram: riprova.', null, deps.fetchImpl); return; }
    const heard = await transcribe(env.AI, file.bytes);
    if (!heard.ok) { await sendTg(db, env, chat, `Perdona Riccardo, ${heard.reason}. Puoi ripetere?`, null, deps.fetchImpl); return; }
    if (await replyEditTurn(db, env, chat, heard.text.trim(), true)) return;
    const visiting = parseVisit(heard.text);
    if (visiting) { await reply(db, env, chat, `«${heard.text.trim()}»\n\n${(await startVisit(db, visiting.venue)).text}`, true); return; }
    const planned = await agendaTurn(db, heard.text);
    if (planned) { await reply(db, env, chat, `«${heard.text.trim()}»\n\n${planned}`, true); return; }
    const guarded = await guardTurn(db, heard.text);
    if (guarded) { await reply(db, env, chat, `«${heard.text.trim()}»\n\n${guarded}`, true); return; }
    if (DEPUBLISH.test(heard.text)) { const offer = await depublishOffer(db, env, heard.text); await sendTg(db, env, chat, `«${heard.text.trim()}»\n\n${offer.text}`, offer.buttons || null, deps.fetchImpl, { stacked: true }); return; }
    if (TEST_CLEAN.test(heard.text)) { const offer = await testCleanOffer(db, env); await sendTg(db, env, chat, `«${heard.text.trim()}»\n\n${offer.text}`, offer.buttons || null, deps.fetchImpl, { stacked: true }); return; }
    const contact = await contactTurn(db, env, heard.text);
    if (contact) { await sendTg(db, env, chat, `«${heard.text.trim()}»\n\n${contact.text}`, contact.buttons || null, deps.fetchImpl, { stacked: true }); return; }
    const phoned = await clientPhoneTurn(db, heard.text, env);
    if (phoned) { await reply(db, env, chat, `«${heard.text.trim()}»\n\n${phoned}`, true); return; }
    const printable = await printTurn(db, heard.text);
    if (printable) { await reply(db, env, chat, `«${heard.text.trim()}»\n\n${printable}`, true); return; }
    if (STATUS_WORDS.test(heard.text.trim())) { await reply(db, env, chat, `«${heard.text.trim()}»\n\n${await statusText(db, env)}`, false); return; }
    await converse(db, env, chat, heard.text, true);
  }
  // Comprensione: locali (anche trascritti male) e piatti dei menu in memoria citati nel comando.
  async function readClues(db, utterance) {
    const all = await rows(db, 'SELECT id,name,menu_id FROM clients ORDER BY updated_at DESC LIMIT 200').catch(() => []);
    const menus = await rows(db, "SELECT m.client_id,m.text FROM venue_memory m WHERE m.kind='menu' AND m.archived_at IS NULL").catch(() => []);
    const locales = findLocales(utterance, all);
    const dishes = findDishes(utterance, menus.map((m) => ({ client: all.find((c) => c.id === m.client_id), summary: m.text })).filter((m) => m.client));
    return { all, locales, dishes, guess: guessIntent(utterance, { locales, dishes }) };
  }
  async function mentionedMemory(db, clues) {
    const online = clues.all.filter((c) => c.menu_id);
    const ids = [...new Set([...clues.locales, ...clues.dishes.map((d) => d.client), ...(online.length === 1 ? online : [])].map((c) => c.id))].slice(0, 2);
    const parts = [];
    for (const id of ids) { const client = clues.all.find((c) => c.id === id); parts.push(memoryContext(client, await memoryFor(db, id).catch(() => []))); }
    return parts.join('\n\n');
  }
  // Locale da usare: quello detto (se corrisponde) oppure l'unico riconosciuto da nome o piatti.
  function pickLocale(spoken, clues, list) {
    const named = spoken ? matchVenue(spoken, list) : { client: null, candidates: [] };
    if (named.client) return named;
    const ids = new Set(list.map((c) => c.id));
    const seen = [...new Map([...clues.locales, ...clues.dishes.map((d) => d.client)].filter((c) => ids.has(c.id)).map((c) => [c.id, c])).values()];
    return seen.length === 1 ? { client: list.find((c) => c.id === seen[0].id), candidates: [] } : { client: null, candidates: named.candidates.length ? named.candidates : seen };
  }
  async function voiceRemember(db, utterance, spokenVenue, clues) {
    const all = await rows(db, 'SELECT id,name,menu_id FROM clients ORDER BY name LIMIT 200');
    const found = pickLocale(spokenVenue, clues, all);
    const named = found.client;
    if (!named) return found.candidates.length > 1 ? `Più locali corrispondono: ${found.candidates.map((c) => c.name).join(', ')}. Di quale parliamo?` : 'Di quale locale devo ricordarlo, Riccardo?';
    const note = String(utterance).replace(/^\s*(?:ok\s+)?(?:jarvis[,\s]+)?(?:per favore\s+)?(?:ricorda(?:ti)?|memorizza|segna(?:ti)?|annota(?:ti)?)\s+(?:che\s+)?/i, '').trim();
    await auditedBatch(jarvisDb(db), [noteStatement(db, named.id, note || utterance, 'Telegram (Riccardo)')], 'memory.note', `Jarvis ricorda una nuova nota su ${named.name}.`, null);
    return `D’accordo, lo ricorderò per «${named.name}».`;
  }
  async function voiceContext(db, env, clues, history) {
    const brief = await buildBriefing(db, env, { fetchImpl: deps.fetchImpl }).catch(() => '');
    const clients = await rows(db, "SELECT name,menu_id,plan,trial_ends_at,renewal_at FROM clients WHERE menu_id IS NOT NULL AND menu_id<>'' ORDER BY name LIMIT 60").catch(() => []);
    const open = await rows(db, "SELECT subject,status FROM requests WHERE status NOT IN ('completata','archiviata','chiusa') ORDER BY updated_at DESC LIMIT 15").catch(() => []);
    const memory = await mentionedMemory(db, clues);
    const hints = hintsText(clues);
    const facts = `DATI CERTI DI ADESSO (valgono più della conversazione, che può essere superata: pratiche e clienti possono essere stati eliminati): pratiche aperte ${open.length ? open.map((r) => `${r.subject} [${r.status}]`).join('; ') : 'nessuna'}.\n\n`;
    return `${facts}${history ? `CONVERSAZIONE RECENTE (dal più vecchio, può essere superata):\n${history}\n\n` : ''}${hints ? `${hints}\n\n` : ''}${memory ? `${memory}\n\n` : ''}${brief}\n\nLocali con menu online: ${clients.map((c) => `${c.name} (menu ${c.menu_id}, piano ${c.plan}${c.trial_ends_at ? `, prova fino al ${String(c.trial_ends_at).slice(0, 10)}` : ''}${c.renewal_at ? `, rinnovo ${String(c.renewal_at).slice(0, 10)}` : ''})`).join('; ') || 'nessuno'}.\nPratiche aperte: ${open.map((r) => `${r.subject} [${r.status}]`).join('; ') || 'nessuna'}.`;
  }
  // Conversazione: ricorda gli ultimi scambi e, se Jarvis ha appena chiesto un chiarimento,
  // unisce la risposta di Riccardo al comando precedente (es. «cambia il frico a 12» → «quale locale?» → «Bakaro»).
  const PENDING_MINUTES = 10;
  const BUTTONS_MINUTES = 30;
  const plainText = (text) => String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-');
  const localeSaid = (venue, utterance) => {
    const said = `-${plainText(utterance)}-`;
    const key = plainText(venue).split('-').filter((w) => w.length > 2 && !['del', 'dell', 'della', 'dello', 'alla', 'allo', 'dal', 'per', 'menu', 'the'].includes(w));
    return key.length > 0 && key.some((w) => said.includes(`-${w}-`) || (w.length >= 6 && said.includes(`-${w.slice(0, 5)}`)));
  };
  async function converse(db, env, chat, said0, spoken) {
    const said = spoken ? `«${said0}»\n\n` : '';
    let pending = null; try { pending = JSON.parse(await setting(db, 'tg_pending') || 'null'); } catch {}
    const fresh = pending && Date.now() - Date.parse(pending.at) < PENDING_MINUTES * MINUTE;
    const utterance = fresh ? `${pending.text}\n${said0}` : said0;
    let offered = null; try { offered = JSON.parse(await setting(db, 'tg_buttons') || 'null'); } catch {}
    let history = []; try { history = JSON.parse(await setting(db, 'tg_history') || '[]').filter((h) => Date.now() - Date.parse(h.at) < 180 * MINUTE); } catch {}
    // Risposta breve all'ultima domanda con pulsanti («la seconda», «entrambe», «sì», «non ora»): vale come il tocco.
    if (offered && Date.now() - Date.parse(offered.at) < BUTTONS_MINUTES * MINUTE) {
      const picked = pickButton(said0, offered.buttons);
      if (picked?.tapOnly) { await reply(db, env, chat, `${said}Per sicurezza «${picked.tapOnly}» lo confermi tu toccando il pulsante qui sopra.`, spoken); return; }
      if (picked?.data) {
        await putSetting(db, 'tg_history', JSON.stringify([...history, { who: 'Riccardo', text: said0.slice(0, 1200), at: now() }, { who: 'Jarvis', text: `(scelto «${picked.label}»)`, at: now() }].slice(-16))).catch(() => {});
        await putSetting(db, 'tg_pending', 'null').catch(() => {});
        await auditedBatch(jarvisDb(db), [], 'jarvis.conversation', `Risposta breve «${said0.slice(0, 40)}» → pulsante «${String(picked.label).slice(0, 60)}».`, null).catch(() => {});
        await pressButton(db, env, chat, picked.data, offered.messageId ? { message: { message_id: offered.messageId } } : null);
        return;
      }
    }
    const clues = await readClues(db, utterance);
    const context = await voiceContext(db, env, clues, history.slice(-8).map((h) => `${h.who}: ${String(h.text).slice(0, 300)}`).join('\n'));
    const gem = await geminiFor(db, env);
    const understood = await understand(env.AI, utterance, context, { gemini: gem, claude: await claudeFor(db, env) });
    if (understood.modelName) await putSetting(db, 'gemini_good', JSON.stringify([understood.modelName])).catch(() => {});
    // Se il modello non è sicuro (o risponde a parole a un ordine) ma le parole chiave indicano un compito chiaro, Jarvis procede.
    const fallbackUsed = (understood.intent === 'non_chiaro' || (understood.intent === 'risposta' && !fresh)) && !['non_chiaro', 'ambiguo', 'risposta'].includes(clues.guess.intent);
    const intent0 = fallbackUsed ? { ...understood, intent: clues.guess.intent, locale: understood.locale || clues.guess.locale } : understood;
    // Comando chiaro ma il modello è incerto, e c'è una bozza in primo piano: è una correzione di quella bozza.
    if (intent0.intent === 'non_chiaro' && !intent0.risposta && !/\?/.test(said0) && /\b(aggiung\w*|togli\w*|tolg\w*|rimuov\w*|elimin\w*|unisc\w*|unific\w*|cambia\w*|metti\w*|mett\w*|sposta\w*|rinomina\w*|chiama\w*|sostituisc\w*|modific\w*|scrivi|correggi\w*)\b/i.test(said0)) {
      let focus = null; try { focus = JSON.parse(await setting(db, 'tg_focus') || 'null'); } catch {}
      if (focus?.requestId && Date.now() - Date.parse(focus.at) < FOCUS_MINUTES * MINUTE) intent0.intent = 'aggiorna_menu';
    }
    // Un locale che il modello nomina ma che Riccardo non ha detto (per esempio «Bevande» preso per un locale) non conta: la frase resta sulla pratica in primo piano.
    const intent = intent0.locale && !localeSaid(intent0.locale, utterance) ? { ...intent0, locale: '' } : intent0;
    if (intent.intent === 'non_chiaro' && !intent.risposta && clues.guess.intent === 'ambiguo') {
      const venue = clues.locales[0]?.name || clues.dishes[0]?.client?.name;
      const dish = clues.dishes[0]?.dish?.name;
      intent.risposta = `Vuoi che modifichi ${dish ? `«${dish}» nel` : 'il'} menu di «${venue}», o ti serve un’informazione?`;
    }
    await auditedBatch(jarvisDb(db), [], 'jarvis.conversation', `Comando ${spoken ? 'vocale' : 'scritto'}: ${intent.intent}${intent.dettaglio ? `/${intent.dettaglio}` : ''} [${understood.engine || 'nessun modello'}]${fallbackUsed ? ' (da parole chiave)' : ''}${fresh ? ' (con chiarimento)' : ''}${understood.why ? ` (${understood.why})` : ''}.`, null).catch(() => {});
    const answer = async (text, buttons = null, { keep = true, pending: open = null } = {}) => {
      const asks = keep && /\?\s*$/.test(String(text)) && !buttons;
      // open: Jarvis ha fatto una domanda con pulsanti, ma Riccardo può anche rispondere a parole («entrambe», «la prima»).
      await putSetting(db, 'tg_pending', open ? JSON.stringify({ text: utterance.slice(-1200), at: now(), ...open }) : asks ? JSON.stringify({ text: utterance.slice(-1200), at: now() }) : 'null').catch(() => {});
      await putSetting(db, 'tg_history', JSON.stringify([...history, { who: 'Riccardo', text: said0.slice(0, 1200), at: now() }, { who: 'Jarvis', text: String(text).slice(0, 1200), at: now() }].slice(-16))).catch(() => {});
      await reply(db, env, chat, `${said}${text}`, spoken, buttons);
    };
    // Domande e conversazione libera: risponde il modello grande, con tutta la memoria della chat.
    // «Il piano è Standard» subito dopo aver aperto una pratica: vale per QUELLA pratica, non per un menu online.
    // Risposta breve a «quale elimino?»: resta nell'eliminazione, senza passare dal modello che la scambia per altro.
    if (fresh && pending.kind === 'delete' && said0.trim().split(/\s+/).length <= 6) {
      if (/^\s*(no|niente|nessuna|lascia(?:\s+stare)?|annulla|stop|basta)\b/i.test(said0)) { await answer('Va bene, non elimino niente.', null, { keep: false }); return; }
      const asked = pending.clientId ? await deleteOffer(db, env, pending.clientId, said0) : await voiceDelete(db, env, said0, await readClues(db, said0), said0);
      await answer(asked.text, asked.buttons || null, { keep: false, pending: asked.pending || null }); return;
    }
    const planned = intent.intent === 'crea_pratica' ? null : await planForFocus(db, utterance, intent.locale);
    if (planned) { await answer(planned); return; }
    if (REREAD.test(said0)) { await answer(await voiceReread(db, env, intent.locale, utterance)); return; }
    if (BOTTLE_PHOTOS.test(said0) && BOTTLE_ACTION.test(said0)) { const asked = await voiceBottles(db, env, utterance, intent.locale, clues); await answer(asked.text, asked.buttons || null, { keep: false }); return; }
    if (PREPARE_DRAFT.test(said0) && !EDIT_WORDS.test(said0)) { const prepared = await voicePrepareDraft(db, env, utterance, intent.locale); if (prepared) { await answer(prepared); return; } }
    // Correzione dettata a una bozza aperta («le braciole costano 9»), anche se il modello l'ha presa per una domanda.
    if (['risposta', 'non_chiaro'].includes(intent.intent) && EDIT_WORDS.test(said0)) {
      const target = await draftTarget(db, intent.locale, clues, utterance).catch(() => null);
      if (target?.draft && draftMentions(target.draft, utterance)) { const edited = await voiceEditDraft(db, env, utterance, target.draft); await answer(edited.text, edited.buttons || null, { keep: edited.keep }); return; }
    }
    if (intent.intent === 'risposta' || (intent.intent === 'non_chiaro' && clues.guess.intent === 'non_chiaro')) {
      const talk = await freeChat(env.AI, { utterance: said0, context, history: fresh ? [...history, { who: 'Riccardo', text: pending.text }] : history, spoken }, { claude: await claudeFor(db, env) });
      await auditedBatch(jarvisDb(db), [], 'jarvis.chat', `Conversazione libera: ${talk.ok ? (talk.engine === 'claude' ? 'Claude' : talk.model === CHAT_MODEL ? 'GPT-OSS 120B' : 'modello di riserva') : 'nessuna risposta'}.`, null).catch(() => {});
      const text = talk.ok ? talk.text : intent.risposta;
      if (text) { await answer(text, null, { keep: !talk.ok }); return; }
    }
    if (intent.intent === 'affida_pratica') { const asked = await voiceEntrust(db, env, intent.locale, clues, utterance); await answer(asked.text, asked.buttons || null, { keep: asked.keep === true }); return; }
    if (intent.intent === 'cambia_piano') { const asked = await voicePlan(db, intent.locale, clues, utterance); await answer(asked.text, asked.buttons || null, { keep: asked.keep === true }); return; }
    if (intent.intent === 'depubblica_menu') { const asked = await depublishOffer(db, env, utterance); await answer(asked.text, asked.buttons || null, { keep: false }); return; }
    if (intent.intent === 'cancella_pratica') { const asked = await voiceDelete(db, env, intent.locale, clues, utterance); await answer(asked.text, asked.buttons || null, { keep: asked.keep === true, pending: asked.pending || null }); return; }
    if (intent.intent === 'stato') { const report = await statusReport(db, env, intent.dettaglio || (/\b(dettagli\w*|complet\w*|report|resoconto|riepilogo|tutto)\b/i.test(said0) ? 'completo' : /buone\s+notizie|novit/i.test(said0) ? 'buone_notizie' : 'breve')); await answer(report.text, report.buttons || null, { keep: false }); return; }
    if (intent.intent === 'anteprima') { const shown = await voiceShowPreview(db, env, intent.locale, clues, utterance); await answer(shown.text, shown.buttons || null, { keep: shown.keep }); return; }
    if (intent.intent === 'pubblica') {
      // Anche le pratiche ferme con l'approvazione del locale valida (pubblicazione interrotta) si possono riprendere.
      const listed = await rows(db, `SELECT m.id,m.status,d.menu_json,d.slug,a.status AS approval_status,a.snapshot_sha FROM jarvis_missions m JOIN drafts d ON d.id=m.draft_id
        LEFT JOIN publication_approvals a ON a.draft_id=d.id WHERE m.status='attesa_si' OR (m.status='ferma' AND a.status='approvata_cliente') ORDER BY m.updated_at DESC LIMIT 10`);
      const waiting = [];
      for (const m of listed) if (m.status === 'attesa_si' || (m.approval_status === 'approvata_cliente' && m.snapshot_sha === await sha256Hex(m.menu_json))) waiting.push(m);
      const named = waiting.map((m) => { let name = m.slug; try { name = JSON.parse(m.menu_json).nome || name; } catch {} return { ...m, name, menu_id: m.slug }; });
      const pick = intent.locale ? matchVenue(intent.locale, named).client : named.length === 1 ? named[0] : null;
      if (!named.length) { await answer('Al momento nessun menu aspetta il tuo SÌ, Riccardo.'); return; }
      if (!pick) { await answer(`Aspettano il tuo SÌ: ${named.map((m) => m.name).join(', ')}. Quale pubblico?`); return; }
      if (pick.status === 'ferma') {
        const stopped = await getOne(db, 'SELECT * FROM jarvis_missions WHERE id=?', pick.id);
        await move(db, stopped, 'attesa_si', 'Riccardo ha chiesto di riprendere la pubblicazione: il locale aveva già approvato, attendo il SÌ.');
      }
      await answer(`«${pick.name}» è pronto. Per sicurezza la pubblicazione la confermi tu col pulsante.`, [['SÌ, pubblica', `pub:${pick.id}`], ['Non ancora', `no:${pick.id}`]]);
      return;
    }
    if (intent.intent === 'ricorda') { await answer(await voiceRemember(db, utterance, intent.locale, clues)); return; }
    if (intent.intent === 'crea_pratica') { await answer(await voiceCreate(db, utterance, intent.locale, intent.urgente === true || /\b(in\s+fretta|subito|urgent\w*|di\s+corsa)\b/i.test(said0))); return; }
    if (intent.intent === 'aggiorna_menu') {
      const target = await draftTarget(db, intent.locale, clues, utterance);
      if (target?.ask) { await answer(target.ask); return; }
      if (target?.draft) { const edited = await voiceEditDraft(db, env, utterance, target.draft); await answer(edited.text, edited.buttons || null, { keep: edited.keep }); return; }
      await answer(await voiceUpdate(db, env, utterance, intent.locale, clues));
      return;
    }
    await answer(intent.risposta || 'Non ho afferrato, Riccardo: di quale locale parliamo e cosa devo fare?');
  }
  // ——— Correzioni alla BOZZA in Revisione, dettate o scritte su Telegram ———
  // Claude costa: lo usa solo se Riccardo l'ha acceso (/claude) e la chiave c'è. Di base Jarvis usa i modelli gratuiti.
  async function claudeFor(db, env) {
    if (!claudeKey(env)) return null;
    return (await setting(db, 'claude_enabled').catch(() => null)) === 'si' ? { env, fetchImpl: deps.fetchImpl } : null;
  }
  async function geminiFor(db, env) {
    try {
      const key = await readSealedSetting(env, setting, putSetting, db, 'gemini_api_key');
      const models = JSON.parse(await setting(db, 'gemini_models') || '[]');
      let good = []; try { good = JSON.parse(await setting(db, 'gemini_good') || '[]'); } catch {}
      let bad = []; try { bad = JSON.parse(await setting(db, 'gemini_bad') || '[]'); } catch {}
      const chain = [...new Set([...good, ...models, ...GEMINI_PREFERRED])].filter((m) => good.includes(m) || !bad.includes(m));
      // Un modello che da poco risponde con errori o scade viene saltato per 10 minuti: meno attese a vuoto (se restano solo quelli, si provano tutti).
      let cool = {}; try { cool = JSON.parse(await setting(db, 'gemini_cool') || '{}'); } catch {}
      const live = chain.filter((m) => !(cool[m] > Date.now()));
      return key && chain.length ? { key, models: live.length ? live : chain, fetchImpl: deps.fetchImpl } : null;
    } catch { return null; }
  }
  const OPEN_DRAFTS = "SELECT d.id,d.request_id,d.slug,d.status,d.revision,d.updated_at,d.menu_json,d.provenance_json,r.subject,r.kind,r.status AS request_status,r.created_at,c.id AS client_id,c.name AS client_name FROM drafts d JOIN requests r ON r.id=d.request_id LEFT JOIN clients c ON c.id=r.client_id WHERE d.status IN ('bozza','revisione','pronta_pr') AND r.status NOT IN ('completata','archiviata','chiusa') ORDER BY d.updated_at DESC LIMIT 20";
  // Cliente arrivato via email senza nome («Nuovo contatto email»): per parlare della bozza vale il nome del locale scritto nel menu.
  const GENERIC_CLIENT = /^nuovo contatto email$/i;
  const withVenueName = (list) => list.map((d) => {
    if (!GENERIC_CLIENT.test(String(d.client_name || '').trim())) return d;
    try { const venue = JSON.parse(d.menu_json)?.nome; return typeof venue === 'string' && venue.trim() ? { ...d, client_name: venue.trim() } : d; } catch { return d; }
  });
  const openDrafts = async (db) => withVenueName(await rows(db, OPEN_DRAFTS));
  const plainWords = (text) => String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter((w) => w.length >= 4);
  function draftMentions(draft, utterance) {
    const said = plainWords(utterance);
    let menu; try { menu = JSON.parse(draft.menu_json); } catch { return false; }
    return (menu.sezioni || []).some((section) => (section.voci || []).some((item) => plainWords(typeof item.nome === 'string' ? item.nome : item.nome?.it).some((w) => said.some((u) => u === w || (w.length >= 6 && u.length >= 5 && u.slice(0, 5) === w.slice(0, 5))))));
  }
  /** Quale bozza aperta riguarda il comando: null se il comando riguarda un menu già online. */
  async function draftTarget(db, spokenVenue, clues, utterance) {
    const drafts = await openDrafts(db).catch(() => []);
    if (!drafts.length) return null;
    const named = drafts.map((d) => ({ id: d.id, name: d.client_name || '', menu_id: '' }));
    const bySpoken = spokenVenue ? matchVenue(spokenVenue, named) : { client: null, candidates: [] };
    const byClue = [...new Set(clues.locales.map((c) => c.id))].map((id) => drafts.find((d) => d.client_id === id)).filter(Boolean);
    if (bySpoken.client) return { draft: drafts.find((d) => d.id === bySpoken.client.id) };
    if (bySpoken.candidates.length > 1) return { ask: `Ci sono più bozze aperte che corrispondono:\n${bySpoken.candidates.map((c, i) => { const d = drafts.find((x) => x.id === c.id); return `${i + 1}. ${practiceLabel({ name: c.name, kind: d?.kind, status: d?.request_status || d?.status, createdAt: d?.created_at, version: d?.revision })}`; }).join('\n')}\nDi quale parliamo?` };
    if (byClue.length === 1) return { draft: byClue[0] };
    // Nessun locale nominato a voce: la pratica su cui Riccardo sta lavorando vince sui locali dedotti solo da parole comuni
    // («bevande», «caffè» compaiono in molti menu): così una frase senza nome non finisce su un altro locale.
    let focus = null; try { focus = JSON.parse(await setting(db, 'tg_focus') || 'null'); } catch {}
    if (!spokenVenue && focus?.requestId && Date.now() - Date.parse(focus.at) < FOCUS_MINUTES * MINUTE) { const inFocus = drafts.find((d) => d.request_id === focus.requestId); if (inFocus) return { draft: inFocus }; }
    if (spokenVenue || clues.locales.length) return null; // locale detto ma senza bozza aperta: menu già online
    const mentioned = drafts.filter((d) => draftMentions(d, utterance));
    if (clues.dishes.length) return null; // il piatto è in un menu online
    if (mentioned.length === 1) return { draft: mentioned[0] };
    if (mentioned.length > 1) return { ask: `Quel piatto compare in più bozze aperte:\n${mentioned.map((d, i) => `${i + 1}. ${practiceLabel({ name: d.client_name || d.subject, kind: d.kind, status: d.request_status || d.status, createdAt: d.created_at, version: d.revision })}`).join('\n')}\nDi quale locale parliamo?` };
    return null;
  }
  /** Frasi che Jarvis non ha saputo applicare: restano nel registro, così si vedono i punti da migliorare. */
  async function noteMiss(db, utterance, reason, requestId = null) {
    try { await auditedBatch(jarvisDb(db), [], 'jarvis.not_understood', `«${String(utterance).replace(/\s+/g, ' ').slice(0, 220)}» → ${String(reason).replace(/\s+/g, ' ').slice(0, 260)}`, requestId); } catch { /* solo diagnostica */ }
  }
  // from: { source, who } quando la modifica arriva dal locale (email o WhatsApp) e non da Riccardo.
  async function voiceEditDraft(db, env, utterance, draft, from = null) {
    let menu; try { menu = JSON.parse(draft.menu_json); } catch { return { text: 'La bozza non si legge: aprila in Revisione.' }; }
    const name = draft.client_name || menu.nome || draft.subject || 'la bozza';
    const plan = await proposeOps({ ai: env.AI, gemini: await geminiFor(db, env), utterance, menu, ...(from?.who ? { who: from.who } : {}) });
    // Quali modelli Gemini hanno risposto o no: gli assenti (404) non si riprovano, i guasti restano in /stato.
    if (plan.tries?.length) {
      try {
        const missing = plan.tries.filter((t) => t.status === 404).map((t) => t.model);
        const slow = plan.tries.filter((t) => [429, 500, 502, 503, 504, 'tempo scaduto'].includes(t.status)).map((t) => t.model);
        if (slow.length || plan.modelName) {
          let cool = {}; try { cool = JSON.parse(await setting(db, 'gemini_cool') || '{}'); } catch {}
          for (const m of slow) cool[m] = Date.now() + 10 * MINUTE;
          if (plan.modelName) delete cool[plan.modelName];
          for (const m of Object.keys(cool)) if (!(cool[m] > Date.now())) delete cool[m];
          await putSetting(db, 'gemini_cool', JSON.stringify(cool));
        }
        if (missing.length) { let bad = []; try { bad = JSON.parse(await setting(db, 'gemini_bad') || '[]'); } catch {} await putSetting(db, 'gemini_bad', JSON.stringify([...new Set([...bad, ...missing])].slice(0, 12))); }
        await auditedBatch(jarvisDb(db), [], 'jarvis.edit_models', `Correzione bozza: ${plan.model === 'gemini' ? `risposto ${plan.modelName}` : plan.unavailable ? 'nessun modello ha risposto' : 'ripiego su Cloudflare'}; tentativi Gemini falliti: ${plan.tries.map((t) => `${t.model} ${t.status}`).join(', ').slice(0, 300)}.`, null);
      } catch { /* solo diagnostica */ }
    }
    if (plan.modelName) await putSetting(db, 'gemini_good', JSON.stringify([plan.modelName])).catch(() => {});
    if (plan.unavailable) return { text: `Non riesco a interpretare la modifica adesso: i modelli non rispondono. Riprova tra qualche minuto, oppure correggi la bozza di «${name}» in Revisione.` };
    const checked = validateOps(plan.ops, menu, utterance);
    // Dati del locale uguali a quelli già in bozza («Nome del locale: Osteria Codelli 23» su Codelli 23): niente da cambiare,
    // e la checklist non si azzera per niente.
    const sameLocal = (op) => op.tipo === 'locale' && !['whatsapp', 'recensioni'].includes(op.campo)
      && String((menu[op.campo] && typeof menu[op.campo] === 'object' ? menu[op.campo].it : menu[op.campo]) ?? '').trim().toLowerCase() === String(op.nome ?? '').trim().toLowerCase();
    if (!checked.problems.length && checked.ops.length && checked.ops.every(sameLocal)) return { text: `La bozza di «${name}» ha già questi dati: non ho cambiato niente.`, keep: true };
    checked.ops = checked.ops.filter((op) => !sameLocal(op));
    if (checked.problems.length) await noteMiss(db, utterance, checked.problems.slice(0, 3).join(' | '), draft.request_id);
    if (checked.problems.length) return { text: `Per la bozza di «${name}» non applico nulla, perché:\n${checked.problems.slice(0, 5).map((p) => `• ${p}`).join('\n')}\n\nRiscrivimi la correzione con i nomi e i prezzi precisi.` };
    if (!checked.ops.length) await noteMiss(db, utterance, plan.dubbio || 'nessuna modifica precisa', draft.request_id);
    if (!checked.ops.length) return { text: plan.dubbio ? plan.dubbio : `Non trovo una modifica precisa per la bozza di «${name}». Dimmi per esempio «le braciole costano 9» o «aggiungi il tiramisù a 5 euro nei dolci».`, keep: true };
    const snapshot = { draftId: draft.id, menu_json: draft.menu_json, provenance_json: draft.provenance_json, at: now() };
    let saved;
    try { saved = (await action(jarvisDb(db), 'editDraftOps', { id: draft.id, revision: draft.revision, ops: checked.ops, source: from?.source || 'Riccardo (Telegram)' }, env)).result; }
    catch (error) { await noteMiss(db, utterance, String(error?.message || 'errore'), draft.request_id); return { text: `Non sono riuscito a modificare la bozza di «${name}»: ${String(error?.message || 'errore').slice(0, 200)}` }; }
    await putSetting(db, 'draft_undo', JSON.stringify({ ...snapshot, revision: saved.revision })).catch(() => {});
    // Chi lavora su una bozza continua a lavorarci: ogni correzione rinnova la pratica «in primo piano».
    await putSetting(db, 'tg_focus', JSON.stringify({ requestId: draft.request_id, subject: draft.subject || name, at: now() })).catch(() => {});
    // Memoria delle correzioni dettate: se Riccardo rifà la bozza, la Control Room le rimette al loro posto.
    try {
      const key = editLogKey(draft.request_id); let log = []; try { log = JSON.parse(await setting(db, key) || '[]'); } catch { log = []; }
      log.push({ at: now(), ops: checked.ops, fp: editFingerprints(menu, checked.ops) });
      await putSetting(db, key, JSON.stringify(log.slice(-60)));
    } catch { /* la correzione è già salvata: la memoria è solo un aiuto */ }
    // Un'anteprima già preparata vale solo per il contenuto esatto: dopo la modifica la missione in attesa si ferma, così nessun SÌ vecchio resta in giro.
    let paused = false;
    try {
      const waiting = await getOne(db, "SELECT id,revision FROM jarvis_missions WHERE draft_id=? AND status IN ('attesa_si','attesa_cliente','attesa_invio')", draft.id);
      if (waiting) {
        const stamp = now();
        await auditedBatch(jarvisDb(db), [db.prepare("UPDATE jarvis_missions SET status='annullata',note='Bozza modificata da Riccardo su Telegram: serve una nuova revisione e una nuova anteprima.',revision=revision+1,updated_at=? WHERE id=? AND revision=?").bind(stamp, waiting.id, waiting.revision),
          db.prepare("UPDATE jarvis_outbox SET status='annullata',updated_at=? WHERE mission_id=? AND status='in_coda'").bind(stamp, waiting.id)], 'jarvis.mission_paused', 'Missione fermata: la bozza è cambiata dopo l’anteprima.', draft.request_id);
        paused = true;
      }
    } catch { /* se non riesce, la pubblicazione resta comunque bloccata dal controllo sul contenuto */ }
    const english = saved.needsEnglish && (menu.lingue || []).includes('en');
    if (english) await putSetting(db, 'draft_translate', JSON.stringify({ draftId: draft.id, at: now() })).catch(() => {});
    return {
      text: `Fatto, bozza di «${name}» aggiornata:\n${checked.ops.length ? saved.summary.split(/(?<=\.)\s+/).map((line) => `• ${line}`).join('\n') : ''}\n\nLa trovi in Revisione. La checklist si è azzerata: va riconfermata prima dell’anteprima.${paused ? ' L’anteprima che avevo già preparato non vale più: ho fermato quella pratica, e dopo la revisione me la riaffidi da «Approva e affida a Jarvis».' : ''}${english ? ' L’inglese delle voci nuove lo preparo tra un minuto.' : ''}${paused ? '' : '\n\nProssimo passo: guarda la bozza e, se ti va bene, affidami la pratica: ti faccio il riepilogo da confermare qui.'}`,
      buttons: [['Annulla', `undo:${draft.id}`], ['Mostrami la bozza', `peek:${draft.id}`], ['Affida a Jarvis', `affq:${draft.id}`]]
    };
  }
  // Modifiche scritte a parole dal locale (email o WhatsApp) che le regole fisse non sanno leggere:
  // la bozza parte dal menu online e il modello gratuito le traduce in operazioni, con gli stessi controlli
  // delle correzioni di Riccardo (nomi e prezzi presi solo dal testo). Restituisce { applied, text }.
  async function editDraftFromClient(db, env, requestId, text, channel = 'email') {
    const draft = (await openDrafts(db)).find((d) => d.request_id === requestId);
    if (!draft) return { applied: false, text: 'bozza non trovata' };
    const who = channel === 'whatsapp' ? 'RICHIESTA DEL LOCALE PER WHATSAPP' : 'RICHIESTA DEL LOCALE PER EMAIL';
    const out = await voiceEditDraft(db, env, text, draft, { who, source: channel === 'whatsapp' ? 'Locale (WhatsApp)' : 'Locale (email)' });
    return { applied: Array.isArray(out.buttons), text: out.text, buttons: out.buttons || null };
  }
  async function undoDraftEdit(db, env, draftId) {
    let saved = null; try { saved = JSON.parse(await setting(db, 'draft_undo') || 'null'); } catch {}
    if (!saved || saved.draftId !== draftId) return { text: 'Non c’è più nulla da annullare per questa bozza.' };
    const draft = await getOne(db, 'SELECT id,request_id,revision,status FROM drafts WHERE id=?', draftId);
    if (!draft) return { text: 'La bozza non esiste più.' };
    if (draft.revision !== saved.revision) return { text: 'Dopo la mia modifica la bozza è cambiata ancora: per non perdere lavoro non annullo. Correggila in Revisione, oppure dimmi la correzione.' };
    try {
      await action(jarvisDb(db), 'restoreDraftSnapshot', { id: draftId, revision: draft.revision, menu: JSON.parse(saved.menu_json), provenance: JSON.parse(saved.provenance_json || '[]') }, env);
    } catch (error) { return { text: `Non sono riuscito ad annullare: ${String(error?.message || 'errore').slice(0, 200)}` }; }
    await putSetting(db, 'draft_undo', 'null').catch(() => {});
    try {
      const key = editLogKey(draft.request_id); const log = JSON.parse(await setting(db, key) || '[]');
      if (Array.isArray(log) && log.length) { log.pop(); await putSetting(db, key, JSON.stringify(log)); }
    } catch { /* solo memoria */ }
    try { const q = JSON.parse(await setting(db, 'draft_translate') || 'null'); if (q?.draftId === draftId) await putSetting(db, 'draft_translate', 'null'); } catch {}
    return { text: 'Annullato: la bozza è tornata com’era prima della mia modifica.' };
  }
  /** Inglese delle voci aggiunte o cambiate a voce: lo prepara il giro dell'orologio. */
  async function translateAfterEdit(db, env) {
    let queued = null; try { queued = JSON.parse(await setting(db, 'draft_translate') || 'null'); } catch {}
    if (!queued?.draftId) return null;
    await putSetting(db, 'draft_translate', 'null');
    const draft = await getOne(db, "SELECT id,revision,status FROM drafts WHERE id=? AND status IN ('bozza','revisione','pronta_pr')", queued.draftId);
    if (!draft) return null;
    let undo = null; try { undo = JSON.parse(await setting(db, 'draft_undo') || 'null'); } catch {}
    let text;
    try {
      const out = (await action(jarvisDb(db), 'translateDraft', { id: draft.id, revision: draft.revision }, env)).result;
      if (undo?.draftId === draft.id && undo.revision === draft.revision) { const now2 = await getOne(db, 'SELECT revision FROM drafts WHERE id=?', draft.id); await putSetting(db, 'draft_undo', JSON.stringify({ ...undo, revision: now2.revision })); }
      text = `Inglese delle voci modificate pronto in bozza${out?.summary ? ` (${String(out.summary).slice(0, 120)})` : ''}. Resta una bozza automatica: la controlli tu.`;
    } catch (error) {
      if (/già l.inglese|niente da tradurre/i.test(String(error?.message))) return null;
      text = `Non sono riuscito a preparare l’inglese delle voci nuove (${String(error?.message || 'errore').slice(0, 120)}). Puoi farlo in Revisione con «Traduci».`;
    }
    const chat = await setting(db, 'telegram_chat_id');
    if (chat && telegramReady(env)) await sendTg(db, env, chat, text, null, deps.fetchImpl);
    return { text };
  }
  // «Jarvis, rileggi le foto»: rimette in coda tutti i file della pratica e li legge con le regole attuali.
  async function voiceReread(db, env, spokenVenue, utterance) {
    const open = await rows(db, "SELECT r.id,r.subject,c.name AS client_name FROM requests r LEFT JOIN clients c ON c.id=r.client_id WHERE r.status NOT IN ('completata','archiviata','chiusa') AND EXISTS (SELECT 1 FROM materials m WHERE m.request_id=r.id AND m.archived_at IS NULL AND m.processing_status IN ('letto_da_jarvis','non_leggibile','da_trascrivere') AND (m.mime='application/pdf' OR m.mime IN ('image/jpeg','image/png','image/webp'))) ORDER BY r.updated_at DESC LIMIT 10").catch(() => []);
    if (!open.length) return 'Non ci sono pratiche aperte con foto o PDF da rileggere.';
    let pick = null;
    const named = spokenVenue ? matchVenue(spokenVenue, open.map((r) => ({ id: r.id, name: r.client_name || r.subject || '', menu_id: '' }))) : { client: null, candidates: [] };
    if (named.client) pick = open.find((r) => r.id === named.client.id);
    if (!pick) { const said = String(utterance).toLowerCase(); const hit = open.filter((r) => r.client_name && said.includes(String(r.client_name).toLowerCase())); if (hit.length === 1) pick = hit[0]; }
    if (!pick) { let focus = null; try { focus = JSON.parse(await setting(db, 'tg_focus') || 'null'); } catch {} if (focus?.requestId && Date.now() - Date.parse(focus.at) < FOCUS_MINUTES * MINUTE) pick = open.find((r) => r.id === focus.requestId) || null; }
    if (!pick && open.length === 1) pick = open[0];
    if (!pick) return `Di quale pratica rileggo le foto? ${open.slice(0, 6).map((r) => `«${r.client_name || r.subject}»`).join(', ')}.`;
    let out;
    try { out = (await action(jarvisDb(db), 'rereadRequest', { requestId: pick.id }, env)).result; }
    catch (error) { return `Non sono riuscito a mettere in coda la rilettura: ${String(error?.message || 'errore').slice(0, 200)}`; }
    const untouched = out.draft && out.draft.status === 'bozza' && out.draft.revision === 1;
    const draft = !out.draft ? ' Quando ho finito preparo la bozza.' : untouched ? ' La bozza attuale, mai modificata, la rifaccio con le nuove letture.' : ' Hai già lavorato sulla bozza, quindi non la tocco: a lettura finita, in Revisione tocca «Rifai la bozza con tutti i materiali».';
    return `Rimetto in coda ${out.queued} file di «${pick.client_name || pick.subject}»: ne leggo uno al minuto e ti scrivo appena ho finito.${draft}`;
  }
  async function planForFocus(db, utterance, spokenVenue) {
    const plan = planFromText(utterance);
    if (!plan || String(utterance).split(/\s+/).length > 30) return null;
    if (/\b(?:cambia|aggiung|togli|rimuov|costa|prezzo|euro|€)/i.test(utterance)) return null;
    let focus = null;
    try { focus = JSON.parse(await setting(db, 'tg_focus') || 'null'); } catch {}
    if (!focus?.requestId || Date.now() - Date.parse(focus.at) >= FOCUS_MINUTES * MINUTE) return null;
    const request = await getOne(db, 'SELECT r.id,r.subject,r.plan,r.status,r.revision,r.kind,c.name AS client_name FROM requests r LEFT JOIN clients c ON c.id=r.client_id WHERE r.id=?', focus.requestId);
    if (!request || ['completata', 'archiviata', 'chiusa'].includes(request.status) || request.kind !== 'nuovo') return null;
    if (spokenVenue && !matchVenue(spokenVenue, [{ id: request.id, name: request.client_name || '', menu_id: '' }]).client) return null;
    const label = plan[0].toUpperCase() + plan.slice(1);
    if (request.plan === plan) return `Sì, la pratica «${request.subject}» è già sul piano ${label}.`;
    try {
      const subject = String(request.subject || '').replace(/^Nuovo menu (?:\(piano da definire\)|Standard|Annuale|Premium)/, `Nuovo menu ${label}`);
      await action(jarvisDb(db), 'updateRequest', { id: request.id, revision: request.revision, patch: { plan, category: `nuovo_${plan}`, subject } });
      return `Segnato, Riccardo: piano ${PLAN_LABEL[plan]} per la pratica «${subject}».`;
    } catch (error) {
      return `Non sono riuscito a segnare il piano: ${String(error?.message || 'errore').slice(0, 200)}`;
    }
  }

  // «Prepara la bozza» / «la bozza devi crearla per la chincaglieria»: vale per la pratica nominata (anche solo con una parte del nome)
  // o, senza nome, per quella in primo piano. Mai per un altro locale.
  const PREPARE_DRAFT = /\b(?:prepar\w*|cre[ai]\w*|gener\w*|fai|fammi|rifai|costruisc\w*)\b[^.?!]{0,40}\bbozza\b|\bbozza\b[^.?!]{0,30}\b(?:crear\w*|prepar\w*|gener\w*|far\w*)/i;
  async function voicePrepareDraft(db, env, utterance, spokenVenue) {
    const open = await rows(db, "SELECT r.id,r.subject,r.plan,r.kind,c.name AS client_name FROM requests r LEFT JOIN clients c ON c.id=r.client_id WHERE r.status NOT IN ('completata','archiviata','chiusa') AND r.kind='nuovo' ORDER BY r.created_at DESC LIMIT 20").catch(() => []);
    if (!open.length) return null;
    const plain = slugify(utterance);
    const named = open.map((r) => ({ id: r.id, name: r.client_name || '', menu_id: '' }));
    let request = null;
    if (spokenVenue) { const m = matchVenue(spokenVenue, named); if (m.client) request = open.find((r) => r.id === m.client.id); else if (m.candidates.length > 1) return `Ci sono più pratiche che corrispondono: ${m.candidates.map((c) => `«${c.name}»`).join(', ')}. Di quale preparo la bozza?`; }
    if (!request) {
      // Nome detto dentro la frase senza che il modello l'abbia isolato: parole distintive del cliente (almeno 6 lettere).
      const hit = open.filter((r) => slugify(r.client_name || '').split('-').some((w) => w.length >= 6 && plain.split('-').includes(w)));
      if (hit.length === 1) request = hit[0]; else if (hit.length > 1) return `Ci sono più pratiche che corrispondono: ${hit.map((r) => `«${r.client_name}»`).join(', ')}. Di quale preparo la bozza?`;
    }
    if (!request && !spokenVenue) {
      let focus = null; try { focus = JSON.parse(await setting(db, 'tg_focus') || 'null'); } catch {}
      if (focus?.requestId && Date.now() - Date.parse(focus.at) < FOCUS_MINUTES * MINUTE) request = open.find((r) => r.id === focus.requestId) || null;
      if (!request && open.length === 1) request = open[0];
    }
    if (!request) return spokenVenue ? null : `Per quale pratica preparo la bozza? Aperte: ${open.slice(0, 4).map((r) => `«${r.client_name || r.subject}»`).join(', ')}.`;
    const label = request.client_name || request.subject;
    await putSetting(db, 'tg_focus', JSON.stringify({ requestId: request.id, subject: request.subject || label, at: now() })).catch(() => {});
    const existing = await getOne(db, "SELECT id,status,revision FROM drafts WHERE request_id=? AND status IN ('bozza','revisione','pronta_pr')", request.id);
    if (existing) return `La bozza di «${label}» c’è già (versione ${existing.revision}): scrivimi «mostrami l’anteprima di ${label}» per vederla, oppure dimmi cosa correggere.`;
    const mats = await getOne(db, 'SELECT COUNT(*) AS n FROM materials WHERE request_id=? AND archived_at IS NULL', request.id);
    const read = await getOne(db, "SELECT COUNT(*) AS n FROM material_analyses a JOIN materials m ON m.id=a.material_id WHERE a.request_id=? AND m.archived_at IS NULL AND a.status IN ('complete','needs_review') AND length(a.source_text)>0", request.id);
    const unread = await getOne(db, "SELECT COUNT(*) AS n FROM materials m WHERE m.request_id=? AND m.archived_at IS NULL AND NOT EXISTS (SELECT 1 FROM material_analyses a WHERE a.material_id=m.id)", request.id);
    if (!(mats?.n > 0)) return `Per «${label}» non ho ancora nessun materiale (foto o PDF del menu): mandalo e preparo la bozza.`;
    if (unread?.n > 0) {
      await putSetting(db, 'draft_after_checks', JSON.stringify({ requestId: request.id, at: now() })).catch(() => {});
      return `Per «${label}» ho ancora ${unread.n} ${unread.n === 1 ? 'file' : 'file'} da leggere: preparo la bozza appena ho finito e ti scrivo.`;
    }
    if (!(read?.n > 0)) return `Per «${label}» non sono riuscito a leggere il materiale: rimandami le foto, più nitide, e riprovo.`;
    try {
      await action(jarvisDb(db), 'generateDraft', { requestId: request.id }, env);
      return `Bozza di «${label}» pronta, Riccardo, dalle ${read.n} ${read.n === 1 ? 'lettura' : 'letture'} del materiale. Scrivimi «mostrami l’anteprima di ${label}» per vederla: le voci dubbie restano da verificare e nulla è online.`;
    } catch (error) { return `Non sono riuscito a preparare la bozza di «${label}»: ${String(error?.message || 'errore').slice(0, 200)}`; }
  }

  // Nuova pratica a voce: cliente (esistente o nuovo) + pratica «nuovo menu». Le foto e i PDF che
  // Riccardo manda nell'ora successiva si collegano da soli a questa pratica.
  const FOCUS_MINUTES = 60;
  // ——— Controllo dopo la pubblicazione: dopo 6 ore, 2 giorni e 7 giorni Jarvis rilegge il menu online. Tace se va tutto bene ———
  const WATCH_AFTER_HOURS = [6, 48, 168];
  const PUBLIC_ORIGIN = 'https://renmenu.com';
  async function readPublic(slug) {
    const get = async (url, json) => {
      let response;
      try { response = await deps.fetchImpl(url, { redirect: 'manual', headers: json ? { Accept: 'application/json' } : {}, signal: AbortSignal.timeout(8000) }); }
      catch { return { ok: false, why: 'non raggiungibile' }; }
      if (response.status !== 200) return { ok: false, why: `risponde HTTP ${response.status}` };
      const body = await response.text().catch(() => '');
      return { ok: true, body };
    };
    const menuJson = await get(publicMenuJsonUrl(PUBLIC_ORIGIN, slug), true);
    const page = await get(publicMenuPageUrl(PUBLIC_ORIGIN, slug), false);
    let sha = null, id = null;
    if (menuJson.ok) { try { const parsed = JSON.parse(menuJson.body); id = parsed?.id ?? (isBlanchSlug(slug) && parsed?.name ? slug : null); sha = await sha256Hex(JSON.stringify(parsed)); } catch { menuJson.ok = false; menuJson.why = 'non è un JSON valido'; } }
    return { menuJson, page, sha, id };
  }
  async function watchRegister(db, mission, slug, name, url) {
    const seen = await readPublic(slug);
    const first = Date.now() + WATCH_AFTER_HOURS[0] * 3600_000;
    // Una nuova pubblicazione dello stesso menu sostituisce la sorveglianza precedente: il suo riferimento è il contenuto che
    // Riccardo ha appena pubblicato, non quello di prima (altrimenti ogni aggiornamento fa scattare un falso allarme).
    const older = await rows(db, "SELECT key,value FROM jarvis_settings WHERE key LIKE 'watch\\_%' ESCAPE '\\' AND key<>?", `watch_${mission.id}`).catch(() => []);
    for (const row of older) { let w = null; try { w = JSON.parse(row.value); } catch { /* ignorata */ } if (w?.slug === slug) await Promise.resolve().then(() => db.prepare('DELETE FROM jarvis_settings WHERE key=?').bind(row.key).run()).catch(() => null); }
    await putSetting(db, `watch_${mission.id}`, JSON.stringify({ requestId: mission.request_id, slug, name: String(name || slug).slice(0, 80), url, sha: seen.sha, step: 0, fails: 0, next: new Date(first).toISOString() }));
  }
  async function watchTick(db, env) {
    await checkOnlineMails(db, env).catch(() => null);
    const due = await rows(db, "SELECT key,value FROM jarvis_settings WHERE key LIKE 'watch\\_%' ESCAPE '\\' LIMIT 20").catch(() => []);
    const out = [];
    for (const row of due) {
      let watch; try { watch = JSON.parse(row.value); } catch { continue; }
      if (!watch?.next || Date.parse(watch.next) > Date.now()) continue;
      if (out.length >= 2) break;
      const seen = await readPublic(watch.slug);
      // Menu di prova tolti apposta dal sito: il controllo finisce senza avvisi.
      if (RETIRED_MENUS.has(watch.slug) && !seen.menuJson.ok) { await db.prepare('DELETE FROM jarvis_settings WHERE key=?').bind(row.key).run(); out.push({ watch: watch.slug, ok: true, retired: true }); continue; }
      const problems = [];
      if (!seen.menuJson.ok) problems.push(`il file del menu ${seen.menuJson.why}`);
      else if (seen.id !== watch.slug) problems.push('il file del menu non ha più l’identificativo giusto');
      else if (watch.sha && seen.sha !== watch.sha) problems.push('il contenuto del menu online è diverso da quello che ho pubblicato');
      if (!seen.page.ok) problems.push(`la pagina del menu (quella del QR) ${seen.page.why}`);
      if (problems.length) {
        const fails = (watch.fails || 0) + 1;
        if (fails >= 2) {
          await tell(db, env, { request_id: watch.requestId }, 'controllo dopo la pubblicazione', `Attenzione, Riccardo: controllando «${watch.name}» dopo la pubblicazione ho trovato un problema: ${problems.join('; ')}.\nPagina del QR: ${watch.url || publicMenuPageUrl(PUBLIC_ORIGIN, watch.slug)}\nNon tocco niente: dimmi tu come procedere.`, null, 'importante');
          await putSetting(db, row.key, JSON.stringify({ ...watch, fails: 0, next: new Date(Date.now() + 6 * 3600_000).toISOString() }));
        } else await putSetting(db, row.key, JSON.stringify({ ...watch, fails, next: new Date(Date.now() + 10 * 60_000).toISOString() }));
        out.push({ watch: watch.slug, ok: false });
        continue;
      }
      const step = (watch.step || 0) + 1;
      if (step >= WATCH_AFTER_HOURS.length) await db.prepare('DELETE FROM jarvis_settings WHERE key=?').bind(row.key).run();
      else await putSetting(db, row.key, JSON.stringify({ ...watch, sha: watch.sha || seen.sha, step, fails: 0, next: new Date(Date.now() + (WATCH_AFTER_HOURS[step] - WATCH_AFTER_HOURS[step - 1]) * 3600_000).toISOString() }));
      out.push({ watch: watch.slug, ok: true, last: step >= WATCH_AFTER_HOURS.length });
    }
    return out;
  }
  // ——— Sorveglianza continua dei menu dei clienti (vedi _lib/guard.js): ogni 15 minuti, avviso se non si aprono ———
  async function guardNames(db, slugs) {
    const found = await rows(db, "SELECT name,menu_id FROM clients WHERE menu_id IS NOT NULL AND menu_id<>''").catch(() => []);
    const names = {};
    for (const slug of slugs) names[slug] = found.find((c) => c.menu_id === slug)?.name || (isBlanchSlug(slug) ? 'Trattoria Blanch' : slug === 'bakaro' ? 'Al Bakaro' : slug);
    return names;
  }
  async function guardTick(db, env, { at = Date.now() } = {}) {
    // I menu di prova tolti dal sito non si sorvegliano più (sarebbero sempre «offline»).
    const list = parseGuardList(await setting(db, GUARD_KEY).catch(() => null)).filter((slug) => !RETIRED_MENUS.has(slug));
    const state = parseGuardState(await setting(db, GUARD_STATE_KEY).catch(() => null));
    const due = dueSlugs(list, state, at);
    if (!due.length) return [];
    const names = await guardNames(db, due);
    const out = [];
    for (const slug of due) {
      const seen = await readPublic(slug);
      const { entry, alert } = guardStep(state[slug], problemsOf(seen, slug), at);
      state[slug] = entry;
      if (alert) await tell(db, env, null, alert === 'su' ? 'menu di nuovo online' : 'menu non raggiungibile', guardAlertText(alert, names[slug], entry.why, publicMenuPageUrl(PUBLIC_ORIGIN, slug)), null, alert === 'su' ? 'normale' : 'importante');
      out.push({ slug, ok: !entry.fails, alert });
    }
    for (const slug of Object.keys(state)) if (!list.includes(slug)) delete state[slug];
    await putSetting(db, GUARD_STATE_KEY, JSON.stringify(state));
    return out;
  }
  // ——— Locali di prova con il menu già tolto dal sito: Jarvis li elenca, Riccardo conferma col pulsante, poi li cancella del tutto ———
  const TEST_CLEAN = /^\s*(?:jarvis[\s,!.]*)?(?:togli|cancella|elimina|rimuovi)\s+(?:tutti\s+)?(?:i\s+)?(?:locali|clienti)\s+di\s+prova\s*[.!]*$/i;
  const DEPUBLISH = /^\s*(?:jarvis[\s,!.]*)?(?:depubblica|togli\s+dal\s+sito|rimuovi\s+dal\s+sito|elimina\s+dal\s+sito)\s+(?:il\s+)?menu\b/i;
  async function depublishOffer(db, env, text) {
    const clients = await rows(db, 'SELECT id,name,menu_id,menu_url,internal_notes FROM clients ORDER BY updated_at DESC LIMIT 300').catch(() => []);
    const clues = await readClues(db, text);
    const found = clues.locales.length === 1 ? clients.find((c) => c.id === clues.locales[0].id) : null;
    const client = found || (clients.filter((c) => c.menu_id && isTestClient(c)).length === 1 && /\bprova\b/i.test(text) ? clients.find((c) => c.menu_id && isTestClient(c)) : null);
    if (!client) return { text: 'Di quale locale depubblico il menu, Riccardo? Dimmi il nome esatto.' };
    if (!client.menu_id) return { text: `«${client.name}» non ha un menu online da depubblicare.` };
    const online = await menuOnlineState(env, client);
    if (online === false) return { text: `Il menu di «${client.name}» risulta già depubblicato: il file non è più su main. Ora puoi eliminarmi la scheda cliente.`,
      buttons: [[`SÌ, elimina cliente «${String(client.name).slice(0, 32)}»`, `delc:${client.id}`], ['No, tienilo', 'delno:x']] };
    if (online === null) return { text: `Non riesco a verificare su GitHub lo stato del menu di «${client.name}»: per sicurezza non depubblico niente finché GitHub non risponde.` };
    const test = isTestClient(client);
    return { text: test
      ? `Depubblico il menu di prova di «${client.name}» (${client.menu_id})? Tolgo il file dal sito: il QR smetterà di mostrare il menu. Poi potrai eliminare anche la scheda cliente.`
      : `ATTENZIONE: «${client.name}» non risulta un locale di prova. Depubblicare il menu (${client.menu_id}) farà smettere di funzionare il suo QR. Confermi davvero?`,
      buttons: [[test ? 'SÌ, depubblica il menu di prova' : 'SÌ, depubblica cliente reale', `${test ? 'dep' : 'dep2'}:${client.id}`], ['No, tienilo online', 'depno:x']] };
  }
  async function runDepublish(db, env, clientId, strong = false) {
    const client = await getOne(db, 'SELECT id,name,menu_id,internal_notes FROM clients WHERE id=?', clientId);
    if (!client) return { text: 'Quel cliente non c’è più.' };
    if (!client.menu_id) return { text: `«${client.name}» non ha un menu online da depubblicare.` };
    if (!isTestClient(client) && !strong) return { text: `«${client.name}» non è un locale di prova: serve la conferma rafforzata.` };
    try {
      const out = (await action(jarvisDb(db), 'depublishMenu', { clientId: client.id, confirmation: 'DEPUBBLICA MENU', ...(strong ? { strongConfirmation: 'DEPUBBLICA CLIENTE REALE' } : {}) }, env)).result;
      return { text: `Fatto, Riccardo: menu di «${client.name}» depubblicato${out.pr?.number ? ` con PR #${out.pr.number}` : ''} e verificato assente su main. Il QR non mostra più il menu. Vuoi eliminare anche la scheda cliente e le sue pratiche chiuse?`,
        buttons: [[`SÌ, elimina tutto «${String(client.name).slice(0, 30)}»`, `dela:${client.id}`], ['No, tienila', 'delno:x']] };
    } catch (error) {
      return { text: `Non sono riuscito a depubblicare «${client.name}»: ${String(error?.message || 'errore').slice(0, 220)}` };
    }
  }
  async function testClients(db, env = null) {
    const all = await rows(db, "SELECT c.id,c.name,c.menu_id,c.menu_url,c.internal_notes,(SELECT COUNT(*) FROM requests r WHERE r.client_id=c.id) AS n FROM clients c ORDER BY c.name").catch(() => []);
    const out = [];
    for (const c of all) {
      if (!isTestClient(c)) continue;
      if (!c.menu_id || await menuOnlineState(env, c) === false) out.push(c);
    }
    return out;
  }
  async function testCleanOffer(db, env = null) {
    const list = await testClients(db, env);
    if (!list.length) return { text: 'Non ci sono più locali di prova da cancellare, Riccardo.' };
    const cases = list.reduce((t, c) => t + Number(c.n || 0), 0);
    return { text: `Locali di prova con il menu già tolto dal sito:\n${list.map((c) => `• ${c.name} (${c.n} ${Number(c.n) === 1 ? 'pratica' : 'pratiche'})`).join('\n')}\n\nVuoi che li cancelli del tutto, con ${cases} pratiche, bozze e file? Gli altri clienti restano. Non si può annullare.`,
      buttons: [[`SÌ, cancella ${list.length === 1 ? 'il locale' : `i ${list.length} locali`} di prova`, 'delt:all'], ['No, tienili', 'delno:x']] };
  }
  async function runTestClean(db, env) {
    const list = await testClients(db, env);
    if (!list.length) return { text: 'Non ci sono più locali di prova da cancellare.' };
    const done = [], kept = [];
    for (const client of list) {
      // RETIRED_MENUS elenca solo menu già tolti dal sito (file cancellati dal repository): il QR non porta più a niente.
      const requests = await rows(db, 'SELECT id FROM requests WHERE client_id=? ORDER BY created_at ASC', client.id).catch(() => []);
      let failed = null;
      for (const r of requests) {
        try { await action(jarvisDb(db), 'deleteRequest', { requestId: r.id, retired: true, confirmation: 'ELIMINA PRATICA' }, env); }
        catch (error) { failed = String(error?.message || 'errore').slice(0, 160); break; }
      }
      if (!failed && await getOne(db, 'SELECT id FROM clients WHERE id=?', client.id)) {
        try { await action(jarvisDb(db), 'deleteRequest', { clientId: client.id, retired: true, confirmation: 'ELIMINA PRATICA' }, env); }
        catch (error) { failed = String(error?.message || 'errore').slice(0, 160); }
      }
      if (failed) kept.push(`${client.name}: ${failed}`); else done.push(client.name);
    }
    if (done.length) for (const key of ['tg_focus', 'tg_checks', 'draft_undo', 'draft_translate']) await putSetting(db, key, 'null').catch(() => null);
    // Nel registro anche quello che non è andato, per capire il perché senza chiederlo a Riccardo.
    if (kept.length) await auditedBatch(jarvisDb(db), [], 'jarvis.test_clean', `Locali di prova non cancellati: ${kept.join('; ')}`.slice(0, 240), null).catch(() => null);
    return { text: `${done.length ? `Fatto, Riccardo: ho cancellato ${done.map((n) => `«${n}»`).join(', ')} con tutte le pratiche, le bozze e i file.` : 'Non ho cancellato niente.'}${kept.length ? `\nRestano: ${kept.join('; ')}.` : ''}` };
  }
  // «il numero di Trattoria Blanch è 333 1234567»: lo salva sulla scheda cliente (+39…), così i
  // messaggi WhatsApp da quel numero finiscono subito tra le pratiche del locale giusto.
  /** Numero WhatsApp sconosciuto: «è un locale» (wak) apre la pratica coi messaggi in attesa, «privato» (wap) lo ignora per sempre. */
  async function markContact(db, env, verb, waId, name = '', { hard = false } = {}) {
    const out = verb === 'wak' ? await approveSender(db, env, waId, { fetchImpl: deps.fetchImpl }) : await blockSender(db, waId, { hard });
    const who = out.name || name || `+${waId}`;
    if (!out.ok) return 'Numero non valido.';
    await auditedBatch(jarvisDb(db), [], 'jarvis.whatsapp_contact', `Numero WhatsApp segnato come ${verb === 'wak' ? 'locale' : 'privato'} da Riccardo.`, out.requestId || null).catch(() => {});
    // L'ultima decisione resta 30 minuti: «no, scusa, è un privato» subito dopo la corregge (contactTurn).
    await putSetting(db, 'wa_last_contact', JSON.stringify({ waId, name: who, verb: out.confirm && verb === 'wap' ? 'skip' : verb, requestId: out.requestId || null, at: now() })).catch(() => {});
    if (out.confirm) return verb === 'wap' ? `Va bene, non apro nessuna pratica per il messaggio di ${who}.`
      : `Fatto: ho aperto una pratica nuova con ${out.imported === 1 ? 'il messaggio' : `i ${out.imported} messaggi`} di ${who}.`;
    return verb === 'wap' ? `Va bene, ${who} è privato: i suoi messaggi restano solo sul tuo telefono e non te lo chiedo più.`
      : `Fatto: ${who} è un locale. ${out.imported ? `Ho aperto la pratica con ${out.imported === 1 ? 'il suo messaggio' : `i suoi ${out.imported} messaggi`}.` : 'I suoi prossimi messaggi diventano pratiche.'}`;
  }
  // La stessa decisione a parole (al telefono, su Telegram o nella Control Room): «è un privato, ignoralo», «è un locale».
  // Vale solo mentre c'è un numero in attesa già annunciato; altrimenti la frase segue la strada di sempre.
  async function contactTurn(db, env, text) {
    const verdict = contactVerdict(text);
    if (!verdict) return null;
    const hard = verdict === 'private' && saysReallyPrivate(text);
    const held = await heldSenders(db).catch(() => []);
    // Correzione a caldo: «è un locale» e subito dopo «no, è un privato» (telefonata del 20 ottobre). Il numero era
    // già uscito dall'attesa, quindi la seconda frase non trovava più niente e l'amico restava tra i locali.
    const last = await setting(db, 'wa_last_contact').then((raw) => { try { return JSON.parse(raw || 'null'); } catch { return null; } }).catch(() => null);
    const recent = last && Date.now() - Date.parse(last.at) < 30 * MINUTE;
    const named = recent && last.name && String(text).toLowerCase().includes(String(last.name).toLowerCase().split(/\s+/)[0]);
    const correcting = /\b(?:no|anzi|scusa|sbagliato|sbagliando|correggo|mi\s+sono\s+sbagliato|ho\s+sbagliato|volevo\s+dire)\b/i.test(String(text));
    if (recent && last.verb === 'wak' && verdict === 'private' && hard && (!held.length || named || (correcting && !held.some((h) => String(h.at) > String(last.at)))) && !held.some((h) => h.waId === last.waId)) {
      return { text: await undoVenue(db, env, last) };
    }
    if (!held.length) return null;
    // Frase lunga: deve parlare di quel contatto (numero, WhatsApp, il suo nome), non di altro che nomina «un amico».
    const line = String(text).toLowerCase();
    const aboutContact = /\b(?:numer[oi]|contatt[oi]|whatsapp|messaggi?o?|scritto|chiamat[oa])\b/.test(line) || held.some((h) => h.name && h.name.toLowerCase().split(/\s+/).some((w) => w.length >= 3 && line.includes(w)));
    if (line.length > 60 && !aboutContact) return null;
    const { contact, choices } = pickHeld(text, held);
    const verb = verdict === 'venue' ? 'wak' : 'wap';
    // «è il titolare di Osteria Codelli 23, associalo alla pratica»: il numero va sulla scheda di quel cliente, così il
    // messaggio in attesa e i prossimi finiscono tra le sue pratiche (non in un «Nuovo contatto WhatsApp»).
    if (contact && verb === 'wak') {
      const clients = await rows(db, 'SELECT id,name,menu_id,phone FROM clients').catch(() => []);
      const venue = namedClient(text, clients);
      if (venue) {
        const phone = `+${contact.waId}`;
        const other = clients.find((c) => c.id !== venue.id && c.phone && c.phone.replace(/\D/g, '') === contact.waId);
        if (other) return { text: `Il numero ${phone} è già sulla scheda di «${other.name}»: toglilo da lì nella Control Room, poi ridimmelo.` };
        if (venue.phone !== phone) {
          await auditedBatch(jarvisDb(db), [db.prepare('UPDATE clients SET phone=?,revision=revision+1,updated_at=? WHERE id=?').bind(phone, now(), venue.id)],
            'client.phone', `Telefono di «${venue.name}»: ${venue.phone ? `${venue.phone} → ` : ''}${phone} (numero WhatsApp di ${contact.name || 'un contatto'}, detto da Riccardo).`, null);
        }
        const done = await markContact(db, env, 'wak', contact.waId, contact.name);
        return { text: `Fatto: il numero ${phone}${contact.name ? ` (${contact.name})` : ''} ora è sulla scheda di «${venue.name}»${venue.phone && venue.phone !== phone ? ` (prima c'era ${venue.phone})` : ''}. ${done.replace(/^Fatto: [^.]*\.\s*/, '')}` };
      }
    }
    if (!contact) {
      const label = (h) => `${h.name || 'senza nome'} (+${h.waId})`;
      return { text: `Ho più numeri WhatsApp in attesa: ${choices.map(label).join(', ')}. Quale ${verdict === 'venue' ? 'è il locale' : 'è privato'}?`,
        buttons: choices.slice(0, 6).map((h) => [`${verdict === 'venue' ? 'Locale' : 'Privato'}: ${label(h)}`.slice(0, 60), `${verb}:${h.waId}`]) };
    }
    return { text: await markContact(db, env, verb, contact.waId, contact.name, { hard }) };
  }
  // «È un locale» detto per sbaglio: il numero diventa privato e la pratica appena aperta coi suoi messaggi
  // (ancora senza bozza) si cancella, così non resta un «Nuovo contatto WhatsApp» da eliminare a mano.
  async function undoVenue(db, env, last) {
    const stamp = now();
    await blockSender(db, last.waId, { hard: true });
    await auditedBatch(jarvisDb(db), [], 'jarvis.whatsapp_contact', 'Numero WhatsApp segnato come privato da Riccardo (correzione subito dopo «è un locale»).', null).catch(() => {});
    await putSetting(db, 'wa_last_contact', JSON.stringify({ ...last, verb: 'wap', at: stamp })).catch(() => {});
    let removed = false;
    if (last.requestId) {
      try {
        const request = await getOne(db, "SELECT id,status FROM requests WHERE id=? AND source_channel='whatsapp' AND status IN ('nuova','dati_da_confermare')", last.requestId);
        const drafts = request ? await getOne(db, 'SELECT COUNT(*) n FROM drafts WHERE request_id=?', request.id) : null;
        if (request && !drafts?.n) removed = (await deleteOne(db, env, { requestId: request.id })).ok;
      } catch { removed = false; }
    }
    const blocked = await senderStatus(db, last.waId) === 'blocked';
    return `${blocked ? `Corretto: ${last.name} è privato, i suoi messaggi restano solo sul tuo telefono` : `Corretto: niente pratica per ${last.name}`}${removed ? ' e ho tolto la pratica che avevo appena aperto' : ''}.`;
  }
  // Cliente nominato in una frase lunga («associalo alla pratica di Osteria Codelli 23»): tutte le parole distintive del nome.
  const GENERIC_NAME = new Set(['osteria', 'trattoria', 'ristorante', 'pizzeria', 'locanda', 'enoteca', 'birreria', 'agriturismo', 'caffe', 'bar', 'the', 'del', 'della', 'dei', 'alla', 'al']);
  function namedClient(text, clients) {
    const plain = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const hay = ` ${plain(text)} `;
    const hits = clients.filter((c) => {
      const words = plain(c.name).split(' ').filter((w) => w && !GENERIC_NAME.has(w) && (w.length >= 3 || /\d/.test(w)));
      return words.length && words.every((w) => hay.includes(` ${w} `));
    });
    return hits.length === 1 ? hits[0] : null;
  }
  async function clientPhoneTurn(db, text, env = {}) {
    const asked = parseClientPhone(text);
    if (!asked) return null;
    if (!asked.number) return `Dimmi il numero, per esempio: «il numero di ${asked.venue} è 333 1234567». Lo salvo sulla scheda del locale.`;
    const phone = normalizePhone(asked.number);
    if (!phone) return `«${asked.number}» non mi sembra un numero di telefono: scrivilo con tutte le cifre, per esempio 333 1234567.`;
    const clients = await rows(db, 'SELECT id,name,menu_id,phone FROM clients').catch(() => []);
    const { client, candidates } = matchVenue(asked.venue, clients.map((c) => ({ ...c, menu_id: c.menu_id || '' })));
    if (!client) return candidates?.length > 1 ? `Di quale locale? ${candidates.map((c) => c.name).join(', ')}.` : `Non trovo un cliente che si chiami «${asked.venue}».`;
    const other = clients.find((c) => c.id !== client.id && c.phone && c.phone.replace(/\D/g, '') === phone.slice(1));
    if (other) return `Il numero ${phone} è già sulla scheda di «${other.name}». Toglilo da lì nella Control Room prima di darlo a «${client.name}».`;
    const old = clients.find((c) => c.id === client.id)?.phone || null;
    if (old !== phone) {
      await auditedBatch(jarvisDb(db), [db.prepare('UPDATE clients SET phone=?,revision=revision+1,updated_at=? WHERE id=?').bind(phone, now(), client.id)],
        'client.phone', `Telefono di «${client.name}»: ${old ? `${old} → ` : ''}${phone} (detto da Riccardo).`, null);
    }
    // Messaggi WhatsApp di quel numero ancora in attesa («è un locale?»): ora sono del cliente.
    const waiting = (await heldSenders(db).catch(() => [])).find((h) => h.waId === phone.slice(1));
    const imported = waiting ? (await approveSender(db, env, waiting.waId, { fetchImpl: deps.fetchImpl }).catch(() => null))?.imported || 0 : 0;
    if (old === phone) return `«${client.name}» ha già il numero ${phone}.${imported ? ` Ho aggiunto alle sue pratiche ${imported === 1 ? 'il messaggio WhatsApp che aspettava' : `i ${imported} messaggi WhatsApp che aspettavano`}.` : ''}`;
    return `Fatto: il numero di «${client.name}» è ${phone}${old ? ` (prima era ${old})` : ''}. Quando scrive su WhatsApp da questo numero, Jarvis riconosce il locale e mette il messaggio tra le sue pratiche.${imported ? ` Ho già aggiunto ${imported === 1 ? 'il messaggio che aspettava' : `i ${imported} messaggi che aspettavano`}.` : ''}`;
  }
  const PRINT_ASK = /\b(?:men[uù]|carta)\s+(?:da\s+)?stamp(?:are|abile|a)\b|\bversione\s+(?:da\s+)?stamp(?:are|abile|a)\b|\bstampa(?:re)?\s+(?:il\s+)?men[uù]\b/i;
  async function printTurn(db, text) {
    const line = String(text || '').trim();
    if (!PRINT_ASK.test(line) || line.length > 160) return null;
    const clients = await rows(db, "SELECT id,name,menu_id FROM clients WHERE menu_id IS NOT NULL AND menu_id<>''").catch(() => []);
    const spoken = line.replace(PRINT_ASK, ' ').replace(/^\s*(?:jarvis[\s,!.]*)?(?:mandami|dammi|fammi|prepara(?:mi)?|voglio|mi\s+serve)?\s*(?:la|il|una|un)?\s*/i, '').replace(/^\s*(?:di|del|della|per|dal|dello)\s+/i, '').replace(/[?.!]+$/, '').trim();
    const { client, candidates } = spoken ? matchVenue(spoken, clients) : { client: null, candidates: [] };
    if (!client) return candidates?.length > 1 ? `Di quale locale? ${candidates.map((c) => c.name).join(', ')}.` : `Di quale locale vuoi il menu da stampare? Quelli online: ${clients.map((c) => c.name).slice(0, 12).join(', ') || 'nessuno'}.`;
    if (isBlanchSlug(client.menu_id)) return `Trattoria Blanch ha un menu in formato proprio: la versione da stampare non c’è ancora.`;
    return `Menu da stampare di «${client.name}» (A4, stessa grafica del menu online, con il QR in fondo):\n${PUBLIC_ORIGIN}/menu/stampa.html?m=${encodeURIComponent(client.menu_id)}\n\nAprilo, scegli lingua e una o due colonne, poi «Stampa o salva PDF». Si aggiorna da solo quando cambia il menu.`;
  }
  async function guardAdd(db, slug) {
    const list = parseGuardList(await setting(db, GUARD_KEY).catch(() => null));
    if (list.includes(slug)) return false;
    await putSetting(db, GUARD_KEY, JSON.stringify([...list, slug]));
    return true;
  }
  async function guardTurn(db, text) {
    const asked = parseGuard(text);
    if (!asked) return null;
    const list = parseGuardList(await setting(db, GUARD_KEY).catch(() => null));
    if (asked.kind === 'show') {
      const state = parseGuardState(await setting(db, GUARD_STATE_KEY).catch(() => null));
      const names = await guardNames(db, list);
      return guardListText(list.map((slug) => ({ name: names[slug], state: state[slug] })));
    }
    const clients = await rows(db, "SELECT id,name,menu_id FROM clients WHERE menu_id IS NOT NULL AND menu_id<>''").catch(() => []);
    const names = await guardNames(db, list);
    const pool = asked.kind === 'off' ? list.map((slug) => ({ id: slug, name: names[slug], menu_id: slug })) : clients;
    const { client, candidates } = matchVenue(asked.venue, pool);
    if (!client) return candidates?.length > 1 ? `Quale intendi? ${candidates.map((c) => c.name).join(', ')}.` : asked.kind === 'off' ? `«${asked.venue}» non è tra i menu che sorveglio. Scrivimi «sorveglianza» per vedere l’elenco.` : `Non trovo un locale con il menu online che si chiami «${asked.venue}».`;
    if (asked.kind === 'off') {
      await putSetting(db, GUARD_KEY, JSON.stringify(list.filter((slug) => slug !== client.menu_id)));
      return `Fatto: non controllo più il menu di «${client.name}». Se vuoi riprendere, scrivimi «sorveglia ${client.name}».`;
    }
    return (await guardAdd(db, client.menu_id)) ? `D’accordo: da ora controllo il menu di «${client.name}» ogni 15 minuti e ti avviso se non si apre.` : `Il menu di «${client.name}» lo sto già sorvegliando.`;
  }
  // ——— Giro mattutino con proposte (dopo il briefing delle 8) e solleciti: Jarvis propone, tu tocchi ———
  const DAY_MS = 86_400_000;
  const reminderDraft = (venue, approval) => ({
    subject: `Promemoria: anteprima del vostro menu digitale RenMenu · rif. ${approval.reference_code}`,
    body: ['Buongiorno,', '', `vi scrivo per sapere se avete avuto modo di guardare l’anteprima del menu digitale di ${venue}:`, approval.preview_url || '', '',
      'Se è tutto corretto, rispondete a questa email scrivendo «Approvo». Se qualcosa va cambiato, indicatelo nella risposta e prepariamo una nuova anteprima.', '', 'Grazie,', 'Riccardo · RenMenu', '', `Riferimento anteprima: ${approval.reference_code}`].join('\n')
  });
  /**
   * Le decisioni che aspettano Riccardo, ognuna con l'azione già pronta (un tocco): pubblicazioni in attesa del SÌ,
   * promemoria ai locali già scritti, pratiche ferme, bozze da affidare, risposte ai clienti preparate da Jarvis.
   * mark: solo il giro del mattino conta i promemoria proposti (così non li ripropone ogni giorno).
   */
  async function decisionItems(db, env, { mark = false } = {}) {
    const items = [];
    const safe = (sql, ...args) => Promise.resolve().then(() => rows(db, sql, ...args)).catch(() => []);
    const missionRows = await safe("SELECT m.id,m.status,m.note,m.request_id,m.draft_id,m.reminded_at,m.attempts,m.revision,m.step_started_at,d.menu_json,d.slug FROM jarvis_missions m JOIN drafts d ON d.id=m.draft_id WHERE m.status IN ('attesa_si','ferma','attesa_cliente')");
    const nameOf = (row) => { try { const nome = JSON.parse(row.menu_json).nome; return (typeof nome === 'string' ? nome : nome?.it) || row.slug; } catch { return row.slug; } };
    for (const m of missionRows.filter((x) => x.status === 'attesa_si')) {
      const approval = await Promise.resolve().then(() => getOne(db, 'SELECT snapshot_sha FROM publication_approvals WHERE draft_id=?', m.draft_id)).catch(() => null);
      const stale = approval?.snapshot_sha && approval.snapshot_sha !== await sha256Hex(m.menu_json);
      items.push(stale ? { kind: 'ferma', requestId: m.request_id, text: `«${nameOf(m)}»: la bozza è cambiata dopo l’anteprima, il SÌ non vale più. Guardala e riaffidamela.`, buttons: [['Mostrami la bozza', `peek:${m.draft_id}`], ['Affida a Jarvis', `affq:${m.draft_id}`]] }
        : { kind: 'pubblica', requestId: m.request_id, text: `«${nameOf(m)}» aspetta il tuo SÌ per la pubblicazione. Vuoi che pubblichi?`, buttons: [['SÌ, pubblica', `pub:${m.id}`], ['Non ancora', `no:${m.id}`]] });
    }
    for (const m of missionRows.filter((x) => x.status === 'attesa_cliente')) {
      const approval = await Promise.resolve().then(() => getOne(db, "SELECT * FROM publication_approvals WHERE draft_id=? AND status='anteprima_inviata' AND sent_at IS NOT NULL", m.draft_id)).catch(() => null);
      if (!approval) continue;
      const done = await Promise.resolve().then(() => getOne(db, "SELECT COUNT(*) AS n FROM jarvis_outbox WHERE mission_id=? AND status='inviata' AND subject LIKE 'Promemoria:%'", m.id)).catch(() => ({ n: 0 }));
      const anchor = Math.max(Date.parse(approval.sent_at) || 0, Date.parse(m.reminded_at || '') || 0);
      const wait = m.reminded_at ? 4 * DAY_MS : 3 * DAY_MS;
      if (Number(done?.n) >= 2 || m.attempts >= 3 || Date.now() - anchor < wait) continue;
      const mail = reminderDraft(nameOf(m), approval);
      const days = Math.floor((Date.now() - Date.parse(approval.sent_at)) / DAY_MS);
      if (mark) await db.prepare('UPDATE jarvis_missions SET attempts=attempts+1,reminded_at=?,updated_at=? WHERE id=? AND revision=?').bind(now(), now(), m.id, m.revision).run();
      items.push({ kind: 'promemoria', requestId: m.request_id, text: `«${nameOf(m)}» non ha risposto all’anteprima da ${days} giorni. Ti propongo questo promemoria, da ${senderName(env)}:\n\n«${mail.body.split('\n').slice(0, 6).join(' ').replace(/\s+/g, ' ')}»\n\nLo mando solo se tocchi il pulsante.`, buttons: [['Manda il promemoria', `soll:${m.id}`], ['Aspetto ancora', 'sollno:x']] });
    }
    for (const m of missionRows.filter((x) => x.status === 'ferma')) items.push({ kind: 'ferma', requestId: m.request_id, text: `«${nameOf(m)}» è ferma${m.note ? `: ${String(m.note).slice(0, 200)}` : ''}. Guardala e, se vuoi riprendere, riaffidamela.`, buttons: [['Mostrami la bozza', `peek:${m.draft_id}`], ['Affida a Jarvis', `affq:${m.draft_id}`]] });
    // Risposte ai locali che Jarvis ha già scritto e che aspettano solo «Manda».
    for (const row of await safe("SELECT key,value FROM jarvis_settings WHERE key LIKE 'reply\\_%' ESCAPE '\\' AND key NOT IN ('reply_enabled','reply_queue','reply_editing') ORDER BY updated_at DESC LIMIT 5")) {
      let saved = null; try { saved = JSON.parse(row.value || 'null'); } catch {}
      if (!saved?.text || !saved.id) continue;
      items.push({ kind: 'risposta', requestId: saved.id, ...replyShown(saved, `«${saved.name}» ha scritto: «${String(saved.message || '').slice(0, 200)}${String(saved.message || '').length > 200 ? '…' : ''}»\n\nTi propongo questa risposta`) });
    }
    const followed = new Set((await safe('SELECT request_id FROM jarvis_missions')).map((x) => x.request_id));
    for (const d of (await safe(OPEN_DRAFTS)).filter((x) => !followed.has(x.request_id))) {
      const idle = Math.floor((Date.now() - (Date.parse(d.updated_at || '') || Date.now())) / DAY_MS);
      items.push({ kind: 'bozza', key: `bozza:${d.id}`, requestId: d.request_id, text: `«${d.client_name || d.subject}»: la bozza è pronta da guardare${idle >= 2 ? ` da ${idle} giorni` : ''}. Se ti va bene, affidamela.`, buttons: [['Mostrami la bozza', `peek:${d.id}`], ['Affida a Jarvis', `affq:${d.id}`]] });
    }
    // Più le proposte di Jarvis che il giro non copre già (scadenze, richieste senza bozza…).
    const memory = await initiativeMemory(db);
    const covered = new Set(['si', 'ferma', 'bozza']);
    const ideas = activeInitiatives(await loadInitiatives(db).catch(() => []), memory).filter((i) => !covered.has(i.kind) && !recentlyProposed(memory, i.key)).slice(0, 2)
      .map((i) => ({ kind: 'idea', key: i.key, requestId: i.requestId || null, text: i.text, buttons: initiativeButtons(i) }));
    return { items, ideas, missionRows, memory };
  }
  /** Per la Control Room («Pronto per te» e briefing a voce): le stesse decisioni, senza toccare nulla. */
  async function readyItems(db, env) {
    const { items, ideas } = await decisionItems(db, env);
    return [...items.slice(0, 8), ...ideas];
  }
  async function morningProposals(db, env) {
    const chat = await setting(db, 'telegram_chat_id');
    if (!chat || !telegramReady(env)) return [];
    const { items, ideas, missionRows, memory } = await decisionItems(db, env, { mark: true });
    // Regola di Riccardo: i promemoria partono da soli, e lui riceve l'avviso.
    if (await habitOn(db, 'promemoria')) {
      for (const item of items.filter((i) => i.kind === 'promemoria')) {
        const id = String(item.buttons.find(([, data]) => data.startsWith('soll:'))?.[1] || '').slice(5);
        const out = id ? await runReminder(db, env, id).catch((error) => ({ text: `Promemoria non partito: ${String(error?.message || 'errore').slice(0, 160)}` })) : null;
        if (out) await sendTg(db, env, chat, `${out.text} (regola tua: i promemoria li mando io)`, null, deps.fetchImpl);
      }
      items.splice(0, items.length, ...items.filter((i) => i.kind !== 'promemoria'));
    }
    const sent = [...items.filter((i) => i.kind !== 'risposta').slice(0, 5), ...ideas];
    const total = items.filter((i) => i.kind !== 'risposta').length + ideas.length;
    for (const [i, item] of sent.entries()) await sendTg(db, env, chat, `${i === 0 ? `Da decidere stamattina (${sent.length}${total > sent.length ? ` di ${total}` : ''}):\n\n` : ''}${item.text}`, item.buttons, deps.fetchImpl, { stacked: true });
    // Chi è già passato stamattina non torna nel giro del pomeriggio.
    for (const m of missionRows) if (m.status === 'attesa_si' || m.status === 'ferma') { const key = `${m.status === 'attesa_si' ? 'si' : 'ferma'}:${m.id}`; memory[key] = { ...memory[key], last: now() }; }
    for (const item of sent) if (item.key) memory[item.key] = { ...memory[item.key], last: now() };
    await saveInitiativeMemory(db, memory);
    return sent;
  }
  async function runReminder(db, env, missionId) {
    const mission = await getOne(db, 'SELECT * FROM jarvis_missions WHERE id=?', missionId);
    if (!mission || mission.status !== 'attesa_cliente') return { text: 'Il promemoria non serve più: la pratica è cambiata.' };
    const approval = await getOne(db, "SELECT * FROM publication_approvals WHERE draft_id=? AND status='anteprima_inviata'", mission.draft_id);
    if (!approval) return { text: 'Il locale ha già risposto: non mando il promemoria.' };
    const last = await getOne(db, 'SELECT recipient FROM jarvis_outbox WHERE mission_id=? AND recipient NOT LIKE ? ORDER BY created_at DESC LIMIT 1', mission.id, 'telegram:%');
    const recipient = last?.recipient || (approval.recipient && !String(approval.recipient).startsWith('telegram:') ? approval.recipient : null);
    if (!recipient) return { text: 'Non ho l’indirizzo del locale: il promemoria non parte.' };
    const venue = await venueOf(db, mission), mail = reminderDraft(venue, approval), stamp = now(), code = referenceCode();
    await db.prepare("UPDATE jarvis_outbox SET status='annullata',updated_at=? WHERE mission_id=? AND status='in_coda'").bind(stamp, mission.id).run();
    await db.prepare("INSERT INTO jarvis_outbox (id,mission_id,request_id,approval_id,reference_code,recipient,subject,body,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,'in_coda',?,?)")
      .bind(uid(), mission.id, mission.request_id, approval.id, code, recipient, mail.subject, mail.body, stamp, stamp).run();
    const next = await move(db, mission, 'attesa_invio', `Promemoria ${code} in partenza da ${senderName(env)}.`);
    await trigger(db, env, next, code);
    return { text: `Fatto: il promemoria per «${venue}» è in coda e parte da ${senderName(env)} a minuti. Ti scrivo quando è inviato.` };
  }
  // ——— «Affido a Jarvis» da Telegram: riepilogo da confermare con un tocco (stessa conferma della Control Room) ———
  async function voiceEntrust(db, env, spokenVenue, clues, utterance) {
    const drafts = await openDrafts(db).catch(() => []);
    const target = await draftTarget(db, spokenVenue, clues, utterance).catch(() => null);
    if (target?.ask) return { text: target.ask };
    let draft = target?.draft || null;
    if (!draft && !spokenVenue && !clues.locales.length) {
      if (drafts.length === 1) draft = drafts[0];
      else return { text: drafts.length ? `Quale pratica affido? Ho queste bozze aperte:\n${drafts.map((d, i) => `${i + 1}. ${practiceLabel({ name: d.client_name || d.subject, kind: d.kind, status: d.request_status || d.status, createdAt: d.created_at, version: d.revision })}`).join('\n')}` : 'Non ho bozze da affidare, Riccardo.' };
    }
    if (!draft) return { text: `Non trovo una bozza aperta per «${spokenVenue || 'quel locale'}». Dimmi il nome esatto del locale.` };
    return entrustBrief(db, env, draft.id);
  }
  async function entrustBrief(db, env, draftId) {
    const draft = await getOne(db, 'SELECT d.id,d.request_id,d.status,d.revision,d.menu_json,d.checks_json,d.provenance_json,d.review_notes_json FROM drafts d WHERE d.id=?', draftId);
    if (!draft || !['bozza', 'revisione', 'pronta_pr'].includes(draft.status)) return { text: 'Quella bozza non è più aperta.' };
    const request = await getOne(db, 'SELECT r.id,r.plan,r.kind,r.subject,r.source_text,c.email AS client_email,c.name AS client_name FROM requests r JOIN clients c ON c.id=r.client_id WHERE r.id=?', draft.request_id);
    if (['completata', 'archiviata', 'chiusa'].includes(request?.status)) return { text: 'Questa pratica è chiusa: per modificare un menu online serve una pratica di aggiornamento.' };
    const mission = await Promise.resolve().then(() => getOne(db, 'SELECT status FROM jarvis_missions WHERE request_id=?', draft.request_id)).catch(() => null);
    if (mission && ACTIVE.includes(mission.status)) return { text: `Jarvis sta già seguendo «${request.client_name}» (stato: ${mission.status.replace(/_/g, ' ')}).` };
    if (request.kind === 'nuovo' && !ACTIVATION_BY_PLAN[request.plan]) return { text: `Il piano di «${request.client_name}» non è confermato: dimmi se è Standard, Annuale o Premium (da Control Room, scheda cliente) e poi riprovo.` };
    let menu, saved = {}; try { menu = JSON.parse(draft.menu_json); } catch { return { text: 'La bozza non si legge: aprila in Revisione.' }; }
    if (GENERIC_CLIENT.test(String(request.client_name || '').trim()) && typeof menu?.nome === 'string' && menu.nome.trim()) request.client_name = menu.nome.trim();
    try { saved = JSON.parse(draft.checks_json || '{}') || {}; } catch { saved = {}; }
    const note = 'Riepilogo su Telegram: prezzi, allergeni e lingue controllati da Riccardo.';
    // Premium: il tocco su questo riepilogo approva anche grafica, foto e schede che Riccardo vede nella bozza.
    const creativeByTap = request.plan === 'premium' && saved.creativeApproval !== true;
    const probe = { prices: true, allergens: true, languages: true, clientApproval: false, allergenOmissionConfirmed: true, fieldEvidence: { prices: note, allergens: note, languages: note },
      ...(saved.creativeApproval === true ? { creativeApproval: true, creativeApprovalEvidence: saved.creativeApprovalEvidence } : creativeByTap ? { creativeApproval: true, creativeApprovalEvidence: 'SÌ di Riccardo al riepilogo su Telegram' } : {}) };
    await putSetting(db, 'tg_focus', JSON.stringify({ requestId: request.id, subject: request.subject || request.client_name || '', at: now() })).catch(() => {});
    const { issues, missing } = reviewIssues(menu, probe, request.plan);
    const blockers = issues.filter((issue) => !/checklist contiene conferme/i.test(issue));
    const items = (menu.sezioni || []).reduce((t, section) => t + (section.voci || []).length, 0);
    const link = await peekUrl(db, env, draft.id);
    if (blockers.length) return { text: `Non posso ancora affidare «${request.client_name}»: ${blockers.slice(0, 3).join(' ')}\n\nGuarda la bozza: ${link}`, buttons: [['Mostrami la bozza', `peek:${draft.id}`]] };
    const manual = allExtras(request.source_text, menu).filter((entry) => entry.type === 'manuale');
    let reviewNotes = []; try { reviewNotes = JSON.parse(draft.review_notes_json || '[]'); } catch {}
    const manualNotes = (Array.isArray(reviewNotes) ? reviewNotes : []).filter((note) => ['manuale', 'da_verificare', 'dubbio'].includes(note?.kind));
    if (manual.length || manualNotes.length) {
      const rows = [...manual.map((entry) => entry.source), ...manualNotes.map((note) => note.text || note.source)].filter(Boolean).slice(0, 5);
      return { text: `Non affido ancora «${request.client_name}»: ci sono righe non applicate o da decidere a mano, quindi la bozza non è pronta.\n- ${rows.join('\n- ')}\n\nSistemale in Revisione e riaffidamela. Guarda la bozza: ${link}`, buttons: [['Mostrami la bozza', `peek:${draft.id}`]] };
    }
    const extras = allExtras(request.source_text, menu).filter((entry) => !entry.legend && entry.type !== 'manuale');
    let english = 0, others = ''; try { const prov = JSON.parse(draft.provenance_json || '[]'); english = prov.filter((entry) => String(entry.path).endsWith('.en')).length;
      others = Object.entries({ de: 'tedesco', sl: 'sloveno', fr: 'francese', es: 'spagnolo' }).filter(([code]) => (menu.lingue || []).includes(code)).map(([code, name]) => `${name} (${prov.filter((entry) => String(entry.path).endsWith(`.${code}`)).length} testi)`).join(', '); } catch {}
    const lines = [`Riepilogo per affidare «${request.client_name}» (versione ${draft.revision}, ${items} voci).`, '',
      'Con il tuo tocco confermi di aver controllato prezzi, allergeni e lingue:',
      `- Prezzi: ${items - missing.pricesMissing.length} voci su ${items} hanno il prezzo.`,
      `- Allergeni: ${missing.allergensMissing.length ? `${missing.allergensMissing.length} voci non ne indicano: restano senza, non li invento.` : 'tutte le voci li indicano.'}`,
      `- Lingue: ${english ? `${english} testi in inglese tradotti da me (bozza, da verificare).` : 'nessuna traduzione automatica da verificare.'}${others ? ` Altre lingue tradotte da me: ${others}.` : ''}`];
    if (creativeByTap) lines.push(`- Premium: approvi anche la grafica («${DIREZIONI[menu.premium?.direzione]?.label || 'direzione scelta da me'}»), le foto e le schede che vedi nella bozza.`);
    if (extras.length) lines.push(`- Dati scritti dal locale non ancora nel menu: ${extras.slice(0, 5).map((entry) => (entry.type === 'coperto' ? `coperto € ${entry.value}` : `allergeni di ${entry.name}: ${entry.label}`)).join('; ')}.`);
    lines.push('', `Guarda la bozza: ${link}`, '', request.client_email ? `Poi preparo l'anteprima e la mando a ${request.client_email}.` : 'Il locale non ha email: l’anteprima la approvi tu qui su Telegram.', 'Pubblico solo dopo il tuo SÌ.');
    return { text: lines.join('\n'), buttons: [...(extras.length ? [['Sì, affida e inserisci i dati del locale', `aff:${draft.id}:${draft.revision}:x`], ['Sì, affida senza quei dati', `aff:${draft.id}:${draft.revision}:n`]] : [['Sì, affida a Jarvis', `aff:${draft.id}:${draft.revision}:n`]]), ['Non ancora', 'affno:x']] };
  }
  async function runEntrust(db, env, draftId, revision, mode) {
    const draft = await getOne(db, 'SELECT id,request_id,revision,status FROM drafts WHERE id=?', draftId);
    if (!draft) return { text: 'Quella bozza non esiste più.' };
    if (draft.revision !== revision) { const again = await entrustBrief(db, env, draftId); return { text: `La bozza è cambiata dopo il riepilogo che hai visto: non affido niente. Ecco quello aggiornato.\n\n${again.text}`, buttons: again.buttons }; }
    const request = await getOne(db, 'SELECT r.source_text,r.subject,c.email AS client_email,c.name AS client_name FROM requests r JOIN clients c ON c.id=r.client_id WHERE r.id=?', draft.request_id);
    let accept = [];
    if (mode === 'x') { try { accept = allExtras(request.source_text, JSON.parse((await getOne(db, 'SELECT menu_json FROM drafts WHERE id=?', draftId)).menu_json)).filter((entry) => !entry.legend && entry.type !== 'manuale').map((entry) => entry.id); } catch { accept = []; } }
    const creativeEvidence = `SÌ di Riccardo su Telegram il ${romeDate()} al riepilogo dell’anteprima (grafica, foto e schede viste nella bozza, versione ${revision}).`;
    try { await entrust(db, env, { draftId, revision, accept, confirmation: 'AFFIDO A JARVIS', creativeEvidence }); }
    catch (error) { return { text: `Non riesco ad affidarla: ${String(error?.message || 'errore').slice(0, 220)}` }; }
    return { text: `Fatto, Riccardo: «${request.client_name}» è affidata a Jarvis.${request.client_email ? ` Preparo l'anteprima per ${request.client_email} e ti scrivo quando risponde.` : ' Ti mando qui l’anteprima da approvare.'} Pubblico solo con il tuo SÌ.` };
  }
  // ——— «Elimina la pratica di X»: Jarvis propone, Riccardo conferma col pulsante, poi si cancella ———
  async function voiceDelete(db, env, spokenVenue, clues, utterance) {
    const open = await rows(db, "SELECT r.id,r.subject,r.status,r.updated_at,c.id AS client_id,c.name FROM requests r JOIN clients c ON c.id=r.client_id WHERE r.status<>'completata' ORDER BY r.updated_at DESC LIMIT 80").catch(() => []);
    const clients = (await rows(db, 'SELECT id,name,menu_id FROM clients ORDER BY updated_at DESC LIMIT 300').catch(() => [])).map((c) => ({ ...c, menu_id: c.menu_id || '' }));
    let ids = [];
    if (spokenVenue || clues.locales.length) {
      const named = spokenVenue ? matchVenue(spokenVenue, clients) : { client: null, candidates: [] };
      ids = named.client ? [named.client.id] : named.candidates.length ? named.candidates.map((c) => c.id) : [...new Set(clues.locales.map((c) => c.id))];
      if (!ids.length) return { text: `Non trovo un cliente che si chiami «${spokenVenue}». Dimmi il nome esatto del locale.` };
    } else {
      // Nessun locale detto: se le pratiche aperte sono di un solo cliente è quello, altrimenti un pulsante per cliente.
      const owners = [...new Map(open.map((r) => [r.client_id, { id: r.client_id, name: r.name, n: open.filter((o) => o.client_id === r.client_id).length }])).values()];
      if (owners.length === 1) ids = [owners[0].id];
      else if (!owners.length) return { text: 'Non ci sono pratiche aperte da eliminare, Riccardo.' };
      else return { text: `Di quale cliente elimino le pratiche? Toccalo qui sotto o scrivimi il nome.`, pending: { kind: 'delete' },
        buttons: [...owners.slice(0, 8).map((o) => [`${String(o.name).slice(0, 40)}${o.n > 1 ? ` (${o.n} pratiche)` : ''}`, `delq:${o.id}`]), ['Nessuna', 'delno:x']] };
    }
    if (ids.length > 1) return { text: `Ci sono più clienti simili: ${ids.map((id) => `«${clients.find((c) => c.id === id)?.name}»`).join(', ')}. Quale elimino?` };
    return deleteOffer(db, env, ids[0], utterance);
  }
  // «Passa il Tralcio a Premium»: Jarvis chiede conferma col pulsante, poi cambia il piano del locale e delle sue pratiche aperte.
  async function voicePlan(db, spokenVenue, clues, utterance) {
    const plan = planFromText(String(utterance || '').split('\n').at(-1)) || planFromText(utterance);
    const clients = (await rows(db, 'SELECT id,name,plan,menu_id FROM clients ORDER BY updated_at DESC LIMIT 300').catch(() => [])).map((c) => ({ ...c, menu_id: c.menu_id || '' }));
    const named = spokenVenue ? matchVenue(spokenVenue, clients) : { client: null, candidates: [] };
    const client = named.client || (clues.locales.length === 1 ? clients.find((c) => c.id === clues.locales[0].id) : null);
    if (!client) return { text: spokenVenue ? `Non trovo un locale che si chiami «${spokenVenue}». Dimmi il nome esatto.` : 'Di quale locale cambio il piano?' };
    if (!plan) return { text: `A quale piano passo «${client.name}»: Standard, Annuale o Premium?` };
    if (client.plan === plan) return { text: `«${client.name}» è già sul piano ${PLAN_LABEL[plan].split(' (')[0].split(',')[0]}.` };
    const from = PLAN_LABEL[client.plan] ? ` da ${PLAN_LABEL[client.plan].split(' (')[0].split(',')[0]}` : '';
    return { text: `Cambio il piano di «${client.name}»${from} a ${PLAN_LABEL[plan]}? Vale per la scheda del locale e per le sue pratiche aperte; il menu già online non cambia finché non pubblichi.`,
      buttons: [['SÌ, cambia piano', `pia:${client.id}:${plan}`], ['No', 'piano:x']] };
  }
  async function runPlan(db, clientId, plan) {
    if (!PLAN_LABEL[plan]) return { text: 'Piano non valido.' };
    const client = await getOne(db, 'SELECT id,name,plan FROM clients WHERE id=?', clientId);
    if (!client) return { text: 'Quel locale non c’è più.' };
    const stamp = now();
    await auditedBatch(jarvisDb(db), [
      db.prepare('UPDATE clients SET plan=?,revision=revision+1,updated_at=? WHERE id=?').bind(plan, stamp, client.id),
      db.prepare("UPDATE requests SET plan=?,revision=revision+1,updated_at=? WHERE client_id=? AND status NOT IN ('completata','archiviata','chiusa')").bind(plan, stamp, client.id)
    ], 'jarvis.plan_change', `Piano di «${String(client.name).slice(0, 80)}» cambiato da Riccardo: ${client.plan || 'da definire'} → ${plan}.`, null);
    return { text: `Fatto: «${client.name}» ora è sul piano ${PLAN_LABEL[plan]}.` };
  }
  const ALL_WORDS = /\b(tutt[aei]|entramb[aeio]|ambedue|tutte\s+e\s+due|tutti\s+e\s+due|tutte\s+e\s+tre|tutti\s+e\s+tre)\b/i;
  const ORDINALS = [/\b(prima|1)\b/i, /\b(seconda|2)\b/i, /\b(terza|3)\b/i, /\b(quarta|4)\b/i];
  const TITLE_SKIP = new Set(['elimina', 'eliminala', 'eliminale', 'cancella', 'cancellala', 'cancellale', 'pratica', 'pratiche', 'quella', 'quelle', 'menu', 'nuovo', 'nuova', 'della', 'delle', 'per', 'con', 'jarvis']);
  // Pratiche aperte di un cliente: una sola → conferma; più d'una → le distingue con le parole del titolo,
  // «la prima/seconda», oppure «tutte/entrambe»; se resta il dubbio, un pulsante per pratica più «tutte».
  async function deleteOffer(db, env, clientId, utterance) {
    const client = await getOne(db, 'SELECT id,name,menu_id,menu_url,internal_notes FROM clients WHERE id=?', clientId);
    if (!client) return { text: 'Quel cliente non c’è più.' };
    const includeClosed = isTestClient(client) && await menuOnlineState(env, client) === false;
    const requests = await rows(db, "SELECT id,subject,status,created_at FROM requests WHERE client_id=? AND (status<>'completata' OR ?=1) ORDER BY created_at ASC", client.id, includeClosed ? 1 : 0).catch(() => []);
    const said = String(utterance || '').split('\n').at(-1);
    let chosen = requests;
    if (requests.length > 1 && !ALL_WORDS.test(said)) {
      const ordinal = ORDINALS.findIndex((rx) => rx.test(said));
      const words = plainText(said).split('-').filter((w) => w.length > 2 && !TITLE_SKIP.has(w) && !plainText(client.name).split('-').includes(w));
      const byTitle = words.length ? requests.filter((r) => words.every((w) => plainText(r.subject).includes(w))) : [];
      chosen = ordinal >= 0 && ordinal < requests.length ? [requests[ordinal]] : byTitle.length === 1 ? byTitle : null;
    }
    if (!chosen) {
      const when = (iso) => new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
      return { text: `«${client.name}» ha ${requests.length} pratiche aperte:\n${requests.map((r, i) => `${i + 1}. «${r.subject}» del ${when(r.created_at)}`).join('\n')}\n\nQuale elimino? Tocca un pulsante, oppure scrivimi «tutte» o «la prima». Non si può annullare.`,
        pending: { kind: 'delete', clientId: client.id },
        buttons: [...requests.slice(0, 6).map((r, i) => [`Elimina la ${i + 1}: «${String(r.subject).slice(0, 28)}» del ${when(r.created_at)}`, `del:${r.id}`]), [`Elimina tutte e ${requests.length}`, `dela:${client.id}`], ['Nessuna', 'delno:x']] };
    }
    if (chosen.length > 1) {
      const plans = await Promise.all(chosen.map((r) => deletionPlan(db, { getOne, rows }, { requestId: r.id, env })));
      const blocked = plans.filter((p) => !p.ok);
      const files = plans.reduce((t, p) => t + (p.ok ? p.materials.length : 0), 0);
      return { text: `Vuoi che elimini tutte le ${chosen.length} pratiche aperte di «${client.name}» (${chosen.map((r) => `«${r.subject}»`).join(', ')})?${files ? ` Cancello anche ${files} ${files === 1 ? 'file caricato' : 'file caricati'}.` : ''}${blocked.length ? ` ${blocked.length === 1 ? 'Una resta' : `${blocked.length} restano`}: ${blocked[0].blockers[0]}` : ''}\n\nNon si può annullare. Il registro delle azioni resta.`,
        buttons: [[`SÌ, elimina tutte e ${chosen.length}`, `dela:${client.id}`], ['No, tienile', 'delno:x']] };
    }
    const target = chosen[0] ? { requestId: chosen[0].id } : { clientId: client.id };
    const plan = await deletionPlan(db, { getOne, rows }, { ...target, env });
    const label = plan.request?.subject || `cliente «${client.name}»`;
    if (!plan.ok) return { text: `Non elimino «${label}»: ${plan.blockers[0]}` };
    const parts = [];
    if (plan.drafts.length) { let items = 0; try { items = (JSON.parse(plan.drafts[0].menu_json).sezioni || []).reduce((t, section) => t + (section.voci || []).length, 0); } catch {} parts.push(`la bozza (versione ${plan.drafts[0].revision}${items ? `, ${items} voci` : ''})`); }
    if (plan.materials.length) parts.push(`${plan.materials.length} ${plan.materials.length === 1 ? 'file caricato' : 'file caricati'}`);
    const clientLine = plan.deleteClient ? `Elimino anche il cliente «${client.name}»: non ha altre pratiche né un menu online.` : (plan.clientNote || '');
    return { text: `Vuoi che elimini «${label}»?${parts.length ? ` Cancello ${parts.join(' e ')}.` : ''} ${clientLine}\n\nNon si può annullare. Il registro delle azioni resta.`.replace(/ \n/g, '\n'),
      buttons: [['SÌ, elimina', `${plan.request ? 'del' : 'delc'}:${plan.request?.id || client.id}`], ['No, tienila', 'delno:x']] };
  }
  async function deleteOne(db, env, target) {
    const plan = await deletionPlan(db, { getOne, rows }, { ...target, env });
    const label = plan.request?.subject || `cliente «${plan.client?.name}»`;
    if (!plan.ok) return { ok: false, plan, label, why: plan.blockers[0] };
    try { await action(jarvisDb(db), 'deleteRequest', { ...target, confirmation: 'ELIMINA PRATICA' }, env); }
    catch (error) { return { ok: false, plan, label, why: String(error?.message || 'errore').slice(0, 200), failed: true }; }
    // Ricordi di lavoro che puntavano alla pratica eliminata.
    const mine = (key, test) => setting(db, key).then((raw) => { try { const v = JSON.parse(raw || 'null'); return v && test(v) ? putSetting(db, key, 'null') : null; } catch { return null; } }).catch(() => null);
    const draftIds = new Set(plan.drafts.map((d) => d.id));
    await mine('tg_focus', (v) => v.requestId === plan.request?.id);
    await mine('tg_checks', (v) => v.requestId === plan.request?.id);
    await mine('draft_undo', (v) => draftIds.has(v.draftId));
    await mine('draft_translate', (v) => draftIds.has(v.draftId));
    return { ok: true, plan, label };
  }
  async function runDelete(db, env, target) {
    const done = await deleteOne(db, env, target);
    if (!done.ok) return { text: done.failed ? `Non sono riuscito a eliminare «${done.label}»: ${done.why}` : `Non elimino: ${done.why}` };
    const { plan, label } = done;
    return { text: `Fatto, Riccardo: ho eliminato «${label}»${plan.deleteClient && plan.request ? ` e il cliente «${plan.client.name}»` : ''}, con ${plan.materials.length} file${plan.drafts.length ? ' e la bozza' : ''}.\n\nProssimo passo: vuoi aprire una nuova pratica? Dimmi il nome del locale.` };
  }
  // «Elimina tutte»: una pratica alla volta, con gli stessi controlli; l'ultima porta via anche il cliente se non resta altro.
  async function runDeleteAll(db, env, clientId) {
    const client = await getOne(db, 'SELECT id,name,menu_id,menu_url,internal_notes FROM clients WHERE id=?', clientId);
    if (!client) return { text: 'Quel cliente non c’è più: niente da eliminare.' };
    const includeClosed = isTestClient(client) && await menuOnlineState(env, client) === false;
    const open = await rows(db, "SELECT id FROM requests WHERE client_id=? AND (status<>'completata' OR ?=1) ORDER BY created_at ASC", clientId, includeClosed ? 1 : 0).catch(() => []);
    if (!open.length) {
      const done = await deleteOne(db, env, { clientId });
      return { text: done.ok ? `Fatto, Riccardo: ho eliminato il cliente «${client.name}».` : `Non elimino «${client.name}»: ${done.why}` };
    }
    const results = [];
    for (const r of open) results.push(await deleteOne(db, env, { requestId: r.id }));
    const ok = results.filter((r) => r.ok), kept = results.filter((r) => !r.ok);
    const files = ok.reduce((t, r) => t + r.plan.materials.length, 0);
    const gone = ok.some((r) => r.plan.deleteClient);
    return { text: `${ok.length ? `Fatto, Riccardo: ho eliminato ${ok.length === 1 ? 'la pratica' : `le ${ok.length} pratiche`} di «${client.name}»${files ? `, con ${files} file` : ''}${gone ? ', e anche il cliente' : ''}.` : `Non ho eliminato niente di «${client.name}».`}${kept.length ? ` ${kept.length === 1 ? 'Una resta' : `${kept.length} restano`}: ${kept[0].why}` : ''}` };
  }
  // ——— Punto della situazione: scritto da dati certi del database, mai inventato dal modello ———
  const MISSION_LABEL = { affidata: 'la sto preparando io', attesa_cliente: 'anteprima inviata, aspetto la risposta del locale', attesa_invio: 'anteprima in partenza', attesa_si: 'aspetta il tuo SÌ per pubblicare', ferma: 'ferma, serve il tuo intervento', pubblicazione: 'in pubblicazione', verifica: 'in verifica dopo la pubblicazione' };
  async function statusReport(db, env, cut = 'breve') {
    const safe = async (fn, fallback) => { try { return await fn(); } catch { return fallback; } };
    const stamp = new Date(), day = stamp.toISOString().slice(0, 10), weekAgo = new Date(stamp.getTime() - 7 * 24 * 3600_000).toISOString();
    const reqs = await safe(() => rows(db, "SELECT r.id,r.subject,r.status,r.plan,r.kind,r.created_at,r.updated_at,c.name AS client FROM requests r LEFT JOIN clients c ON c.id=r.client_id WHERE r.status NOT IN ('completata','archiviata','chiusa') ORDER BY r.updated_at DESC LIMIT 12"), []);
    const detail = [];
    // Poche interrogazioni raggruppate (il limite di richieste per messaggio è basso): missioni, bozze e file di tutte le pratiche aperte.
    const ids = new Set(reqs.map((r) => r.id));
    const firstBy = (list) => { const map = new Map(); for (const row of list) if (ids.has(row.request_id) && !map.has(row.request_id)) map.set(row.request_id, row); return map; };
    const missionOf = firstBy(await safe(() => rows(db, "SELECT id,request_id,status,note FROM jarvis_missions WHERE status NOT IN ('completata','annullata') ORDER BY updated_at DESC LIMIT 200"), []));
    const draftOf = firstBy(await safe(() => rows(db, 'SELECT id,request_id,status,revision FROM drafts ORDER BY created_at DESC LIMIT 300'), []));
    const fileRows = await safe(() => rows(db, 'SELECT request_id,processing_status AS st,COUNT(*) AS n FROM materials WHERE archived_at IS NULL GROUP BY request_id,processing_status'), []);
    const approvalRows = await safe(() => rows(db, 'SELECT request_id,snapshot_sha,reference_code FROM publication_approvals ORDER BY updated_at DESC'), []);
    const approvalOf = new Map(approvalRows.map((a) => [a.request_id, a.snapshot_sha]));
    const referenceOf = new Map(approvalRows.filter((a) => a.reference_code).map((a) => [a.request_id, a.reference_code]));
    for (const r of reqs) {
      const mission = missionOf.get(r.id) || null, draft = draftOf.get(r.id) || null;
      let stale = false;
      if (mission && ['attesa_si', 'attesa_cliente', 'attesa_invio'].includes(mission.status) && approvalOf.has(r.id)) {
        const current = await safe(() => getOne(db, 'SELECT menu_json FROM drafts WHERE request_id=? ORDER BY created_at DESC LIMIT 1', r.id), null);
        stale = !!current && approvalOf.get(r.id) !== await sha256Hex(current.menu_json);
      }
      const files = fileRows.filter((f) => f.request_id === r.id);
      const nFiles = files.reduce((t, f) => t + f.n, 0), toRead = files.filter((f) => f.st === 'da_trascrivere').reduce((t, f) => t + f.n, 0);
      let phrase;
      if (mission && stale) phrase = 'la bozza è stata modificata dopo l’anteprima: il SÌ non vale più, serve rivedere la checklist e rifare l’anteprima';
      else if (mission) phrase = `${MISSION_LABEL[mission.status] || mission.status}${mission.status === 'ferma' && mission.note ? ` (${mission.note})` : ''}`;
      else if (draft && ['bozza', 'revisione', 'pronta_pr'].includes(draft.status)) phrase = `bozza in revisione (versione ${draft.revision}), da controllare e confermare da te`;
      else if (toRead) phrase = `${toRead} file da leggere su ${nFiles}`;
      else if (nFiles) phrase = `${nFiles} file letti, bozza non ancora preparata`;
      else phrase = 'in attesa di foto o PDF del menu';
      detail.push({ name: r.client || r.subject, label: practiceLabel({ name: r.client || r.subject, kind: r.kind, status: mission?.status || r.status, createdAt: r.created_at, referenceCode: referenceOf.get(r.id), version: draft?.revision }), missionId: mission?.id, missionStatus: mission?.status, draftId: draft?.id, draftStatus: draft?.status, stale, toRead, nFiles, phrase, waitsYou: stale || mission?.status === 'attesa_si' || mission?.status === 'ferma' || (!mission && draft && ['bozza', 'revisione', 'pronta_pr'].includes(draft.status)), stuck: mission?.status === 'ferma' });
    }
    const nameCounts = detail.reduce((map, d) => map.set(d.name, (map.get(d.name) || 0) + 1), new Map());
    for (const d of detail) if (nameCounts.get(d.name) > 1) d.name = d.label;
    const quotaDay = day;
    let count = null; try { count = JSON.parse(await setting(db, 'reads_day') || 'null'); } catch {}
    let gem = null; try { const g = JSON.parse(await setting(db, 'gemini_day') || 'null'); if (g?.day === quotaDay) gem = g; } catch {}
    const failedReads = count?.day === quotaDay ? count.failed || 0 : 0, reads = count?.day === quotaDay ? count.n || 0 : 0;
    const queued = (await safe(() => getOne(db, "SELECT COUNT(*) AS n FROM materials WHERE processing_status='da_trascrivere' AND archived_at IS NULL"), null))?.n || 0;
    const problems = [];
    for (const d of detail.filter((x) => x.stuck)) problems.push(`«${d.name}» è ferma e aspetta un tuo intervento`);
    if (failedReads) problems.push(`${failedReads} ${failedReads === 1 ? 'lettura di foto non è riuscita' : 'letture di foto non sono riuscite'} oggi`);
    if (gem?.quota) problems.push('Google ha segnalato la quota esaurita, quindi leggo con i modelli di riserva');
    const waiting = detail.filter((d) => d.waitsYou);
    const word = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    // Proposta del passo successivo: una sola, la più utile, con un pulsante solo dove l'azione è sicura.
    const next = (() => {
      const stale = detail.find((d) => d.stale), ready = detail.find((d) => d.missionStatus === 'attesa_si' && !d.stale), stuck = detail.find((d) => d.stuck);
      const review = detail.find((d) => !d.missionStatus && ['bozza', 'revisione', 'pronta_pr'].includes(d.draftStatus));
      const photos = detail.find((d) => !d.missionStatus && !d.draftStatus && !d.nFiles), reading = detail.find((d) => d.toRead);
      if (stale) return { text: `la bozza di «${stale.name}» è cambiata dopo l’anteprima: guardala e riaffidamela, il riepilogo da confermare te lo faccio qui.`, buttons: stale.draftId ? [['Mostrami la bozza', `peek:${stale.draftId}`], ['Affida a Jarvis', `affq:${stale.draftId}`]] : null };
      if (ready) return { text: `«${ready.name}» è pronto: se vuoi pubblicarlo tocca SÌ, altrimenti «Non ancora».`, buttons: [['SÌ, pubblica', `pub:${ready.missionId}`], ['Non ancora', `no:${ready.missionId}`]] };
      if (stuck) return { text: `«${stuck.name}» è ferma: riaffidala dalla Control Room, oppure dimmi «elimina la pratica di ${stuck.name}».`, buttons: null };
      if (review) return { text: `guarda «${review.name}» e, se ti va bene, affidamela: il riepilogo da confermare te lo faccio qui.`, buttons: review.draftId ? [['Mostrami la bozza', `peek:${review.draftId}`], ['Affida a Jarvis', `affq:${review.draftId}`]] : null };
      if (photos) return { text: `mandami le foto o il PDF del menu di «${photos.name}».`, buttons: null };
      if (reading) return { text: `nessuno da parte tua: sto leggendo i file di «${reading.name}».`, buttons: null };
      return { text: 'vuoi aprire una nuova pratica? Dimmi il nome del locale.', buttons: null };
    })();
    const finish = (text) => ({ text: `${text}\n\nProssimo passo: ${next.text}`.slice(0, 3900), buttons: next.buttons });
    if (cut === 'buone_notizie') {
      const online = (await safe(() => getOne(db, "SELECT COUNT(*) AS n FROM clients WHERE menu_id IS NOT NULL AND menu_id<>''"), null))?.n || 0;
      const done = (await safe(() => getOne(db, "SELECT COUNT(*) AS n FROM requests WHERE status='completata' AND updated_at>=?", weekAgo), null))?.n || 0;
      const trial = (await safe(() => getOne(db, 'SELECT COUNT(*) AS n FROM clients WHERE trial_ends_at IS NOT NULL AND trial_ends_at>=?', day), null))?.n || 0;
      const ready = detail.filter((d) => d.phrase.startsWith('aspetta il tuo SÌ'));
      const good = [];
      if (online) good.push(`${word(online, 'menu è online', 'menu sono online')}`);
      if (done) good.push(`${word(done, 'pratica chiusa', 'pratiche chiuse')} negli ultimi sette giorni`);
      if (trial) good.push(`${word(trial, 'locale è in prova gratuita', 'locali sono in prova gratuita')}`);
      if (ready.length) good.push(`${ready.map((d) => `«${d.name}»`).join(' e ')} ${ready.length === 1 ? 'è pronto e aspetta' : 'sono pronti e aspettano'} solo il tuo SÌ`);
      if (reads && !failedReads) good.push(`le ${reads} letture di foto di oggi sono andate tutte a buon fine`);
      if (!problems.length) good.push('nessun problema in vista');
      return finish(good.length > 1 ? `Buone notizie, Riccardo: ${good.slice(0, 5).join('; ')}.` : `Notizie clamorose non ne ho, Riccardo, ma nemmeno guai: ${good[0] || 'tutto procede con calma'}.`);
    }
    if (cut === 'completo') {
      const lines = detail.map((d) => `- ${d.name}: ${d.phrase}`);
      const base = await statusText(db, env).catch(() => '');
      const dates = await safe(() => rows(db, 'SELECT name,trial_ends_at,renewal_at FROM clients WHERE (trial_ends_at IS NOT NULL AND trial_ends_at>=?) OR (renewal_at IS NOT NULL AND renewal_at>=?) ORDER BY COALESCE(trial_ends_at,renewal_at) LIMIT 6', day, day), []);
      const when = (iso) => new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'long' }).format(new Date(iso));
      const brief = dates.length ? `Prossime scadenze: ${dates.map((c) => `${c.name} (${c.trial_ends_at && c.trial_ends_at >= day ? `fine prova ${when(c.trial_ends_at)}` : `rinnovo ${when(c.renewal_at)}`})`).join('; ')}.` : 'Nessuna scadenza di prova o rinnovo in vista.';
      return finish([`Resoconto completo, Riccardo.`, '', reqs.length ? `Pratiche aperte (${reqs.length}):\n${lines.join('\n')}` : 'Non ci sono pratiche aperte.',
        waiting.length ? `\nAspettano te: ${waiting.map((d) => `«${d.name}»`).join(', ')}.` : '\nNon aspetto nulla da te per ora.',
        problems.length ? `\nDa tenere d’occhio: ${problems.join('; ')}.` : '\nProblemi: nessuno.', '', base, brief ? `\n${brief}` : ''].filter((x) => x !== undefined).join('\n').slice(0, 3500));
    }
    // breve
    const head = reqs.length ? `Hai ${word(reqs.length, 'pratica aperta', 'pratiche aperte')}: ${detail.slice(0, 4).map((d) => `«${d.name}» (${d.phrase})`).join('; ')}${detail.length > 4 ? ` e altre ${detail.length - 4}` : ''}.` : 'Non ci sono pratiche aperte.';
    const verdict = problems.length ? `Una cosa da guardare: ${problems.join('; ')}.` : waiting.length ? `Per il resto è tutto regolare: aspettano te ${waiting.map((d) => `«${d.name}»`).join(', ')}.` : 'Per il resto è tutto regolare, non aspetto nulla da te.';
    return finish(`${head} ${verdict}${queued ? ` File in coda di lettura: ${queued}.` : ''}`);
  }
  // ——— «Mostrami l’anteprima di X»: link di sola visione alla bozza (nessuna approvazione, nessuna pubblicazione) ———
  async function voiceShowPreview(db, env, spokenVenue, clues, utterance) {
    const drafts = await openDrafts(db).catch(() => []);
    const target = await draftTarget(db, spokenVenue, clues, utterance).catch(() => null);
    if (target?.ask) return { text: target.ask };
    let draft = target?.draft || null;
    if (!draft && !spokenVenue && !clues.locales.length) {
      if (drafts.length === 1) draft = drafts[0];
      else if (drafts.length > 1) return { text: `Di quale locale vuoi l’anteprima? Ho queste bozze aperte: ${drafts.map((d) => `«${d.client_name || d.subject}»`).join(', ')}.` };
      else return { text: 'Non ho bozze aperte da mostrarti, Riccardo. Se ti serve un menu già online, dimmi il nome del locale.' };
    }
    if (!draft) {
      const clients = await rows(db, "SELECT id,name,menu_id FROM clients WHERE menu_id IS NOT NULL AND menu_id<>''").catch(() => []);
      const { client } = pickLocale(spokenVenue, clues, clients);
      if (client) return { text: `«${client.name}» non ha bozze aperte, ma ha il menu online: ${publicMenuPageUrl('https://renmenu.com', client.menu_id)}` };
      return { text: `Non trovo una bozza né un menu online per «${spokenVenue || 'quel locale'}». Dimmi il nome esatto del locale.` };
    }
    return showDraft(db, env, draft);
  }
  // Link di sola lettura alla bozza (24 ore): niente approvazione, niente pubblicazione.
  async function peekUrl(db, env, draftId) {
    const code = `BZ-${[...crypto.getRandomValues(new Uint8Array(10))].map((b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('')}`;
    await Promise.resolve().then(() => db.prepare("DELETE FROM jarvis_settings WHERE key LIKE 'peek\\_%' ESCAPE '\\' AND updated_at < ?").bind(new Date(Date.now() - 2 * 24 * 3600_000).toISOString()).run()).catch(() => {});
    await putSetting(db, `peek_${code}`, JSON.stringify({ draftId, exp: new Date(Date.now() + 24 * 3600_000).toISOString() }));
    return `${String(env.JARVIS_ORIGIN || 'https://renmenu-jarvis-stage.pages.dev').replace(/\/+$/, '')}/jarvis-hook/bozza/${code}`;
  }
  async function showDraft(db, env, draft) {
    let menu; try { menu = JSON.parse(draft.menu_json); } catch { return { text: 'La bozza non si legge: aprila in Revisione.' }; }
    const link = await peekUrl(db, env, draft.id);
    const sections = (menu.sezioni || []).length, items = (menu.sezioni || []).reduce((t, s2) => t + (s2.voci || []).length, 0);
    const checks = await Promise.resolve().then(() => getOne(db, 'SELECT checks_json FROM drafts WHERE id=?', draft.id)).then((row) => { try { return JSON.parse(row?.checks_json || '{}') || {}; } catch { return {}; } }).catch(() => ({}));
    // Chi guarda la bozza ci sta lavorando: le frasi senza nome del locale («cappesante 18,50») valgono per questa pratica.
    if (draft.request_id) await putSetting(db, 'tg_focus', JSON.stringify({ requestId: draft.request_id, subject: draft.subject || draft.client_name || '', at: now() })).catch(() => {});
    const undecided = missingPriceNames(menu).slice(0, 3);
    const ask = undecided.length ? `\n\nMi serve una tua decisione: manca il prezzo di ${undecided.map((n) => `«${n.slice(0, 60)}»`).join(', ')} (il locale non lo ha deciso). Scrivimi o dettami il prezzo, per esempio «${undecided[0].split(/[\s,]+/)[0].toLowerCase()} 18,50», e lo inserisco: senza prezzo non posso procedere.` : '';
    return { text: `Ecco la bozza di «${draft.client_name || menu.nome || draft.subject}» (versione ${draft.revision}, ${items} voci in ${sections} sezioni):\n${link}\n\nÈ solo da guardare: non è pubblicata e non è stata inviata a nessuno. Il link vale 24 ore.${['prices', 'allergens', 'languages'].every((key) => checks[key]) ? '' : ' La checklist di revisione (prezzi, allergeni, lingue) non è ancora confermata.'}\n\nProssimo passo: se la bozza ti va bene, affidami la pratica: ti faccio il riepilogo da confermare qui, con un tocco.${ask}`, keep: false, buttons: [['Affida a Jarvis', `affq:${draft.id}`]] };
  }
  async function voiceCreate(db, utterance, spokenVenue, urgent = false) {
    const venue = String(spokenVenue || '').replace(/^[«"“']|[»"”']$/g, '').trim();
    if (!venue || !venueSaid(venue, utterance)) return 'Come si chiama il locale? Ripetimi il nome, per favore.';
    const plan = planFromText(utterance);
    const jarvis = jarvisDb(db);
    const clients = await rows(db, 'SELECT id,name,menu_id FROM clients');
    const { client: existing, candidates } = matchVenue(venue, clients.map((c) => ({ ...c, menu_id: c.menu_id || '' })));
    const exact = existing && (existing.name || '').toLowerCase().replace(/\s+/g, ' ').trim() === venue.toLowerCase().replace(/\s+/g, ' ').trim() ? existing : null;
    if (!exact && candidates.length) return `Esiste già un cliente simile: ${candidates.map((c) => `«${c.name}»`).join(', ')}. Se è lo stesso dimmi «nuova pratica per ${candidates[0].name}» con il nome esatto; se è un altro locale, dimmi il nome completo.`;
    if (exact?.menu_id) return `«${exact.name}» ha già un menu online: per cambiarlo dimmi direttamente le modifiche, per esempio «al ${exact.name} il frico costa 14».`;
    try {
      const clientId = exact ? exact.id : (await action(jarvis, 'createClient', { name: venue, internalNotes: 'Cliente creato da Jarvis su comando vocale di Riccardo.' })).result.id;
      const subject = `Nuovo menu ${plan ? plan[0].toUpperCase() + plan.slice(1) : '(piano da definire)'} · ${venue}`;
      const requestId = (await action(jarvis, 'createRequest', { clientId, subject, sourceChannel: 'altro', sourceText: `Locale: ${venue}`, kind: 'nuovo',
        ...(plan ? { category: `nuovo_${plan}`, plan } : { plan: 'da_definire' }), internalNotes: `${urgent ? 'URGENTE (Riccardo ha chiesto fretta). ' : ''}Pratica aperta da Jarvis su comando di Riccardo: in attesa di foto o PDF del menu.` })).result.id;
      await putSetting(db, 'tg_focus', JSON.stringify({ requestId, subject, at: now() }));
      return `Fatto, Riccardo. ${exact ? `Ho usato il cliente «${venue}» che avevamo già` : `Ho creato il cliente «${venue}»`} e aperto la pratica «${subject}»${plan ? '' : ': il piano lo decidiamo poi'}. ${urgent ? 'L’ho segnata come urgente. ' : ''}Mandami pure foto o PDF del menu nella prossima ora: li collego a questa pratica, li leggo e preparo la bozza${urgent ? ' appena arrivano, senza altri passaggi inutili' : ''}.`;
    } catch (error) {
      return `Non sono riuscito ad aprire la pratica: ${String(error?.message || 'errore').slice(0, 200)}`;
    }
  }

  // Modalità visita: cliente «prospect» + pratica Standard segnata come visita (vedi _lib/visit.js).
  // Le foto che arrivano dopo si collegano qui, si leggono subito e tornano come link dell'anteprima.
  async function startVisit(db, spokenVenue) {
    const venue = String(spokenVenue || '').trim();
    if (!venue || slugify(venue).length < 3) return { ok: false, text: 'Dimmi anche il nome del locale, per esempio «visita Bar Centrale», poi mandami le foto del menù.' };
    const clients = await rows(db, 'SELECT id,name,menu_id FROM clients');
    const exact = clients.find((c) => slugify(c.name || '') === slugify(venue)) || null;
    const online = exact?.menu_id ? exact : matchVenue(venue, clients.filter((c) => c.menu_id)).client;
    if (online) return { ok: false, text: `«${online.name}» ha già un menu online: niente visita da preparare. Per cambiarlo dimmi le modifiche, per esempio «al ${online.name} il frico costa 14».` };
    const jarvis = jarvisDb(db);
    try {
      if (exact) {
        const open = await rows(db, "SELECT id,subject FROM requests WHERE client_id=? AND status NOT IN ('completata','archiviata','chiusa') ORDER BY updated_at DESC", exact.id);
        for (const request of open) {
          if (!(await setting(db, visitKey(request.id)))) continue;
          await putSetting(db, 'tg_focus', JSON.stringify({ requestId: request.id, subject: request.subject, at: now() }));
          return { ok: true, requestId: request.id, text: `${visitStartText(exact.name, true)}${await agendaVisited(db, exact.name).catch(() => '')}` };
        }
      }
      const name = exact ? exact.name : venue;
      const clientId = exact ? exact.id : (await action(jarvis, 'createClient', { name, internalNotes: 'Locale da visita commerciale (prospect): non è ancora cliente. Niente va inviato o pubblicato senza Riccardo.' })).result.id;
      const subject = `Visita · ${name}`;
      const requestId = (await action(jarvis, 'createRequest', { clientId, subject, sourceChannel: 'altro', sourceText: `Locale: ${name}`, kind: 'nuovo', category: 'nuovo_standard', plan: 'standard',
        internalNotes: 'Visita commerciale di Riccardo: anteprima da mostrare al titolare. Non mandare niente al locale e non pubblicare.' })).result.id;
      await putSetting(db, visitKey(requestId), JSON.stringify({ venue: name, at: now() }));
      await putSetting(db, 'tg_focus', JSON.stringify({ requestId, subject, at: now() }));
      await auditedBatch(jarvis, [], 'jarvis.visit', `Modalità visita aperta per «${name}»: le foto si leggono subito e torna il link dell'anteprima.`, requestId).catch(() => {});
      return { ok: true, requestId, text: `${visitStartText(name)}${await agendaVisited(db, name).catch(() => '')}` };
    } catch (error) {
      return { ok: false, text: `Non sono riuscito ad aprire la visita: ${String(error?.message || 'errore').slice(0, 200)}` };
    }
  }
  // ——— Agenda delle visite (_lib/agenda.js): un promemoria per Riccardo, non scrive a nessun locale ———
  async function agendaTurn(db, text) {
    let wait = null; try { wait = JSON.parse(await setting(db, AGENDA_WAIT_KEY) || 'null'); } catch { wait = null; }
    let asked = parseAgenda(text);
    // «Devo visitare 8 locali» senza nomi: il messaggio dopo (entro mezz'ora) è l'elenco.
    if (!asked && wait?.at && Date.now() - Date.parse(wait.at) < AGENDA_WAIT_MS && !String(text).trim().startsWith('/')) { const names = splitNames(text); if ((names.length >= 2 || (names.length === 1 && wait.count === 1)) && !/\d+[,.]\d{2}|€/.test(text)) asked = { kind: 'create', names, count: wait.count || null }; }
    if (!asked) return null;
    const agenda = parseStored(await setting(db, AGENDA_KEY));
    const at = now();
    const save = async (value, summary) => {
      await putSetting(db, AGENDA_KEY, value ? JSON.stringify(value) : '');
      await auditedBatch(jarvisDb(db), [], 'jarvis.agenda', summary, null).catch(() => {});
    };
    if (asked.kind === 'create') {
      if (!asked.names.length) {
        await putSetting(db, AGENDA_WAIT_KEY, JSON.stringify({ count: asked.count, at }));
        return `Va bene${asked.count ? `, ${asked.count === 1 ? 'un locale' : `${asked.count} locali`}` : ''}. Dimmi i nomi, separati da virgole o uno per riga, e preparo l’agenda.`;
      }
      await putSetting(db, AGENDA_WAIT_KEY, '');
      const left = remaining(agenda).filter((i) => !asked.names.some((n) => findItem([i], n)));
      const fresh = newAgenda(asked.names, at);
      await save(fresh, `Agenda delle visite preparata: ${asked.names.length} locali.`);
      return `${createdText(fresh, asked.count)}${left.length ? `\n\nHo sostituito l’agenda di prima, dove restavano: ${left.map((i) => i.name).join(', ')}. Se vuoi tenerli dimmi «aggiungi all’agenda …».` : ''}`;
    }
    if (asked.kind === 'show') return agendaText(agenda);
    if (asked.kind === 'clear') { if (!agenda) return 'Non c’è nessuna agenda da cancellare.'; await save(null, 'Agenda delle visite cancellata da Riccardo.'); return 'Fatto, agenda cancellata: niente più promemoria delle visite. Quando vuoi, dettami la prossima.'; }
    if (asked.kind === 'add') {
      if (!asked.names.length) return 'Quale locale aggiungo all’agenda?';
      const target = agenda || newAgenda([], at);
      const added = addItems(target, asked.names, at);
      await save(target, `Agenda: aggiunti ${added.length} locali.`);
      return added.length ? `Aggiunto all’agenda: ${added.join(', ')}. Ora ne restano ${remaining(target).length} da visitare.` : 'Quei locali erano già nell’agenda.';
    }
    if (asked.kind === 'done') {
      if (!agenda) return null; // senza agenda «ho visitato …» resta una frase normale per la conversazione
      if (!asked.names.length) return 'Quale locale hai visitato?';
      const outcome = markDone(agenda, asked.names, asked.note, at);
      await save(agenda, `Agenda: visitati ${[...outcome.marked, ...outcome.extra].join(', ') || 'nessuno di nuovo'}.`);
      return doneText(agenda, outcome);
    }
    return null;
  }
  // «visita Bar Centrale» vale anche come visita fatta nell'agenda.
  async function agendaVisited(db, name) {
    const agenda = parseStored(await setting(db, AGENDA_KEY).catch(() => null));
    const item = agenda && findItem(agenda.items, name);
    if (!item || item.done_at) return '';
    markDone(agenda, [item.name], '', now());
    await putSetting(db, AGENDA_KEY, JSON.stringify(agenda)).catch(() => {});
    const left = remaining(agenda).length;
    return ` L’ho segnato come visitato nell’agenda (${left ? `ne ${left === 1 ? 'resta uno' : `restano ${left}`}` : 'era l’ultimo'}).`;
  }
  /** Promemoria delle visite: un giorno senza notizie, dalle 9 alle 20, al massimo uno al giorno. */
  async function agendaTick(db, env, { now: at = new Date() } = {}) {
    const agenda = parseStored(await setting(db, AGENDA_KEY));
    if (!agenda) return null;
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' }).format(at));
    if (!reminderDue(agenda, at, hour)) return null;
    agenda.last_reminder = at.toISOString();
    await putSetting(db, AGENDA_KEY, JSON.stringify(agenda));
    const text = reminderText(agenda);
    await ping(db, env, text);
    return text;
  }
  /** Link di sola visione (24 ore) alla bozza della pratica: per l'anteprima della visita. */
  async function visitLink(db, env, requestId) {
    const draft = await getOne(db, 'SELECT id FROM drafts WHERE request_id=? ORDER BY created_at DESC LIMIT 1', requestId);
    return draft ? peekUrl(db, env, draft.id) : null;
  }

  // Modifica a voce di un menu già online: pratica + bozza dal menu su main, con le sole parole di Riccardo.
  async function voiceUpdate(db, env, utterance, spokenVenue, clues = { locales: [], dishes: [] }) {
    const clients = await rows(db, "SELECT id,name,menu_id,plan FROM clients WHERE menu_id IS NOT NULL AND menu_id<>''");
    // Locale nominato ma senza menu online (per esempio una pratica nuova come «Bacaro Al Collio»): mai ripiegare
    // su un altro locale citato prima nella conversazione (16 ottobre: una domanda sul Bacaro era finita su Trattoria Blanch).
    if (spokenVenue && !matchVenue(spokenVenue, clients).client) {
      const all = await rows(db, 'SELECT id,name,menu_id,menu_url FROM clients').catch(() => []);
      const other = matchVenue(spokenVenue, all.map((c) => ({ ...c, menu_id: c.menu_id || '' }))).client;
      if (other && !other.menu_id && !other.menu_url) return `«${other.name}» non ha ancora un menu online: non ho aperto nessuna pratica di modifica. La sua richiesta la trovi tra le pratiche in Revisione.`;
    }
    const { client, candidates } = pickLocale(spokenVenue, clues, clients);
    if (client && spokenVenue && !matchVenue(spokenVenue, [client]).client && !candidates.length) return `Non trovo un locale con menu online che si chiami «${spokenVenue}». Su quale menu devo intervenire?`;
    if (client && /^nuovo contatto/i.test(client.name || '') && !(spokenVenue && matchVenue(spokenVenue, [client]).client)) return 'Su quale menu devo intervenire? Dimmi il nome del locale.';
    if (!client && spokenVenue) {
      // Locale con un menu in formato proprio (per esempio Trattoria Blanch): Jarvis lo conosce ma non può ancora modificarlo.
      const legacy = await rows(db, "SELECT id,name FROM clients WHERE (menu_id IS NULL OR menu_id='') AND menu_url IS NOT NULL AND menu_url<>''").catch(() => []);
      const own = matchVenue(spokenVenue, legacy.map((c) => ({ ...c, menu_id: '' }))).client;
      if (own) return `«${own.name}» ha un menu online in un formato proprio, che non è ancora collegato alla modifica di Jarvis: non ho cambiato niente e non ho aperto nessuna pratica. Per ora la modifica va fatta a mano nei file del locale.`;
    }
    if (!client) return candidates.length > 1 ? `Ho trovato più locali: ${candidates.map((c) => c.name).join(', ')}. Quale intendi?` : `${spokenVenue ? `Non trovo un locale con menu online che si chiami «${spokenVenue}».` : 'Non ho capito di quale locale si tratta.'} Su quale menu devo intervenire?`;
    const proposal = classifyRequest('Richiesta a voce', utterance);
    const category = ['prezzo', 'piatto', 'vini_cocktail', 'disponibilita'].includes(proposal.category) ? proposal.category : 'piatto';
    const jarvis = jarvisDb(db);
    let requestId;
    try {
      requestId = (await action(jarvis, 'createRequest', { clientId: client.id, subject: `Richiesta a voce · ${client.name}`, sourceText: utterance, sourceChannel: 'altro', category })).result.id;
      await action(jarvis, 'generateDraft', { requestId }, env);
    } catch (error) {
      // Nessun prezzo o piatto da cambiare (per esempio «i titoli delle sezioni sono in minuscolo»): la bozza parte identica al menu online e la frase si applica come correzione di bozza.
      if (/modifica precisa|Nessun piatto/i.test(String(error?.message || ''))) {
        try {
          await action(jarvis, 'generateDraft', { requestId, baseOnly: true }, env);
          await putSetting(db, 'tg_focus', JSON.stringify({ requestId, subject: `Richiesta a voce · ${client.name}`, at: now() }));
          const base = (await openDrafts(db)).find((d) => d.request_id === requestId);
          if (base) {
            const edited = await voiceEditDraft(db, env, utterance, base);
            return `Ho preparato la bozza di «${client.name}» partendo dal menu online. ${edited.text}`;
          }
        } catch (inner) { return `Ho aperto la pratica per «${client.name}», ma non ho preparato la bozza: ${String(inner?.message || 'errore').slice(0, 200)}`; }
      }
      return `Ho aperto la pratica per «${client.name}», ma non ho preparato la bozza: ${String(error?.message || 'errore').slice(0, 200)}`;
    }
    await putSetting(db, 'tg_focus', JSON.stringify({ requestId, subject: `Richiesta a voce · ${client.name}`, at: now() })).catch(() => {});
    const done = await getOne(db, "SELECT summary FROM audit_events WHERE request_id=? AND action='draft.generate' ORDER BY created_at DESC LIMIT 1", requestId);
    let todo = '';
    try { todo = notesSummary(JSON.parse((await getOne(db, 'SELECT review_notes_json AS n FROM drafts WHERE request_id=? ORDER BY created_at DESC LIMIT 1', requestId))?.n || '[]')); } catch {}
    return `Fatto. Ho preparato l’aggiornamento di «${client.name}» partendo dal menu online. ${done?.summary || ''} Lo trovi in Revisione: niente va online senza il tuo SÌ.${todo ? `\n\n${todo}` : ''}`;
  }

  // «Aggiungi le foto delle bottiglie a Blanch»: Jarvis cerca le bottiglie sui siti delle cantine (3 vini per giro, in
  // sottofondo), le mette sui vini giusti della bozza e alla fine manda il link. Online non cambia niente senza il SÌ.
  async function voiceBottles(db, env, utterance, spokenVenue, clues = { locales: [], dishes: [] }) {
    const clients = await rows(db, "SELECT id,name,menu_id,plan FROM clients WHERE menu_id IS NOT NULL AND menu_id<>''");
    const { client, candidates } = pickLocale(spokenVenue, clues, clients);
    let draft = null;
    if (!client) {
      // Nessun locale nominato: vale la pratica in primo piano.
      let focus = null; try { focus = JSON.parse(await setting(db, 'tg_focus') || 'null'); } catch {}
      if (focus?.requestId && Date.now() - Date.parse(focus.at) < FOCUS_MINUTES * MINUTE) draft = (await openDrafts(db)).find((d) => d.request_id === focus.requestId) || null;
      if (!draft) return { text: candidates.length > 1 ? `Ho trovato più locali: ${candidates.map((c) => c.name).join(', ')}. Di quale cerco le bottiglie?` : 'Di quale locale cerco le foto delle bottiglie?' };
    }
    const name = client?.name || draft.client_name || draft.subject;
    if (!draft) draft = (await openDrafts(db)).find((d) => d.client_id === client.id) || null;
    if (!draft) {
      // La bozza (dal menu online su GitHub) richiede tempo: Telegram non aspetta e ripete il messaggio. La prepara
      // il giro dell'orologio, che poi fa partire la ricerca; qui si risponde subito.
      if (!(await geminiFor(db, env))) return { text: 'Per cercare le bottiglie mi serve la chiave Gemini (Control Room → Lettura dei menu).' };
      const waiting = await rows(db, "SELECT r.id FROM requests r LEFT JOIN drafts d ON d.request_id=r.id WHERE r.client_id=? AND d.id IS NULL AND r.subject LIKE 'Foto delle bottiglie%' AND r.status NOT IN ('completata','archiviata','chiusa') ORDER BY r.created_at DESC LIMIT 1", client.id);
      let requestId = waiting[0]?.id;
      try {
        if (!requestId) requestId = (await action(jarvisDb(db), 'createRequest', { clientId: client.id, subject: `Foto delle bottiglie · ${client.name}`, sourceText: utterance, sourceChannel: 'altro', category: 'vini_cocktail' })).result.id;
      } catch (error) { return { text: `Non sono riuscito ad aprire la pratica di «${name}»: ${String(error?.message || 'errore').slice(0, 200)}` }; }
      let queue = {}; try { queue = JSON.parse(await setting(db, BOTTLE_QUEUE) || '{}') || {}; } catch { queue = {}; }
      queue[requestId] = { name, at: now(), tries: 0 };
      await putSetting(db, BOTTLE_QUEUE, JSON.stringify(queue));
      await putSetting(db, 'tg_focus', JSON.stringify({ requestId, subject: `Foto delle bottiglie · ${name}`, at: now() })).catch(() => {});
      return { text: `D’accordo. Preparo la bozza di «${name}» partendo dal menu online, poi cerco le foto delle bottiglie sui siti delle cantine, ${BOTTLES_PER_ROUND} vini alla volta, e le metto sui vini giusti. Con tanti vini ci vuole un po’: ti scrivo quando ho finito, con il link per guardarla. Online non cambia niente finché non pubblichi.` };
    }
    let menu; try { menu = JSON.parse(draft.menu_json); } catch { return { text: 'La bozza non si legge: aprila in Revisione.' }; }
    if (!menu.premium && !isBlanchSlug(draft.slug)) return { text: `Le foto delle bottiglie compaiono solo nei menu Premium (e nella carta dei vini di Trattoria Blanch): «${name}» non lo è, quindi non le cerco.` };
    if (!(await geminiFor(db, env))) return { text: 'Per cercare le bottiglie mi serve la chiave Gemini (Control Room → Lettura dei menu).' };
    const wines = winesWithoutPhoto(menu, [], isBlanchSlug(draft.slug) ? isBlanchBottleSection : null).length;
    await putSetting(db, 'tg_focus', JSON.stringify({ requestId: draft.request_id, subject: draft.subject || name, at: now() })).catch(() => {});
    if (!wines) return { text: `Tutti i vini di «${name}» hanno già la foto della bottiglia.`, buttons: [['Mostrami la bozza', `peek:${draft.id}`]] };
    // Una preparazione già in corso su questa bozza: si aggiunge alla fine, senza ripartire.
    const queued = parsePrep(await setting(db, PREP_KEY))[draft.id];
    if (queued) return { text: `Sto già lavorando sulla bozza di «${name}»: le bottiglie sono tra i passi. Ti scrivo quando ho finito.` };
    await enrollPrep({ get: setting, put: putSetting }, db, { draftId: draft.id, requestId: draft.request_id, plan: null, steps: ['bottiglie', 'foto', 'pronta'],
      maxRounds: Math.max(PREP_MAX_ROUNDS, Math.ceil(wines / BOTTLES_PER_ROUND) + 2), notifyOnly: true }, new Date(Date.now() - 10 * 60_000).toISOString());
    return { text: `D’accordo. Cerco le foto delle bottiglie dei ${wines} vini di «${name}» sui siti delle cantine, ${BOTTLES_PER_ROUND} alla volta, e le metto sui vini giusti della bozza. Con tanti vini ci vuole un po’: ti scrivo quando ho finito, con il link per guardarla. Le foto le controlli tu (Revisione → «Foto»); online non cambia niente finché non pubblichi.` };
  }

  // Foto o PDF mandati da Riccardo al bot: Jarvis chiede a quale pratica collegarli.
  const FILE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
  async function receiveTelegramFile(db, env, chat, message) {
    const photo = Array.isArray(message.photo) ? message.photo.filter((p) => !p.file_size || p.file_size <= 4_500_000).sort((a, b) => (b.width * b.height) - (a.width * a.height))[0] : null;
    const doc = message.document;
    const mime = photo ? 'image/jpeg' : String(doc?.mime_type || '');
    if (!photo && !FILE_TYPES.has(mime)) {
      await sendTg(db, env, chat, /heic|heif/i.test(mime) ? 'Questa foto è in formato HEIC: mandamela come foto normale (non come file), così Telegram la converte in JPG.' : 'Posso leggere foto (JPG, PNG, WebP) e PDF dei menu.', null, deps.fetchImpl);
      return;
    }
    // Foto con didascalia «visita Bar Centrale»: apre (o riprende) la visita e collega lì la foto.
    const visiting = parseVisit(message.caption);
    if (visiting) {
      const opened = await startVisit(db, visiting.venue);
      if (!opened.ok) { await sendTg(db, env, chat, opened.text, null, deps.fetchImpl); return; }
    }
    const fileId = photo ? photo.file_id : doc.file_id;
    const name = photo ? `foto-telegram-${now().slice(0, 16).replace(/[:T]/g, '-')}.jpg` : String(doc.file_name || 'menu.pdf').slice(0, 120);
    await putSetting(db, 'tg_pending_file', JSON.stringify({ fileId, mime, name, at: now() }));
    let focus = null;
    try { focus = JSON.parse(await setting(db, 'tg_focus') || 'null'); } catch {}
    if (focus?.requestId && Date.now() - Date.parse(focus.at) < FOCUS_MINUTES * MINUTE) {
      const outcome = await attachTelegramFile(db, env, focus.requestId);
      const visit = outcome.text.startsWith('Collegato') && await setting(db, visitKey(focus.requestId));
      await sendTg(db, env, chat, visit ? `Foto ricevuta per la visita a «${String(focus.subject || '').replace(/^Visita · /, '')}». La leggo subito: se ne hai altre mandale adesso, poi ti scrivo il link dell’anteprima.`
        : outcome.text.startsWith('Collegato') ? `${outcome.text} (è la pratica che mi hai appena fatto aprire).` : outcome.text, null, deps.fetchImpl);
      return;
    }
    const open = await rows(db, "SELECT id,subject FROM requests WHERE status NOT IN ('completata','archiviata','chiusa') ORDER BY updated_at DESC LIMIT 5");
    if (!open.length) { await sendTg(db, env, chat, 'Non ci sono pratiche aperte a cui collegare il file: crea prima la pratica nella Control Room.', null, deps.fetchImpl); return; }
    await sendTg(db, env, chat, `Ricevuto «${name}». A quale pratica lo collego? Poi lo leggo e ti dico cosa ho trovato.`,
      [...open.map((r) => [String(r.subject || r.id).slice(0, 48), `att:${r.id}`]), ['Nessuna, lascia stare', 'attno:x']], deps.fetchImpl, { stacked: true });
  }
  async function attachTelegramFile(db, env, requestId) {
    let pending = null;
    try { pending = JSON.parse(await setting(db, 'tg_pending_file') || 'null'); } catch {}
    if (!pending?.fileId || Date.now() - Date.parse(pending.at) > 30 * MINUTE) return { text: 'Il file non è più disponibile: mandamelo di nuovo.' };
    const request = await getOne(db, "SELECT id,subject,status FROM requests WHERE id=? AND status NOT IN ('completata','archiviata','chiusa')", requestId);
    if (!request) return { text: 'Pratica non trovata o chiusa.' };
    if (!env.BUCKET?.put) return { text: 'Archivio privato non configurato.' };
    const count = (await getOne(db, 'SELECT COUNT(*) AS n FROM materials WHERE request_id=?', request.id))?.n || 0;
    if (count >= 20) return { text: 'Questa pratica ha già 20 file: archiviane qualcuno nella Control Room.' };
    const file = await downloadTelegramFile(env, pending.fileId, deps.fetchImpl);
    if (!file?.bytes?.length) return { text: 'Non riesco a scaricare il file da Telegram: riprova.' };
    const id = uid(), key = `private/requests/${request.id}/${id}`;
    await env.BUCKET.put(key, file.bytes, { httpMetadata: { contentType: pending.mime } });
    try {
      await auditedBatch(jarvisDb(db), [db.prepare('INSERT INTO materials (id,request_id,r2_key,filename,mime,size,source,processing_status,text_preview,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
        .bind(id, request.id, key, pending.name, pending.mime, file.bytes.length, 'telegram', 'da_trascrivere', null, now())],
      'material.add', `File da Telegram collegato da Riccardo: ${pending.mime}, ${file.bytes.length} byte.`, request.id);
    } catch (error) { await env.BUCKET.delete(key); throw error; }
    await putSetting(db, 'tg_pending_file', '');
    return { text: `Collegato a «${String(request.subject || '').slice(0, 60)}». Lo leggo e ti scrivo tra circa un minuto.` };
  }

  // Briefing del mattino: una volta al giorno, lun–sab alle 8 (ora italiana).
  // ——— Jarvis propositivo: durante il giorno propone da solo una cosa ferma o in scadenza (initiative.js) ———
  async function initiativeMemory(db) {
    try { const memory = JSON.parse(await setting(db, 'ini_memory') || '{}'); return memory && typeof memory === 'object' ? memory : {}; } catch { return {}; }
  }
  async function saveInitiativeMemory(db, memory) {
    // Si tiene un mese di ricordi: basta per «lascia stare» (due settimane) e non cresce per sempre.
    const limit = Date.now() - 30 * DAY_MS;
    const kept = Object.fromEntries(Object.entries(memory).filter(([, v]) => [v?.last, v?.later, v?.mute].some((t) => (Date.parse(t || '') || 0) > limit)).slice(-200));
    await putSetting(db, 'ini_memory', JSON.stringify(kept));
  }
  const recentlyProposed = (memory, key) => Date.now() - (Date.parse(memory[key]?.last || '') || 0) < REPEAT_MS;
  const initiativeButtons = (item) => [...item.buttons, ['Più tardi', `ini:later:${item.key}`], ['Lascia stare', `ini:mute:${item.key}`]];
  /** Proposte attive in questo momento (per /idee, la Control Room e la situazione detta al telefono). */
  async function initiatives(db) {
    return activeInitiatives(await loadInitiatives(db).catch(() => []), await initiativeMemory(db));
  }
  // Dalle 11 alle 19, al massimo una volta all'ora e due volte al giorno, e mai mentre ne aspetta una.
  async function initiativeTick(db, env, { now: at = new Date() } = {}) {
    if ((await setting(db, 'ini_enabled')) === 'no') return null;
    const chat = await setting(db, 'telegram_chat_id');
    if (!chat || !telegramReady(env)) return null;
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' }).format(at));
    if (hour < 11 || hour >= 19) return null;
    if (Date.now() - (Date.parse(await setting(db, 'ini_last_run') || '') || 0) < 60 * MINUTE) return null;
    await putSetting(db, 'ini_last_run', now());
    const day = romeDay(at);
    let count = null; try { count = JSON.parse(await setting(db, 'ini_day') || 'null'); } catch { count = null; }
    const sentToday = count?.day === day ? count.n : 0;
    if (sentToday >= 2) return null;
    const memory = await initiativeMemory(db);
    const pending = Object.values(memory).some((v) => v?.pending && Date.now() - (Date.parse(v.last || '') || 0) < 3 * 3600_000);
    if (pending) return null;
    const pick = activeInitiatives(await loadInitiatives(db).catch(() => []), memory).find((i) => !recentlyProposed(memory, i.key));
    if (!pick) return null;
    await sendTg(db, env, chat, `Ti propongo una cosa, Riccardo. ${pick.text}`, initiativeButtons(pick), deps.fetchImpl, { stacked: true });
    memory[pick.key] = { ...memory[pick.key], last: now(), pending: true };
    await saveInitiativeMemory(db, memory);
    await putSetting(db, 'ini_day', JSON.stringify({ day, n: sentToday + 1 }));
    await recordEvent(db, 'jarvis.proposta', { detail: { tipo: pick.kind } }).catch(() => null);
    return pick;
  }
  async function answerInitiative(db, key, choice) {
    const memory = await initiativeMemory(db);
    const until = new Date(Date.now() + (choice === 'mute' ? MUTE_MS : LATER_MS)).toISOString();
    memory[key] = { ...memory[key], pending: false, ...(choice === 'mute' ? { mute: until } : { later: until }) };
    await saveInitiativeMemory(db, memory);
    return choice === 'mute' ? 'Va bene, lascio stare: non te lo ripropongo per due settimane.' : 'Va bene, te lo ripropongo domani.';
  }
  async function ideasText(db, chat, env) {
    const list = await initiatives(db);
    if (!list.length) { await sendTg(db, env, chat, 'Non vedo niente di fermo o in scadenza: per ora non ho proposte. Te le mando io quando serve, tra le 11 e le 19.', null, deps.fetchImpl); return; }
    const shown = list.slice(0, 5);
    const memory = await initiativeMemory(db);
    for (const [i, item] of shown.entries()) {
      await sendTg(db, env, chat, `${i === 0 ? `Ecco cosa ti propongo (${shown.length}${list.length > shown.length ? ` di ${list.length}` : ''}):\n\n` : ''}${item.text}`, initiativeButtons(item), deps.fetchImpl, { stacked: true });
      memory[item.key] = { ...memory[item.key], last: now() };
    }
    await saveInitiativeMemory(db, memory);
  }

  async function briefing(db, env, { force = false, now: at = new Date() } = {}) {
    const day = romeDay(at);
    // L'orologio passa di qui ogni minuto: il lunedì alle 8:15 parte anche la riflessione settimanale.
    if (!force) await reflect(db, env, { now: at }).catch(() => null);
    if (!force) {
      if (!briefingDue(at) || (await setting(db, 'last_briefing_day')) === day) return null;
      await putSetting(db, 'last_briefing_day', day);
    }
    const text = await buildBriefing(db, env, { now: at, fetchImpl: deps.fetchImpl });
    await tell(db, env, null, 'briefing', text);
    await morningProposals(db, env).catch(() => null);
    return text;
  }

  // Riflessione settimanale: Jarvis rilegge il diario e propone al massimo 3 migliorie (Fallo, Non ora, Mai).
  async function reflect(db, env, { force = false, now: at = new Date() } = {}) {
    const chat = await setting(db, 'telegram_chat_id');
    if (!chat || !telegramReady(env)) return null;
    const week = weekOf(at);
    if (!force) {
      if (!reflectionDue(at) || (await setting(db, 'last_reflection_week')) === week) return null;
      await putSetting(db, 'last_reflection_week', week);
    }
    const useClaude = Boolean(await claudeFor(db, env));
    const gemini = useClaude ? null : await geminiFor(db, env);
    if (!force && !useClaude && !gemini) return null;
    const [current, previous, past] = await Promise.all([buildDigest(db, { now: at }), buildDigest(db, { now: new Date(at.getTime() - 7 * 86_400_000) }), pastProposals(db, at)]);
    const answer = await askForProposals(env, { settimana: current, settimanaPrecedente: previous, propostePassate: past.map(({ kind, title, status, week: w }) => ({ tipo: kind, titolo: title, stato: status, settimana: w })) }, { fetchImpl: deps.fetchImpl, gemini, useClaude });
    if (answer.error) {
      await recordEvent(db, 'errore.riflessione', { detail: { errore: answer.error } });
      await sendTg(db, env, chat, `Non sono riuscito a preparare le proposte della settimana: ${answer.error}.`, null, deps.fetchImpl);
      return { error: answer.error };
    }
    const proposals = acceptProposals(answer.proposals, past, at);
    let saved = [];
    try { saved = await saveProposals(db, week, proposals, { model: answer.model, digest: current, now: at }); }
    catch (error) { if (/no such table/i.test(String(error?.message))) return null; throw error; }
    await auditedBatch(jarvisDb(db), [], 'jarvis.reflection', `Riflessione della settimana del ${week}: ${saved.length} proposte (${answer.model}).`, null).catch(() => {});
    if (!saved.length) { await sendTg(db, env, chat, 'Ho riletto il diario della settimana: nessuna miglioria con numeri abbastanza solidi da proporti. Scrivi /settimana per vedere i numeri.', null, deps.fetchImpl); return { proposals: [] }; }
    await sendTg(db, env, chat, `Ho riletto il diario della settimana e ho ${saved.length === 1 ? 'una proposta' : `${saved.length} proposte`} per migliorare il servizio. Rispondi con un tocco: Fallo, Non ora o Mai.`, null, deps.fetchImpl);
    for (const [i, p] of saved.entries()) await sendTg(db, env, chat, proposalText(p, i, saved.length), proposalButtons(p.id), deps.fetchImpl);
    return { proposals: saved };
  }

  // ——— Risposte pronte ai clienti (client-reply.js): Jarvis scrive, Riccardo manda con un tocco ———
  const REPLY_DELAY_MS = 2 * MINUTE;
  const REPLY_EDIT_MS = 15 * MINUTE;
  const SEND_WORDS = /^\W*(?:ok[\s,]*)?(?:manda(?:la)?|invia(?:la)?|spedisci(?:la)?|va bene,? manda(?:la)?)[\s!.]*$/i;
  const replyButtons = (id) => [['Manda', `rep:send:${id}`], ['Cambia', `rep:edit:${id}`], ['Non rispondere', `rep:skip:${id}`]];
  const replyShown = (saved, intro) => ({
    text: `${intro} per «${saved.name}» (${saved.channel === 'whatsapp' ? 'WhatsApp' : `email a ${saved.to}`}):\n\n${saved.text}\n\nParte solo se tocchi «Manda».`,
    buttons: replyButtons(saved.id)
  });
  async function loadReply(db, id) { try { return JSON.parse(await setting(db, `reply_${id}`) || 'null'); } catch { return null; } }
  async function queueReplies(db, requestIds) {
    if ((await setting(db, 'reply_enabled')) === 'no') return;
    let queue = {}; try { queue = JSON.parse(await setting(db, 'reply_queue') || '{}') || {}; } catch {}
    const due = new Date(Date.parse(now()) + REPLY_DELAY_MS).toISOString();
    for (const id of requestIds) queue[id] = due;
    await putSetting(db, 'reply_queue', JSON.stringify(queue));
  }
  /** I fatti della pratica per la risposta: stato, bozza, missione, materiale, link del menu, canale e destinatario. */
  async function replyContext(db, requestId) {
    const one = async (sql, ...args) => { try { return await getOne(db, sql, ...args); } catch { return null; } };
    const r = await one(`SELECT r.id,r.subject,r.status,r.source_channel,r.source_text,r.contact_info,COALESCE(r.menu_id,c.menu_id) AS menu_id,c.name AS client_name,c.email AS client_email,c.phone AS client_phone
      FROM requests r LEFT JOIN clients c ON c.id=r.client_id WHERE r.id=?`, requestId);
    if (!r) return null;
    const draft = await one('SELECT id,status,slug,menu_json FROM drafts WHERE request_id=? ORDER BY updated_at DESC LIMIT 1', requestId);
    const mission = await one('SELECT id,status FROM jarvis_missions WHERE request_id=? ORDER BY updated_at DESC LIMIT 1', requestId);
    const materials = (await one('SELECT COUNT(*) AS n FROM materials WHERE request_id=? AND archived_at IS NULL', requestId))?.n || 0;
    const last = await one('SELECT source,received_at FROM external_events WHERE request_id=? ORDER BY received_at DESC LIMIT 1', requestId);
    const channel = last?.source === 'whatsapp' || (!last && r.source_channel === 'whatsapp') ? 'whatsapp' : 'email';
    const contact = String(r.contact_info || '');
    const to = channel === 'whatsapp' ? (contact.replace(/[^\d]/g, '') || String(r.client_phone || '').replace(/[^\d]/g, ''))
      : (/@/.test(contact) ? contact.trim() : String(r.client_email || '').trim());
    const slug = r.menu_id || (['completata', 'verifica'].includes(mission?.status) ? draft?.slug : '');
    let venue = ''; try { venue = JSON.parse(draft?.menu_json || '{}').nome || ''; } catch {}
    const generic = /^(?:nuovo contatto|contatto whatsapp)/i.test(String(r.client_name || ''));
    return {
      requestId, channel, to, lastInboundAt: last?.received_at || null,
      clientName: (!generic && r.client_name) || venue || r.client_name || r.subject || 'il locale',
      message: lastMessage(r.source_text), subject: originalSubject(r.source_text),
      requestStatus: r.status, draftStatus: draft?.status || '', missionStatus: mission?.status || '', materials,
      menuUrl: slug ? publicMenuPageUrl(PUBLIC_ORIGIN, slug) : ''
    };
  }
  /** Prepara la risposta per una pratica e la propone su Telegram. Mai inviata da sola. */
  async function proposeReply(db, env, requestId) {
    const chat = await setting(db, 'telegram_chat_id');
    if (!chat || !telegramReady(env) || (await setting(db, 'reply_enabled')) === 'no') return null;
    const ctx = await replyContext(db, requestId);
    // Durante l'anteprima («Approvo» o correzioni) risponde già il giro delle approvazioni.
    if (!ctx || !ctx.to || !ctx.message || ctx.missionStatus === 'attesa_cliente') return null;
    if (['archiviata', 'chiusa'].includes(ctx.requestStatus)) return null;
    const draft = await draftClientReply({ gemini: await geminiFor(db, env), ai: env.AI }, ctx);
    if (!draft.text) return null;
    const saved = { id: requestId, name: ctx.clientName, channel: ctx.channel, to: ctx.to, subject: ctx.subject, lastInboundAt: ctx.lastInboundAt,
      message: ctx.message, text: draft.text, model: draft.model, at: now() };
    await putSetting(db, `reply_${requestId}`, JSON.stringify(saved));
    // Regola di Riccardo: la risposta parte da sola e lui riceve il testo mandato.
    if (await habitOn(db, 'risposta')) {
      const out = await answerReply(db, env, 'send', requestId);
      await sendTg(db, env, chat, out.ok ? `${out.text} (regola tua: rispondo io)\n\n«${saved.text}»` : `${out.text}`, out.ok ? null : replyButtons(requestId), deps.fetchImpl, { stacked: true });
      return saved;
    }
    const shown = replyShown(saved, `«${saved.name}» ha scritto: «${ctx.message.slice(0, 300)}${ctx.message.length > 300 ? '…' : ''}»\n\nTi propongo questa risposta`);
    await sendTg(db, env, chat, shown.text, shown.buttons, deps.fetchImpl, { stacked: true });
    return saved;
  }
  /** Dall'orologio: le risposte in coda il cui momento è arrivato (una per giro: il modello può metterci qualche secondo). */
  async function replyTick(db, env) {
    let queue = {}; try { queue = JSON.parse(await setting(db, 'reply_queue') || '{}') || {}; } catch {}
    const ready = Object.entries(queue).filter(([, due]) => Date.parse(due) <= Date.parse(now())).sort((a, b) => a[1].localeCompare(b[1]));
    if (!ready.length) return null;
    const [id] = ready[0];
    delete queue[id];
    await putSetting(db, 'reply_queue', JSON.stringify(queue));
    return proposeReply(db, env, id).catch(() => null);
  }
  async function sendReply(db, env, saved) {
    if (saved.channel === 'whatsapp') {
      return sendWhatsAppReply(env, { phoneNumberId: await setting(db, 'wa_phone_number_id'), to: saved.to, text: saved.text, lastInboundAt: saved.lastInboundAt, fetchImpl: deps.fetchImpl || ((...args) => fetch(...args)), now: Date.parse(now()) });
    }
    const config = clientMailConfig(env);
    if (!config.ok) return { ok: false, reason: config.reason };
    const subject = `Re: ${saved.subject || 'il vostro menu RenMenu'}`.replace(/^Re:\s*Re:/i, 'Re:');
    return sendClientMail({ env, to: saved.to, subject, text: saved.text, idempotencyKey: `renmenu-risposta-${saved.id}-${saved.at}`, fetchImpl: deps.fetchImpl });
  }
  /** Pulsanti della risposta: Manda, Cambia, Non rispondere. */
  async function answerReply(db, env, choice, id) {
    const saved = await loadReply(db, id);
    if (!saved?.text) return { text: 'Questa risposta non c’è più: o è già partita o ne ho preparata una più nuova.' };
    if (choice === 'skip') {
      await putSetting(db, `reply_${id}`, 'null');
      await putSetting(db, 'reply_editing', 'null');
      return { text: `Va bene, a «${saved.name}» non rispondo io.` };
    }
    if (choice === 'edit') {
      await putSetting(db, 'reply_editing', JSON.stringify({ id, until: new Date(Date.parse(now()) + REPLY_EDIT_MS).toISOString() }));
      return { text: 'Dimmi come cambiarla, a voce o scritto (per esempio «più breve» o «digli che passo venerdì»), oppure scrivi tu il testo intero tra virgolette e lo mando così.' };
    }
    const out = await sendReply(db, env, saved).catch((error) => ({ ok: false, reason: String(error?.message || 'errore') }));
    await putSetting(db, 'reply_editing', 'null');
    if (!out.ok) return { ok: false, text: `La risposta a «${saved.name}» non è partita: ${out.reason}.\n\nSe vuoi mandala tu, eccola da copiare:\n\n${saved.text}` };
    await putSetting(db, `reply_${id}`, 'null');
    await auditedBatch(jarvisDb(db), [], 'client.reply', `Risposta a ${saved.channel === 'whatsapp' ? 'WhatsApp' : 'email'} mandata da Riccardo con Jarvis.`, id).catch(() => {});
    await recordEvent(db, 'risposta.cliente', { requestId: id, detail: { channel: saved.channel } }).catch(() => {});
    return { ok: true, text: `Mandata a «${saved.name}» ${saved.channel === 'whatsapp' ? 'su WhatsApp' : `per email (${saved.to})`}.` };
  }
  /** Dopo «Cambia»: il prossimo messaggio di Riccardo (scritto o vocale) cambia la risposta. true se l'ha usato. */
  async function replyEditTurn(db, env, chat, said, spoken = false) {
    let editing = null; try { editing = JSON.parse(await setting(db, 'reply_editing') || 'null'); } catch {}
    if (!editing?.id || !(Date.parse(editing.until) > Date.parse(now())) || /^\//.test(said)) return false;
    const saved = await loadReply(db, editing.id);
    if (!saved?.text) { await putSetting(db, 'reply_editing', 'null'); return false; }
    if (SEND_WORDS.test(said)) {
      const out = await answerReply(db, env, 'send', editing.id);
      await sendTg(db, env, chat, out.text, null, deps.fetchImpl);
      return true;
    }
    const quoted = /^\s*[«"“]([\s\S]{5,})[»"”]\s*$/.exec(said);
    let text = quoted && !spoken ? quoted[1].trim() : '';
    if (!text) {
      await sendTg(db, env, chat, 'La riscrivo…', null, deps.fetchImpl);
      const ctx = await replyContext(db, editing.id);
      const draft = ctx ? await draftClientReply({ gemini: await geminiFor(db, env), ai: env.AI }, { ...ctx, channel: saved.channel }, { instruction: said, previous: saved.text }) : { text: '' };
      text = draft.text;
      if (!text) {
        await sendTg(db, env, chat, `Non sono riuscito a riscriverla senza inventare. Scrivimi tu il testo tra virgolette, oppure tieni questa:\n\n${saved.text}`, replyButtons(saved.id), deps.fetchImpl, { stacked: true });
        return true;
      }
    } else if (saved.channel === 'email' && !/RenMenu\s*$/.test(text)) text = `${text}\n\nRiccardo · RenMenu`;
    const next = { ...saved, text, at: now() };
    await putSetting(db, `reply_${saved.id}`, JSON.stringify(next));
    await putSetting(db, 'reply_editing', 'null');
    const shown = replyShown(next, spoken ? `«${said}»\n\nEcco la risposta cambiata` : 'Ecco la risposta cambiata');
    await sendTg(db, env, chat, shown.text, shown.buttons, deps.fetchImpl, { stacked: true });
    return true;
  }

  const notify = (db, env, requestId, subject, text, priority = 'normale') => tell(db, env, { request_id: requestId }, subject, text, null, priority);
  // Messaggi arrivati dai webhook (WhatsApp, Gmail): i webhook non chiamano nessuno, l'orologio li annuncia.
  // Alla prima esecuzione segna solo il punto di partenza, per non riversare su Telegram lo storico.
  async function announceExternal(db, env) {
    const seen = await setting(db, 'external_seen_at').catch(() => null);
    if (!seen) { await putSetting(db, 'external_seen_at', now()); return 0; }
    const fresh = await rows(db, `SELECT e.source,e.received_at,e.status,e.reason,r.id AS request_id,r.subject,r.source_text,c.name FROM external_events e
      LEFT JOIN requests r ON r.id=e.request_id LEFT JOIN clients c ON c.id=r.client_id
      WHERE e.received_at>? AND (e.status IN ('imported','needs_review') OR (e.status='ignored' AND e.reason LIKE 'voice_note:%')) ORDER BY e.received_at ASC LIMIT 20`, seen).catch(() => []);
    for (const event of fresh) {
      const from = event.source === 'whatsapp' ? 'WhatsApp' : 'Gmail';
      // Vocale o video: nessuna pratica, solo la richiesta di farsi mandare testo o foto (Riccardo, 16 ottobre).
      if (String(event.reason || '').startsWith('voice_note:')) {
        const waId = String(event.reason).slice(11);
        const client = await Promise.resolve().then(() => getOne(db, 'SELECT name FROM clients WHERE phone=? OR phone=? LIMIT 1', `+${waId}`, waId)).catch(() => null);
        await notify(db, env, null, 'vocale WhatsApp', `${client?.name ? `«${client.name}»` : `Il numero +${waId}`} ti ha mandato un vocale su WhatsApp. I vocali non li ascolto e non apro pratiche: chiedigli di scriverti la richiesta (prezzi, piatti da aggiungere o togliere) o di mandarti le foto del menu.`).catch(() => null);
        continue;
      }
      // Aggiunto a una pratica già aperta: si mostra solo l'ultimo messaggio, non tutta la pratica.
      const grouped = event.reason === 'grouped';
      const said = String(grouped ? String(event.source_text || '').split(/\n\n/).at(-1) : event.source_text || '').replace(/\s+/g, ' ').trim();
      if (grouped) {
        await notify(db, env, event.request_id || null, `messaggio ${from}`, `Nuovo messaggio ${from} da ${event.name || 'un contatto'}${said ? `: «${said.slice(0, 300)}${said.length > 300 ? '…' : ''}»` : ''}. L'ho aggiunto alla pratica già aperta «${String(event.subject || 'senza titolo').slice(0, 80)}», non ne ho aperta una nuova.`, 'importante').catch(() => null);
        continue;
      }
      if (String(event.reason || '').startsWith('reply_unlinked:')) {
        const issue = String(event.reason).slice('reply_unlinked:'.length);
        const why = issue === 'reply_sender_mismatch' ? 'il mittente non coincide col destinatario dell’anteprima'
          : issue === 'reply_not_expected' ? 'l’anteprima non è più in attesa di risposta'
          : 'il riferimento RM non corrisponde a nessuna anteprima';
        await notify(db, env, event.request_id || null, 'risposta non collegata', `Risposta a un’anteprima non collegata: ${why}. Non ho creato una nuova pratica e non rispondo al locale: leggila nell’email originale e decidila tu.`, 'importante').catch(() => null);
        continue;
      }
      await notify(db, env, event.request_id || null, `messaggio ${from}`, `Nuovo messaggio ${from} da ${event.name || 'un contatto nuovo'}${said ? `: «${said.slice(0, 300)}${said.length > 300 ? '…' : ''}»` : ' (non è un testo: guardalo nella Control Room)'}. L'ho messo tra le pratiche da verificare.`, 'importante').catch(() => null);
    }
    if (fresh.length) await putSetting(db, 'external_seen_at', fresh.at(-1).received_at);
    // Risposta pronta: si prepara qualche minuto dopo l'ultimo messaggio, così una raffica (foto + testo) ne fa una sola.
    const writers = [...new Set(fresh.filter((e) => !String(e.reason || '').startsWith('reply_unlinked:') && e.reason !== 'client_reply').map((e) => e.request_id).filter(Boolean))];
    if (writers.length) await queueReplies(db, writers).catch(() => null);
    // Numeri WhatsApp sconosciuti (coesistenza col numero personale): Riccardo dice se è un locale.
    const held = await takeUnannouncedHeld(db).catch(() => []);
    const chat = held.length ? await setting(db, 'telegram_chat_id') : null;
    for (const h of held) {
      if (!chat || !telegramReady(env)) break;
      if (h.confirm) {
        // Locale noto senza pratiche aperte: prima di aprirne una nuova chiede a Riccardo.
        const client = await Promise.resolve().then(() => getOne(db, 'SELECT name FROM clients WHERE phone=? OR phone=? LIMIT 1', `+${h.waId}`, h.waId)).catch(() => null);
        const venue = client?.name ? `«${client.name}»` : `${h.name || 'Un locale'} (+${h.waId})`;
        await sendTg(db, env, chat, `${venue} ti ha scritto su WhatsApp${h.preview ? `: «${h.preview}»` : ''}. Non ha pratiche aperte: ne apro una nuova?`,
          [['Sì, apri la pratica', `wak:${h.waId}`], ['No, lascia stare', `wap:${h.waId}`]], deps.fetchImpl, { stacked: true }).catch(() => null);
        await phoneAlert(db, env, chat, `${client?.name || h.name || 'Un locale'} ti ha scritto su WhatsApp e non ha pratiche aperte. Dimmi pure qui se apro una pratica nuova.`, `wa:${h.waId}`).catch(() => null);
        continue;
      }
      const who = `${h.name ? `${h.name} ` : ''}(+${h.waId})`;
      await sendTg(db, env, chat, `WhatsApp da un numero che non conosco: ${who}${h.preview ? `, «${h.preview}»` : ''}. È un locale? Se è una chat privata non apro niente e non te lo chiedo più.`,
        [['Sì, è un locale: apri la pratica', `wak:${h.waId}`], ['No, è privato: ignoralo', `wap:${h.waId}`]], deps.fetchImpl, { stacked: true }).catch(() => null);
      // Niente telefonata per i numeri sconosciuti: quasi sempre sono amici (7 chiamate su 9 dal 16 al 22 ottobre).
      // Basta Telegram coi pulsanti (scelta di Riccardo, 22 ottobre); per i locali noti resta la chiamata qui sopra.
    }
    return fresh.length + held.length;
  }
  // Un guasto che si ripete (orologio, email in arrivo) avvisa una volta ogni `minutes`, non a ogni minuto.
  async function alertOnce(db, env, key, subject, text, { minutes = 60, priority = 'importante' } = {}) {
    await recordEvent(db, `errore.${key}`, { detail: { text: String(text).slice(0, 300) } });
    const last = Date.parse(await setting(db, `alert_${key}`).catch(() => null) || '');
    if (Number.isFinite(last) && Date.now() - last < minutes * MINUTE) return false;
    await putSetting(db, `alert_${key}`, now());
    await tell(db, env, null, subject, text, null, priority);
    return true;
  }
  /** Bozza in coda dopo i dubbi: la prepara il giro dell'orologio. */
  async function draftAfterChecks(db, env) {
    let queued = null; try { queued = JSON.parse(await setting(db, 'draft_after_checks') || 'null'); } catch {}
    if (!queued?.requestId) return null;
    await putSetting(db, 'draft_after_checks', 'null');
    const chat = await setting(db, 'telegram_chat_id');
    const request = await getOne(db, 'SELECT id,subject FROM requests WHERE id=?', queued.requestId);
    if (!request || await getOne(db, 'SELECT id FROM drafts WHERE request_id=?', request.id)) return null;
    let text, buttons = null;
    try {
      await action(jarvisDb(db), 'generateDraft', { requestId: request.id }, env);
      const draft = await getOne(db, 'SELECT d.id,r.plan FROM drafts d JOIN requests r ON r.id=d.request_id WHERE d.request_id=?', request.id);
      // Preparazione automatica (lingue, schede, foto), poi una sola domanda: «la mando al locale?».
      const queued = await enrollPrep({ get: setting, put: putSetting }, db, { draftId: draft?.id, requestId: request.id, plan: draft?.plan }).catch(() => false);
      text = queued ? `Bozza pronta per «${String(request.subject || 'la pratica').slice(0, 60)}». Ora preparo da solo il resto e poi ti chiedo solo se mandare l’anteprima al locale. Le voci che hai saltato restano da verificare.`
        : `Bozza pronta per «${String(request.subject || 'la pratica').slice(0, 60)}»: guardala qui sotto e, se ti va bene, affidamela. Le voci che hai saltato restano da verificare.`;
      buttons = [['Mostrami la bozza', `peek:${draft?.id}`], ...(queued ? [] : [['Affida a Jarvis', `affq:${draft?.id}`]])];
    }
    catch (error) { text = `Non sono riuscito a preparare la bozza: ${String(error?.message || 'errore').slice(0, 160)}.`; }
    if (chat && telegramReady(env)) await sendTg(db, env, chat, text, buttons, deps.fetchImpl, { stacked: true });
    return { text };
  }
  // Prova di comprensione: classifica frasi senza eseguire nulla e senza scrivere sul database.
  async function probeIntents(db, env, phrases, engine = 'auto') {
    const out = [];
    const gem = await geminiFor(db, env);
    for (const phrase of phrases.slice(0, 12)) {
      const started = Date.now();
      const clues = await readClues(db, phrase);
      const context = await voiceContext(db, env, clues, '');
      const understood = await understand(env.AI, phrase, context, { gemini: gem, engine, claude: await claudeFor(db, env) });
      const fallbackUsed = (understood.intent === 'non_chiaro' || understood.intent === 'risposta') && !['non_chiaro', 'ambiguo', 'risposta'].includes(clues.guess.intent);
      out.push({ phrase, intent: understood.intent, dettaglio: understood.dettaglio || '', locale: understood.locale || '', urgente: understood.urgente === true, engine: understood.engine || 'nessuno', model: understood.modelName || '', keyword: clues.guess.intent, final: fallbackUsed ? clues.guess.intent : understood.intent, ms: Date.now() - started, why: understood.why || '' });
    }
    return out;
  }
  return { peekLink: peekUrl, habitOn, readyItems, entrustBrief, runEntrust, alertOnce, announceExternal, replyTick, phoneTick, proposeReply, statusText, initiatives, initiativeTick, ping, entrust, tick, watchTick, watchRegister, reflect, queueOnlineEmail, checkOnlineMails, makeMenuQr, decide, telegramUpdate, probeIntents, setting, putSetting, briefing, notify, visitLink, agendaTick, guardTick, startChecks, answerCheck, draftAfterChecks, translateAfterEdit, undoDraftEdit, draftTarget, voiceEditDraft, editDraftFromClient };
}
