import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { missions, onRequest } from "../cloudflare/functions/control-room/api/[[route]].js";

const domain = 'https://team-api-test.cloudflareaccess.com';
const accessEnv = { TEAM_DOMAIN: domain, POLICY_AUD: 'api-test-owner-only', OWNER_EMAIL: 'renmenu1569@gmail.com' };
const keyPair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048,
  publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const jwk = { ...await crypto.subtle.exportKey('jwk', keyPair.publicKey), kid: 'api-test-key', use: 'sig', alg: 'RS256' };
const previousFetch = globalThis.fetch;
globalThis.fetch = async (url, options) => String(url) === `${domain}/cdn-cgi/access/certs`
  ? Response.json({ keys: [jwk] }) : previousFetch(url, options);
after(() => { globalThis.fetch = previousFetch; });
const encode = (data) => Buffer.from(JSON.stringify(data)).toString('base64url');
const head = encode({ alg: 'RS256', kid: jwk.kid });
const body = encode({ iss: domain, aud: [accessEnv.POLICY_AUD], email: accessEnv.OWNER_EMAIL, type: 'app',
  exp: Math.floor(Date.now() / 1000) + 3600 });
const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keyPair.privateKey, new TextEncoder().encode(`${head}.${body}`));
const jwt = `${head}.${body}.${Buffer.from(signature).toString('base64url')}`;
const credentials = { 'Cf-Access-Jwt-Assertion': jwt };
const testEnv = (db, extra = {}) => ({ DB: db, ...accessEnv, ...extra });

function database({ withCategory = true, foreignKeys = false } = {}) {
  const sqlite = new DatabaseSync(':memory:');
  if (foreignKeys) sqlite.exec('PRAGMA foreign_keys = ON'); // come D1 in produzione
  sqlite.exec(readFileSync(new URL('../cloudflare/migrations/0001_initial.sql', import.meta.url), 'utf8'));
  sqlite.exec(readFileSync(new URL('../cloudflare/migrations/0002_integrations.sql', import.meta.url), 'utf8'));
  sqlite.exec(readFileSync(new URL('../cloudflare/migrations/0003_ai_free_scope.sql', import.meta.url), 'utf8'));
  if (withCategory) sqlite.exec(readFileSync(new URL('../cloudflare/migrations/0004_request_category.sql', import.meta.url), 'utf8'));
  sqlite.exec(readFileSync(new URL('../cloudflare/migrations/0005_draft_provenance.sql', import.meta.url), 'utf8'));
  sqlite.exec(readFileSync(new URL('../cloudflare/migrations/0010_draft_review_notes.sql', import.meta.url), 'utf8'));
  sqlite.exec(readFileSync(new URL('../cloudflare/migrations/0011_draft_creative.sql', import.meta.url), 'utf8'));
  sqlite.exec(readFileSync(new URL('../cloudflare/migrations/0006_publication_approvals.sql', import.meta.url), 'utf8'));
  sqlite.exec(readFileSync(new URL('../cloudflare/migrations/0007_jarvis_missions.sql', import.meta.url), 'utf8'));
  sqlite.exec(readFileSync(new URL('../cloudflare/migrations/0008_mail_files.sql', import.meta.url), 'utf8'));
  return {
    prepare(sql) {
      return { bind(...params) {
        const statement = sqlite.prepare(sql);
        return { first: () => statement.get(...params) || null,
          all: () => ({ results: statement.all(...params) }),
          run: () => ({ meta: { changes: statement.run(...params).changes } }) };
      } };
    },
    async batch(statements) {
      sqlite.exec('BEGIN TRANSACTION');
      try { const results = statements.map((s) => s.run()); sqlite.exec('COMMIT'); return results; }
      catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    },
    close: () => sqlite.close()
  };
}
const base = 'https://renmenu.pages.dev/control-room/api/';
async function call(db, path, payload, extra = {}) {
  const method = payload === undefined ? 'GET' : 'POST';
  const request = new Request(`${base}${path}`, {
    method, headers: method === 'POST' ? { ...credentials, Origin: 'https://renmenu.pages.dev', 'Content-Type': 'application/json' } : credentials,
    body: method === 'POST' ? JSON.stringify(payload) : undefined
  });
  const response = await onRequest({ request, env: testEnv(db, extra), params: { route: path.split('/') } });
  return { status: response.status, body: response.headers.get('content-type')?.includes('json') ? await response.json() : await response.text() };
}
const action = (db, type, payload) => call(db, 'actions', { type, payload });

import { buildImportBatch } from '../staging/gmail-import.mjs';
import { autopilotPreview } from '../cloudflare/functions/_lib/autopilot.js';
import { onRequest as jarvisHook } from '../cloudflare/functions/jarvis-hook/[[route]].js';
const hook = (request, env) => jarvisHook({ request, env });
const SOURCE = 'Buongiorno, vorrei attivare il menu digitale Standard.\nLocale: Trattoria Nuova\n\nANTIPASTI\nFrico con polenta — 12,00\nSardoni impanati — 9,00\nCoperto 2,50 €';

const email = (messageId, subject, text) => ({ messageId, from: 'locale@example.com', to: 'renmenu1569@gmail.com', subject, text,
  receivedAt: '2026-10-02T18:00:00Z', relevant: true, bodyComplete: true, hasAttachments: false, attachmentNames: [], ambiguous: false });
async function importEmail(db, event) {
  const plan = buildImportBatch(event);
  for (const { sql, params } of plan.batch) await db.prepare(sql).bind(...params).run();
  return plan.ids.requestId;
}
const act = (db, type, payload, extra) => call(db, 'actions', { type, payload }, extra);

import { matchVenue, speak, understand } from '../cloudflare/functions/_lib/voice.js';

const LIVE = { id: 'osteria-viva', nome: 'Osteria Viva', lingue: ['it'], sezioni: [
  { nome: { it: 'Antipasti' }, voci: [{ nome: { it: 'Frico con polenta' }, prezzo: '12,00' }] },
  { nome: { it: 'Bevande' }, voci: [{ nome: { it: 'Spritz Aperol' }, prezzo: '4,00' }] }] };
const TOKEN = '123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const calls = [];
let publicState = 'ok';
const fakeFetch = async (url, options = {}) => {
  const href = String(url);
  if (href.startsWith('https://renmenu.com/menus/prova.json')) return publicState === 'ok' ? Response.json({ id: 'prova', nome: 'Prova' }) : new Response('x', { status: 404 });
  if (href.startsWith('https://renmenu.com/menu/?m=prova')) return new Response('<html></html>', { status: publicState === 'pagina' ? 500 : 200 });
  if (href.startsWith('https://renmenu.com/menus/osteria-al-tralcio.json')) return new Response('x', { status: 404 });
  if (href.startsWith('https://renmenu.com/menu/?m=osteria-al-tralcio')) return new Response('<html></html>', { status: 200 });
  if (href.includes('/contents/menus/osteria-viva.json')) return Response.json({ type: 'file', sha: 'abc1234def', content: Buffer.from(JSON.stringify(LIVE)).toString('base64') });
  if (href.includes('/contents/menus/')) return Response.json({ message: 'Not Found' }, { status: 404 });
  if (href.startsWith('https://api.elevenlabs.io/')) { calls.push({ method: 'tts', url: href, body: JSON.parse(options.body), headers: options.headers }); return new Response(new Uint8Array(2000), { status: 200 }); }
  if (href.startsWith('https://api.telegram.org/file/')) return new Response(new Uint8Array([79, 103, 103, 83, 1, 2, 3]), { status: 200 });
  if (href.startsWith('https://api.telegram.org/')) {
    const method = href.split('/').pop();
    calls.push({ method, body: options.body instanceof FormData ? Object.fromEntries([...options.body.keys()].map((k) => [k, options.body.get(k)])) : JSON.parse(options.body || '{}') });
    return Response.json({ ok: true, result: method === 'getFile' ? { file_path: 'voice/file_1.oga', file_size: 7 } : { message_id: 1 } });
  }
  return Response.json({ message: 'unexpected' }, { status: 500 });
};
const aiSaying = (heard, intent) => ({ run: async (model) => (model.includes('whisper') ? { text: heard } : { response: JSON.stringify(intent) }) });

describe('Comandi vocali di Jarvis', () => {
  it('trova il locale detto a voce solo se la corrispondenza è unica', () => {
    const clients = [{ name: 'Osteria Viva', menu_id: 'osteria-viva' }, { name: 'Bakaro', menu_id: 'bakaro' }, { name: 'Pub Underground', menu_id: 'pub-underground' }, { name: 'Pub Centrale', menu_id: 'pub-centrale' }];
    assert.equal(matchVenue('all’Osteria Viva', clients).client.menu_id, 'osteria-viva');
    assert.equal(matchVenue('Osteria Morta', clients).client, null, 'nessuna corrispondenza inventata');
    assert.equal(matchVenue('Osteria Viva', clients).client.menu_id, 'osteria-viva');
    assert.equal(matchVenue('al Bakaro', clients).client.menu_id, 'bakaro');
    assert.equal(matchVenue('pub', clients).client, null);
    assert.equal(matchVenue('underground', clients).client.menu_id, 'pub-underground');
  });
  it('intenzione fuori elenco o JSON rotto: non chiaro, nessuna azione', async () => {
    assert.equal((await understand({ run: async () => ({ response: '{"intent":"cancella_tutto"}' }) }, 'x', '')).intent, 'non_chiaro');
    assert.equal((await understand({ run: async () => ({ response: 'boh' }) }, 'x', '')).intent, 'non_chiaro');
    const asObject = await understand({ run: async () => ({ response: { intent: 'risposta', locale: '', risposta: 'Tutto tranquillo.' } }) }, 'x', '');
    assert.deepEqual([asObject.intent, asObject.risposta], ['risposta', 'Tutto tranquillo.'], 'oggetto già decodificato da Workers AI');
  });
  it('voce ElevenLabs maschile multilingue, tono calmo; senza chiave nessun audio', async () => {
    calls.length = 0;
    assert.equal(await speak({ provider: 'elevenlabs', apiKey: '' }, 'ciao', fakeFetch), null);
    const audio = await speak({ provider: 'elevenlabs', apiKey: 'k'.repeat(30) }, 'Buonasera Riccardo. https://x.y', fakeFetch);
    assert.ok(audio.length > 500);
    assert.match(calls[0].url, /JBFqnCBsd6RMkjVDRZzb/);
    assert.equal(calls[0].body.model_id, 'eleven_multilingual_v2');
    assert.doesNotMatch(calls[0].body.text, /https/);
  });
  it('vocale «all’Osteria Viva lo spritz ora costa 5 euro» → bozza dal menu online e risposta a voce', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      await db.prepare("INSERT INTO clients (id,name,email,plan,menu_id,internal_notes,revision,created_at,updated_at) VALUES ('c1','Osteria Viva','o@example.com','standard','osteria-viva','',1,'2026-10-01','2026-10-01')").bind().run();
      await missions.putSetting(db, 'telegram_chat_id', '42');
      await missions.putSetting(db, 'voice_provider', 'elevenlabs');
      await missions.putSetting(db, 'voice_api_key', 'k'.repeat(30));
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, GITHUB_PROVIDER: 'live', GITHUB_TOKEN: 't', GITHUB_FETCH: fakeFetch, TRANSLATION_PROVIDER: 'disabled',
        AI: aiSaying('Jarvis, all’Osteria Viva lo spritz ora costa 5 euro', { intent: 'aggiorna_menu', locale: 'Osteria Viva', risposta: '' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, voice: { file_id: 'v1', duration: 4 } } });
      const draft = await db.prepare("SELECT d.menu_json,r.subject,r.source_text FROM drafts d JOIN requests r ON r.id=d.request_id").bind().first();
      assert.ok(draft, JSON.stringify(calls.at(-1)));
      assert.equal(draft.source_text, 'Jarvis, all’Osteria Viva lo spritz ora costa 5 euro', 'fonte = parole di Riccardo, non del modello');
      const menu = JSON.parse(draft.menu_json);
      assert.equal(menu.sezioni[1].voci[0].prezzo, '5,00');
      assert.equal(menu.sezioni[0].voci[0].prezzo, '12,00', 'il resto invariato');
      const voice = calls.find((c) => c.method === 'sendVoice');
      assert.ok(voice, 'risposta a voce');
      assert.match(voice.body.caption, /«Jarvis, all’Osteria Viva.*»[\s\S]*Ho preparato l’aggiornamento di «Osteria Viva»/);
      const spokenText = calls.find((c) => c.method === 'tts').body.text;
      assert.match(spokenText, /^Fatto\./, 'a voce solo la risposta');
      assert.doesNotMatch(spokenText, /spritz ora costa 5 euro»/);
      assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM jarvis_missions').bind().first().n, 0, 'niente affidato né pubblicato');
    } finally { globalThis.fetch = previous; db.close(); }
  });
  it('locale nominato senza menu online: nessuna pratica su un altro locale (Bacaro finito su Blanch, 16 ottobre)', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      await db.prepare("INSERT INTO clients (id,name,email,plan,menu_id,internal_notes,revision,created_at,updated_at) VALUES ('c1','Osteria Viva','o@example.com','standard','osteria-viva','',1,'2026-10-01','2026-10-01')").bind().run();
      await db.prepare("INSERT INTO clients (id,name,plan,internal_notes,revision,created_at,updated_at) VALUES ('c2','Bacaro Al Collio','premium','',1,'2026-10-16','2026-10-16')").bind().run();
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const said = 'dai un’occhiata alla richiesta del Bacaro Al Collio e dimmi cosa serve fare';
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, GITHUB_PROVIDER: 'live', GITHUB_TOKEN: 't', GITHUB_FETCH: fakeFetch, TRANSLATION_PROVIDER: 'disabled',
        AI: aiSaying('', { intent: 'aggiorna_menu', locale: 'Bacaro Al Collio', risposta: '' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: said } });
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM requests').bind().first().n, 0, 'nessuna pratica aperta');
      assert.match(calls.filter((c) => c.method === 'sendMessage').at(-1).body.text, /Bacaro Al Collio» non ha ancora un menu online/);
    } finally { globalThis.fetch = previous; db.close(); }
  });
  it('«pubblica» a voce: mai pubblicazione diretta, solo il pulsante SÌ', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, AI: aiSaying('', { intent: 'pubblica', locale: '', risposta: '' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'pubblica tutto adesso' } });
      assert.match(calls.at(-1).body.text, /nessun menu aspetta il tuo SÌ/);
    } finally { globalThis.fetch = previous; db.close(); }
  });
  it('/settimana: il diario della settimana arriva su Telegram', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      await missions.putSetting(db, 'telegram_chat_id', '42');
      await missions.telegramUpdate(db, testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN }), { message: { chat: { id: 42, type: 'private' }, text: '/settimana' } });
      assert.match(calls.at(-1).body.text, /^Diario di Jarvis · dal /);
      assert.match(calls.at(-1).body.text, /Errori: nessuno\./);
    } finally { globalThis.fetch = previous; db.close(); }
  });
  it('/provaemail: email di prova dal mittente dei locali, oppure il motivo per cui non parte', async () => {
    const db = database();
    const previous = globalThis.fetch;
    const sent = [];
    globalThis.fetch = async (url, options) => {
      if (String(url) === 'https://api.resend.com/emails') { sent.push(JSON.parse(options.body)); return Response.json({ id: 'p1' }); }
      return fakeFetch(url, options);
    };
    try {
      calls.length = 0;
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const ask = (extra) => missions.telegramUpdate(db, testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, ...extra }), { message: { chat: { id: 42, type: 'private' }, text: '/provaemail' } });
      await ask({});
      assert.match(calls.at(-1).body.text, /non è partita: CLIENT_MAIL_OFF/);
      await ask({ CLIENT_MAIL_FROM: 'RenMenu <menu@renmenu.com>', EMAIL_LIVE_ENABLED: 'true', RESEND_API_KEY: 're_test_123456' });
      assert.match(calls.at(-1).body.text, /partita da menu@renmenu\.com a renmenu1569@gmail\.com/);
      assert.deepEqual(sent[0].to, ['renmenu1569@gmail.com']);
      assert.equal(sent[0].from, 'RenMenu <menu@renmenu.com>');
    } finally { globalThis.fetch = previous; db.close(); }
  });
  it('«crea una nuova pratica per Antoine I love You con piano standard» → cliente + pratica, poi la foto si collega da sola', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const store = new Map();
      const BUCKET = { put: async (k, v) => { store.set(k, v); }, get: async () => null, delete: async () => {} };
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, BUCKET, AI: aiSaying('', { intent: 'crea_pratica', locale: 'Antoine I love You', risposta: '' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Jarvis, crea una nuova pratica per il locale Antoine I love You con un piano standard e attendi nuove direttive' } });
      const request = await db.prepare('SELECT r.*,c.name AS client FROM requests r JOIN clients c ON c.id=r.client_id').bind().first();
      assert.deepEqual([request.client, request.category, request.plan, request.kind, request.status], ['Antoine I love You', 'nuovo_standard', 'standard', 'nuovo', 'nuova']);
      assert.match(calls.at(-1).body.text, /Ho creato il cliente «Antoine I love You»/);
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, photo: [{ file_id: 'p1', width: 800, height: 1200, file_size: 7 }] } });
      const material = await db.prepare('SELECT * FROM materials WHERE request_id=?').bind(request.id).first();
      assert.ok(material, 'foto collegata alla pratica appena aperta');
      assert.equal(material.source, 'telegram');
      assert.match(calls.at(-1).body.text, /pratica che mi hai appena fatto aprire/);
    } finally { globalThis.fetch = previous; db.close(); }
  });
  it('«Il piano è un abbonamento standard» dopo aver aperto la pratica: aggiorna QUELLA pratica, non apre pratiche su altri clienti', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      await missions.putSetting(db, 'telegram_chat_id', '42');
      await db.prepare("INSERT INTO clients (id,name,plan,menu_id,internal_notes,revision,created_at,updated_at) VALUES ('ph','Nuovo contatto email','premium','enoteca-prova','',1,'2026-10-01','2026-10-01')").bind().run();
      let env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, AI: aiSaying('', { intent: 'crea_pratica', locale: 'Il Pisello di Marco', risposta: '' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Il nome del locale è Il Pisello di Marco.' } });
      env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, AI: aiSaying('', { intent: 'aggiorna_menu', locale: '', risposta: '' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Il piano è un abbonamento standard.' } });
      const all = await db.prepare('SELECT r.subject,r.plan,r.category,c.name AS client FROM requests r JOIN clients c ON c.id=r.client_id').bind().all();
      assert.equal(all.results.length, 1, 'nessuna pratica in più');
      assert.deepEqual([all.results[0].client, all.results[0].plan, all.results[0].category, all.results[0].subject], ['Il Pisello di Marco', 'standard', 'nuovo_standard', 'Nuovo menu Standard · Il Pisello di Marco']);
      assert.match(calls.at(-1).body.text, /Segnato, Riccardo: piano Standard/);
      // Senza pratica appena aperta, un cliente «Nuovo contatto email» non viene mai scelto a caso.
      await missions.putSetting(db, 'tg_focus', 'null');
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Il piano è un abbonamento standard.' } });
      assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM requests').bind().first()).n, 1);
    } finally { globalThis.fetch = previous; db.close(); }
  });
  it('«prepara la bozza» e «la bozza devi crearla per la chincaglieria»: vale per la pratica in primo piano o nominata a metà, mai per un altro locale', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      await missions.putSetting(db, 'telegram_chat_id', '42');
      await db.prepare("INSERT INTO clients (id,name,plan,internal_notes,revision,created_at,updated_at) VALUES ('co','Osteria Codelli 23','premium','',1,'2026-10-01','2026-10-01')").bind().run();
      await db.prepare("INSERT INTO requests (id,client_id,kind,subject,source_channel,status,plan,category,revision,created_at,updated_at) VALUES ('rco','co','nuovo','Nuovo menu Premium · Osteria Codelli 23','manuale','in_revisione','premium','nuovo_premium',1,'2026-10-01','2026-10-01')").bind().run();
      let env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, TRANSLATION_PROVIDER: 'disabled', AI: aiSaying('', { intent: 'risposta', locale: '', risposta: 'ok' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Il nome del locale è La Chincaglieria Gastronomica' } });
      env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, TRANSLATION_PROVIDER: 'disabled', AI: aiSaying('', { intent: 'crea_pratica', locale: 'La Chincaglieria Gastronomica', risposta: '' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Crea una nuova pratica per La Chincaglieria Gastronomica' } });
      const request = await db.prepare("SELECT r.id FROM requests r JOIN clients c ON c.id=r.client_id WHERE c.name LIKE 'La Chincaglieria%'").bind().first();
      assert.ok(request);
      await db.prepare("INSERT INTO materials (id,request_id,r2_key,filename,mime,size,source,processing_status,created_at) VALUES ('mf1',?,'k','f.jpg','image/jpeg',5,'telegram','in_coda','2026-10-06T10:00:00Z')").bind(request.id).run();
      env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, TRANSLATION_PROVIDER: 'disabled', AI: aiSaying('', { intent: 'risposta', locale: '', risposta: 'Osteria Codelli 23' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Prepara la bozza' } });
      assert.match(calls.at(-1).body.text, /Chincaglieria/);
      assert.doesNotMatch(calls.at(-1).body.text, /Codelli/);
      assert.match(calls.at(-1).body.text, /1 file da leggere/);
      await missions.putSetting(db, 'tg_focus', 'null');
      env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, TRANSLATION_PROVIDER: 'disabled', AI: aiSaying('', { intent: 'anteprima', locale: 'chincaglieria', risposta: '' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'La bozza devi crearla per la chincaglieria' } });
      assert.match(calls.at(-1).body.text, /Chincaglieria/);
      assert.doesNotMatch(calls.at(-1).body.text, /Non trovo una bozza|Codelli/);
    } finally { globalThis.fetch = previous; db.close(); }
  });
  it('nome non detto davvero o cliente simile: chiede, non crea', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      await missions.putSetting(db, 'telegram_chat_id', '42');
      let env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, AI: aiSaying('', { intent: 'crea_pratica', locale: 'Trattoria Inventata', risposta: '' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'crea una nuova pratica' } });
      assert.match(calls.at(-1).body.text, /Come si chiama il locale/);
      await db.prepare("INSERT INTO clients (id,name,plan,internal_notes,revision,created_at,updated_at) VALUES ('c9','Al Bakaro','standard','',1,'2026-10-01','2026-10-01')").bind().run();
      env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, AI: aiSaying('', { intent: 'crea_pratica', locale: 'Bakaro', risposta: '' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'apri una pratica per Bakaro' } });
      assert.match(calls.at(-1).body.text, /Esiste già un cliente simile: «Al Bakaro»/);
      assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM requests').bind().first()).n, 0);
    } finally { globalThis.fetch = previous; db.close(); }
  });
  it('coperto detto a voce sul menu online: «aggiungi nella sezione informazioni … un coperto da 3 euro»', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      await db.prepare("INSERT INTO clients (id,name,email,plan,menu_id,internal_notes,revision,created_at,updated_at) VALUES ('c1','Osteria Viva',NULL,'standard','osteria-viva','',1,'2026-10-01','2026-10-01')").bind().run();
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const said = 'Jarvis, aggiungi nella sezione informazioni del menu Osteria Viva un coperto da 3 euro';
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, GITHUB_PROVIDER: 'live', GITHUB_TOKEN: 't', GITHUB_FETCH: fakeFetch, TRANSLATION_PROVIDER: 'disabled', AI: aiSaying('', { intent: 'aggiorna_menu', locale: 'Osteria Viva', risposta: '' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: said } });
      const draft = await db.prepare('SELECT menu_json FROM drafts').bind().first();
      assert.ok(draft, JSON.stringify(calls.at(-1)?.body));
      assert.equal(JSON.parse(draft.menu_json).coperto, '3,00');
    } finally { globalThis.fetch = previous; db.close(); }
  });

  it('modifica senza prezzi né piatti su un menu online: bozza identica al menu online e correzione applicata', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      await db.prepare("INSERT INTO clients (id,name,email,plan,menu_id,internal_notes,revision,created_at,updated_at) VALUES ('c1','Osteria Viva',NULL,'standard','osteria-viva','',1,'2026-10-01','2026-10-01')").bind().run();
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const ai = { run: async (model, input) => {
        const schema = input?.response_format?.json_schema;
        if (schema?.properties?.operazioni) return { response: { operazioni: [{ tipo: 'rinomina_sezione', si: 1, nome: 'Da bere' }], dubbio: '' } };
        return { response: JSON.stringify({ intent: 'aggiorna_menu', locale: 'Osteria Viva', risposta: '' }) };
      } };
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, GITHUB_PROVIDER: 'live', GITHUB_TOKEN: 't', GITHUB_FETCH: fakeFetch, TRANSLATION_PROVIDER: 'disabled', AI: ai });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Jarvis, nel menu Osteria Viva chiama la sezione Bevande «Da bere»' } });
      const draft = await db.prepare('SELECT menu_json FROM drafts').bind().first();
      assert.ok(draft, JSON.stringify(calls.at(-1)?.body));
      const menu = JSON.parse(draft.menu_json);
      assert.deepEqual(menu.sezioni.map((x) => x.nome.it), ['Antipasti', 'Da bere']);
      assert.equal(menu.sezioni[1].voci[0].prezzo, '4,00', 'il resto invariato');
      assert.match(calls.at(-1).body.text, /Ho preparato la bozza di «Osteria Viva»[\s\S]*Da bere/);
      assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM jarvis_missions').bind().first()).n, 0, 'niente affidato né pubblicato');
    } finally { globalThis.fetch = previous; db.close(); }
  });

  it('«tutto apposto?» → punto della situazione scritto dai dati, senza pratiche inventate', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, AI: aiSaying('', { intent: 'stato', locale: '', risposta: 'INVENTATO', dettaglio: 'breve' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Jarvis, tutto apposto?' } });
      const text = calls.at(-1).body.text;
      assert.match(text, /Non ci sono pratiche aperte/);
      assert.match(text, /tutto regolare/);
      assert.doesNotMatch(text, /INVENTATO/);
    } finally { globalThis.fetch = previous; db.close(); }
  });
  it('«dammi buone notizie» e «resoconto dettagliato» usano i dati; se il modello non risponde bastano le parole chiave', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      await db.prepare("INSERT INTO clients (id,name,email,plan,menu_id,internal_notes,revision,created_at,updated_at) VALUES ('c1','Osteria Viva',NULL,'standard','osteria-viva','',1,'2026-10-01','2026-10-01')").bind().run();
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const down = { run: async () => { throw new Error('giù'); } };
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, AI: down });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Jarvis dammi buone notizie' } });
      assert.match(calls.at(-1).body.text, /Buone notizie, Riccardo: 1 menu è online/);
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Jarvis ho bisogno di un resoconto dettagliato' } });
      assert.match(calls.at(-1).body.text, /Resoconto completo, Riccardo/);
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Jarvis come siamo messi con le pratiche?' } });
      assert.match(calls.at(-1).body.text, /Non ci sono pratiche aperte/);
    } finally { globalThis.fetch = previous; db.close(); }
  });
  it('«mostrami anteprima di X» → link breve di sola visione alla bozza, che si apre solo con il codice', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      const stamp = '2026-10-05T10:00:00.000Z';
      await db.prepare("INSERT INTO clients (id,name,email,plan,menu_id,internal_notes,revision,created_at,updated_at) VALUES ('c9','Trattoria Nuova',NULL,'standard','','',1,?,?)").bind(stamp, stamp).run();
      globalThis.fetch = previous;
      const made = await action(db, 'createRequest', { clientId: 'c9', subject: 'Nuovo menu Standard · Trattoria Nuova', sourceChannel: 'altro', sourceText: SOURCE, kind: 'nuovo', plan: 'standard', category: 'nuovo_standard' });
      assert.equal(made.status, 200, JSON.stringify(made.body));
      const req = made.body.id || made.body.result?.id || made.body.data?.id;
      await action(db, 'generateDraft', { requestId: req });
      globalThis.fetch = fakeFetch;
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, JARVIS_ORIGIN: 'https://jarvis.test', AI: aiSaying('', { intent: 'anteprima', locale: 'Trattoria Nuova', risposta: '' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Jarvis mostrami anteprima di Trattoria Nuova' } });
      const text = calls.at(-1).body.text;
      const code = text.match(/jarvis-hook\/bozza\/(BZ-[A-Z0-9]{10})/)?.[1];
      assert.ok(code, text);
      assert.match(text, /non è pubblicata e non è stata inviata a nessuno/);
      const open = await hook(new Request(`https://jarvis.test/jarvis-hook/bozza/${code}`), env);
      assert.equal(open.status, 302);
      assert.match(open.headers.get('Location'), /^https:\/\/renmenu\.com\/menu\/\?lang=it#data=/);
      const wrong = await hook(new Request('https://jarvis.test/jarvis-hook/bozza/BZ-AAAAAAAAAA'), env);
      assert.equal(wrong.status, 404);
      for (const [cut, pattern] of [['breve', /Hai 1 pratica aperta: «Trattoria Nuova» \(bozza in revisione/], ['completo', /Pratiche aperte \(1\):\n- Trattoria Nuova: bozza in revisione[\s\S]*Aspettano te: «Trattoria Nuova»/]]) {
        const envStato = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, AI: aiSaying('', { intent: 'stato', locale: '', risposta: '', dettaglio: cut }) });
        await missions.telegramUpdate(db, envStato, { message: { chat: { id: 42, type: 'private' }, text: `Jarvis stato ${cut}` } });
        assert.match(calls.at(-1).body.text, pattern);
      }
    } finally { globalThis.fetch = previous; db.close(); }
  });
  it('«mi serve un menu per X in fretta» → pratica segnata come urgente', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, AI: aiSaying('', { intent: 'crea_pratica', locale: 'Bar Aurora', risposta: '', urgente: true }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: "Jarvis mi serve un menu per il cliente Bar Aurora in fretta" } });
      assert.match(calls.at(-1).body.text, /L’ho segnata come urgente/);
      const note = await db.prepare('SELECT internal_notes AS n FROM requests').bind().first();
      assert.match(note.n, /URGENTE/);
    } finally { globalThis.fetch = previous; db.close(); }
  });

  async function pratica(db, name, email = null) {
    globalThis.fetch = previousFetch;
    const stamp = '2026-10-05T10:00:00.000Z';
    await db.prepare("INSERT INTO clients (id,name,email,plan,menu_id,internal_notes,revision,created_at,updated_at) VALUES ('cx',?,?,'standard','','',1,?,?)").bind(name, email, stamp, stamp).run();
    const made = await action(db, 'createRequest', { clientId: 'cx', subject: `Nuovo menu Standard · ${name}`, sourceChannel: 'altro', sourceText: SOURCE.replace('Trattoria Nuova', name), kind: 'nuovo', plan: 'standard', category: 'nuovo_standard' });
    const requestId = made.body.id || made.body.result?.id || made.body.data?.id;
    await action(db, 'generateDraft', { requestId });
    globalThis.fetch = fakeFetch;
    return requestId;
  }
  it('«elimina la pratica di X»: prima chiede conferma con pulsante, poi cancella pratica, bozza, file e cliente, lasciando il registro', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      const requestId = await pratica(db, 'Trattoria Nuova');
      await missions.putSetting(db, 'telegram_chat_id', '42');
      await db.prepare("INSERT INTO materials (id,request_id,r2_key,filename,mime,size,source,processing_status,text_preview,created_at) VALUES ('mat1',?,'private/mat1.jpg','foto.jpg','image/jpeg',10,'telegram','letto_da_jarvis',NULL,'2026-10-05T10:00:00.000Z')").bind(requestId).run();
      const removed = [];
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, BUCKET: { delete: async (key) => { removed.push(key); } }, AI: aiSaying('', { intent: 'cancella_pratica', locale: 'Trattoria Nuova', risposta: '' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Jarvis elimina la pratica di Trattoria Nuova' } });
      assert.match(calls.at(-1).body.text, /1 file caricato/);
      const ask = calls.at(-1).body;
      assert.match(ask.text, /Vuoi che elimini «Nuovo menu Standard · Trattoria Nuova»\?/);
      assert.match(ask.text, /Elimino anche il cliente/);
      assert.ok(JSON.stringify(ask.reply_markup).includes(`del:${requestId}`));
      assert.equal((await db.prepare('SELECT COUNT(*) n FROM requests').bind().first()).n, 1, 'niente è cancellato prima del pulsante');
      await missions.telegramUpdate(db, env, { callback_query: { id: 'c1', data: `delno:x`, message: { chat: { id: 42 }, message_id: 7 } } });
      assert.equal((await db.prepare('SELECT COUNT(*) n FROM requests').bind().first()).n, 1);
      await missions.telegramUpdate(db, env, { callback_query: { id: 'c2', data: `del:${requestId}`, message: { chat: { id: 42 }, message_id: 8 } } });
      assert.match(calls.at(-1).body.text, /Fatto, Riccardo: ho eliminato/);
      assert.match(calls.at(-1).body.text, /Prossimo passo: vuoi aprire una nuova pratica/);
      for (const table of ['requests', 'drafts', 'materials', 'clients']) assert.equal((await db.prepare(`SELECT COUNT(*) n FROM ${table}`).bind().first()).n, 0, table);
      assert.deepEqual(removed, ['private/mat1.jpg']);
      assert.equal((await db.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='request.deleted'").bind().first()).n, 1);
      assert.ok((await db.prepare('SELECT COUNT(*) n FROM audit_events WHERE request_id IS NULL').bind().first()).n >= 2, 'il registro resta');
    } finally { globalThis.fetch = previous; db.close(); }
  });
  it('più pratiche con lo stesso titolo: pulsanti per ognuna, «entrambe» a parole, poi le elimina tutte (caso del 13 ottobre)', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = previousFetch;
    try {
      const stamp = '2026-10-13T12:00:00.000Z';
      for (const [id, name] of [['cm', 'Nuovo contatto email'], ['cb', 'Al Chiostro Bistrot']]) await db.prepare("INSERT INTO clients (id,name,email,plan,menu_id,internal_notes,revision,created_at,updated_at) VALUES (?,?,NULL,'standard','','',1,?,?)").bind(id, name, stamp, stamp).run();
      const made = [];
      for (const [clientId, subject] of [['cm', 'Menu'], ['cm', 'Menu'], ['cb', 'Nuovo menu Standard · Al Chiostro Bistrot']]) {
        const out = await action(db, 'createRequest', { clientId, subject, sourceChannel: 'email', sourceText: 'Menu di prova', kind: 'altro', plan: 'standard' });
        made.push(out.body.id || out.body.result?.id || out.body.data?.id);
      }
      globalThis.fetch = fakeFetch;
      calls.length = 0;
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const say = async (text, intent) => missions.telegramUpdate(db, testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, AI: aiSaying('', intent) }), { message: { chat: { id: 42, type: 'private' }, text } });
      // Senza locale: un pulsante per cliente, senza nomi ripetuti.
      await say('Elimina le pratiche di prova', { intent: 'cancella_pratica', locale: '', risposta: '' });
      let last = calls.at(-1).body;
      assert.match(last.text, /Di quale cliente/);
      const keys = JSON.stringify(last.reply_markup);
      assert.equal(keys.split('Nuovo contatto email').length - 1, 1, 'il cliente compare una volta sola');
      assert.ok(keys.includes('delq:cm'));
      // Il pulsante del cliente mostra le sue pratiche, numerate e con un pulsante ciascuna.
      await missions.telegramUpdate(db, testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN }), { callback_query: { id: 'q1', data: 'delq:cm', message: { chat: { id: 42 }, message_id: 3 } } });
      last = calls.at(-1).body;
      assert.match(last.text, /«Nuovo contatto email» ha 2 pratiche aperte:\n1\. «Menu»[\s\S]*2\. «Menu»/);
      for (const id of made.slice(0, 2)) assert.ok(JSON.stringify(last.reply_markup).includes(`del:${id}`));
      assert.ok(JSON.stringify(last.reply_markup).includes('dela:cm'));
      // A parole, come Riccardo: «elimina nuovo contatto email» e poi «eliminale entrambe» (il modello capisce altro).
      await say('Elimina nuovo contatto email', { intent: 'cancella_pratica', locale: 'Nuovo contatto email', risposta: '' });
      assert.match(calls.at(-1).body.text, /ha 2 pratiche aperte/);
      await say('Menu', { intent: 'risposta', locale: '', risposta: 'Vuoi eliminarle entrambe?' });
      assert.match(calls.at(-1).body.text, /ha 2 pratiche aperte/, 'due titoli uguali: ripropone i pulsanti, non chiacchiera');
      await say('la seconda', { intent: 'non_chiaro', locale: '', risposta: '' });
      assert.match(calls.at(-1).body.text, /Vuoi che elimini «Menu»\?/);
      assert.ok(JSON.stringify(calls.at(-1).body.reply_markup).includes(`del:${made[1]}`));
      await say('Elimina nuovo contatto email', { intent: 'cancella_pratica', locale: 'Nuovo contatto email', risposta: '' });
      await say('Eliminale entrambe', { intent: 'cancella_pratica', locale: '', risposta: '' });
      last = calls.at(-1).body;
      assert.match(last.text, /Vuoi che elimini tutte le 2 pratiche aperte di «Nuovo contatto email»/);
      assert.ok(JSON.stringify(last.reply_markup).includes('dela:cm'));
      assert.equal((await db.prepare('SELECT COUNT(*) n FROM requests').bind().first()).n, 3, 'niente è cancellato prima del pulsante');
      await missions.telegramUpdate(db, testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN }), { callback_query: { id: 'q2', data: 'dela:cm', message: { chat: { id: 42 }, message_id: 4 } } });
      assert.match(calls.at(-1).body.text, /Fatto, Riccardo: ho eliminato le 2 pratiche di «Nuovo contatto email», e anche il cliente\./);
      assert.deepEqual((await db.prepare('SELECT id FROM requests').bind().all()).results.map((r) => r.id), [made[2]], 'l’altro cliente resta');
      assert.equal((await db.prepare("SELECT COUNT(*) n FROM clients WHERE id='cm'").bind().first()).n, 0);
    } finally { globalThis.fetch = previous; db.close(); }
  });
  it('«togli i locali di prova»: elenco, pulsante e cancellazione completa dei soli locali col menu tolto', async () => {
    const db = database({ foreignKeys: true });
    const previous = globalThis.fetch;
    globalThis.fetch = previousFetch;
    try {
      const stamp = '2026-10-13T12:00:00.000Z';
      for (const [id, name, menu] of [['ct', 'Osteria Al Tralcio', 'osteria-al-tralcio'], ['cv', 'Trattoria Vera', 'trattoria-vera']]) await db.prepare("INSERT INTO clients (id,name,email,plan,menu_id,internal_notes,revision,created_at,updated_at) VALUES (?,?,NULL,'premium',?,'',1,?,?)").bind(id, name, menu, stamp, stamp).run();
      let n = 0;
      for (const clientId of ['ct', 'ct', 'cv']) {
        const id = `r${n++}-${clientId}`;
        await db.prepare("INSERT INTO requests (id,client_id,subject,source_channel,source_text,kind,status,plan,revision,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,1,?,?)").bind(id, clientId, 'Menu', 'email', 'Menu di prova', 'altro', 'nuova', 'standard', stamp, stamp).run();
        await db.prepare("UPDATE requests SET status='completata' WHERE id=?").bind(id).run();
        if (clientId !== 'ct') continue;
        // Come le prove vere: bozza pubblicata, anteprima approvata, missione completata, email inviate, PR unita.
        const d = `d-${id}`, a = `a-${id}`, m = `m-${id}`;
        await db.prepare("INSERT INTO drafts (id,request_id,slug,menu_json,status,checks_json,revision,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)").bind(d, id, 'osteria-al-tralcio', '{}', 'pronta_pr', '{}', 3, stamp, stamp).run();
        await db.prepare("INSERT INTO draft_versions (id,draft_id,revision,menu_json,actor,created_at) VALUES (?,?,?,?,?,?)").bind(`v-${id}`, d, 2, '{}', 'owner', stamp).run();
        await db.prepare("INSERT INTO live_pr_operations (id,draft_id,revision,snapshot_sha,base_sha,branch_name,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)").bind(`l-${id}`, d, 3, 'x', 'y', `b-${id}`, 'merged', stamp, stamp).run();
        await db.prepare("INSERT INTO publication_approvals (id,draft_id,request_id,reference_code,snapshot_sha,status,recipient,preview_url,email_subject,email_body,prepared_at,sent_at,approved_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(a, d, id, `RM-${id.slice(0, 6)}`, 'x', 'approvata_cliente', 'prova@example.com', 'https://x', 's', 'b', stamp, stamp, stamp, stamp, stamp).run();
        await db.prepare("INSERT INTO jarvis_missions (id,request_id,draft_id,status,step_started_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?)").bind(m, id, d, 'completata', stamp, stamp, stamp).run();
        await db.prepare("INSERT INTO jarvis_outbox (id,mission_id,request_id,approval_id,reference_code,recipient,subject,body,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)").bind(`o-${id}`, m, id, a, `RM-o-${id.slice(0, 6)}`, 'prova@example.com', 's', 'b', 'inviata', stamp, stamp).run();
      }
      globalThis.fetch = fakeFetch;
      calls.length = 0;
      await missions.putSetting(db, 'telegram_chat_id', '42');
      // Senza pulsante non si tocca niente.
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, AI: aiSaying('', { intent: 'non_chiaro', locale: '', risposta: '' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'togli i locali di prova' } });
      const offer = calls.at(-1).body;
      assert.match(offer.text, /Osteria Al Tralcio \(2 pratiche\)/);
      assert.doesNotMatch(offer.text, /Trattoria Vera/);
      assert.ok(JSON.stringify(offer.reply_markup).includes('delt:all'));
      assert.equal((await db.prepare('SELECT COUNT(*) n FROM requests').bind().first()).n, 3);
      await missions.telegramUpdate(db, testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN }), { callback_query: { id: 'q9', data: 'delt:all', message: { chat: { id: 42 }, message_id: 9 } } });
      assert.match(calls.at(-1).body.text, /Fatto, Riccardo: ho cancellato «Osteria Al Tralcio»/);
      assert.equal((await db.prepare("SELECT COUNT(*) n FROM clients WHERE id='ct'").bind().first()).n, 0);
      assert.equal((await db.prepare("SELECT COUNT(*) n FROM requests WHERE client_id='ct'").bind().first()).n, 0);
      assert.equal((await db.prepare("SELECT COUNT(*) n FROM requests WHERE client_id='cv'").bind().first()).n, 1, 'il cliente vero resta');
      // Un cliente vero non si cancella con questa strada, nemmeno chiamando l'azione a mano.
      const vera = (await db.prepare("SELECT id FROM requests WHERE client_id='cv'").bind().first()).id;
      const { deletionPlan } = await import('../cloudflare/functions/_lib/delete-request.js');
      const sql = { getOne: (d, q, ...a) => d.prepare(q).bind(...a).first(), rows: async (d, q, ...a) => (await d.prepare(q).bind(...a).all()).results };
      const refused = await deletionPlan(db, sql, { requestId: vera, retired: true });
      assert.equal(refused.ok, false);
      assert.match(refused.blockers[0], /Non è un locale di prova/);
      for (const table of ['drafts', 'draft_versions', 'live_pr_operations', 'publication_approvals', 'jarvis_missions', 'jarvis_outbox']) assert.equal((await db.prepare(`SELECT COUNT(*) n FROM ${table}`).bind().first()).n, 0, `${table} vuota`);
    } finally { globalThis.fetch = previous; db.close(); }
  });
  it('non elimina una pratica pubblicata né un cliente con menu online', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      const requestId = await pratica(db, 'Osteria Online');
      await db.prepare("UPDATE requests SET status='completata' WHERE id=?").bind(requestId).run();
      await db.prepare("UPDATE clients SET menu_id='osteria-online' WHERE id='cx'").bind().run();
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, AI: aiSaying('', { intent: 'cancella_pratica', locale: 'Osteria Online', risposta: '' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Jarvis cancella il cliente Osteria Online' } });
      assert.match(calls.at(-1).body.text, /Non elimino .*Non riesco a verificare su GitHub|il menu risulta già pubblicato|ha un menu online/);
      assert.equal(calls.at(-1).body.reply_markup, undefined);
      await missions.telegramUpdate(db, env, { callback_query: { id: 'c3', data: `del:${requestId}`, message: { chat: { id: 42 }, message_id: 9 } } });
      assert.match(calls.at(-1).body.text, /Non elimino/);
      assert.equal((await db.prepare('SELECT COUNT(*) n FROM requests').bind().first()).n, 1);
    } finally { globalThis.fetch = previous; db.close(); }
  });
  it('la situazione propone il passo successivo: guardare la bozza in revisione, con il pulsante', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      await pratica(db, 'Bar Aurora');
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, JARVIS_ORIGIN: 'https://jarvis.test', AI: aiSaying('', { intent: 'stato', locale: '', risposta: '', dettaglio: 'breve' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Jarvis tutto apposto?' } });
      const msg = calls.at(-1).body;
      assert.match(msg.text, /Prossimo passo: guarda «Bar Aurora»/);
      const draft = await db.prepare('SELECT id FROM drafts').bind().first();
      assert.ok(JSON.stringify(msg.reply_markup).includes(`peek:${draft.id}`));
      await missions.telegramUpdate(db, env, { callback_query: { id: 'c4', data: `peek:${draft.id}`, message: { chat: { id: 42 }, message_id: 3 } } });
      assert.match(calls.at(-1).body.text, /jarvis-hook\/bozza\/BZ-/);
    } finally { globalThis.fetch = previous; db.close(); }
  });

  it('«affida la pratica»: riepilogo con link e pulsante; il tocco affida davvero; una bozza cambiata nel frattempo non si affida', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      await pratica(db, 'Bar Aurora');
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN, AI: aiSaying('', { intent: 'affida_pratica', locale: 'Bar Aurora', risposta: '' }) });
      await missions.telegramUpdate(db, env, { message: { chat: { id: 42, type: 'private' }, text: 'Jarvis affida a te la pratica di Bar Aurora' } });
      const ask = calls.at(-1).body;
      assert.match(ask.text, /Riepilogo per affidare «Bar Aurora»/);
      assert.match(ask.text, /Con il tuo tocco confermi di aver controllato prezzi, allergeni e lingue/);
      assert.match(ask.text, /jarvis-hook\/bozza\/BZ-/);
      assert.match(ask.text, /Pubblico solo dopo il tuo SÌ/);
      assert.doesNotMatch(ask.text, /undefined/, 'proposte manuali mai formattate come allergeni');
      const draft = await db.prepare('SELECT id,revision FROM drafts').bind().first();
      const data = JSON.stringify(ask.reply_markup);
      assert.ok(data.includes(`aff:${draft.id}:${draft.revision}:`), data);
      assert.equal((await db.prepare('SELECT COUNT(*) n FROM jarvis_missions').bind().first()).n, 0, 'niente prima del tocco');
      // la bozza cambia dopo il riepilogo: il tocco vecchio non vale
      await db.prepare('UPDATE drafts SET revision=revision+1 WHERE id=?').bind(draft.id).run();
      await missions.telegramUpdate(db, env, { callback_query: { id: 'a1', data: `aff:${draft.id}:${draft.revision}:n`, message: { chat: { id: 42 }, message_id: 5 } } });
      assert.match(calls.at(-1).body.text, /La bozza è cambiata dopo il riepilogo/);
      assert.equal((await db.prepare('SELECT COUNT(*) n FROM jarvis_missions').bind().first()).n, 0);
      const fresh = await db.prepare('SELECT revision FROM drafts WHERE id=?').bind(draft.id).first();
      await missions.telegramUpdate(db, env, { callback_query: { id: 'a2', data: `aff:${draft.id}:${fresh.revision}:n`, message: { chat: { id: 42 }, message_id: 6 } } });
      assert.match(calls.at(-1).body.text, /Fatto, Riccardo: «Bar Aurora» è affidata a Jarvis/);
      assert.equal((await db.prepare('SELECT COUNT(*) n FROM jarvis_missions').bind().first()).n, 1);
      assert.equal((await db.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='jarvis.entrust'").bind().first()).n, 1);
      // già affidata: il riepilogo lo dice e non offre pulsanti
      await missions.telegramUpdate(db, env, { callback_query: { id: 'a3', data: `affq:${draft.id}`, message: { chat: { id: 42 }, message_id: 7 } } });
      assert.match(calls.at(-1).body.text, /sta già seguendo/);
    } finally { globalThis.fetch = previous; db.close(); }
  });

  it('controllo dopo la pubblicazione: tace se va tutto bene, avvisa solo al secondo controllo fallito', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN });
      const set = (patch = {}) => missions.putSetting(db, 'watch_m1', JSON.stringify({ requestId: null, slug: 'prova', name: 'Prova', url: 'https://renmenu.com/menu/?m=prova', sha: null, step: 0, fails: 0, next: '2026-01-01T00:00:00.000Z', ...patch }));
      const read = async () => JSON.parse((await db.prepare("SELECT value FROM jarvis_settings WHERE key='watch_m1'").bind().first())?.value || 'null');
      await set();
      publicState = 'ok';
      await missions.watchTick(db, env);
      assert.equal(calls.filter((c) => c.method === 'sendMessage').length, 0, 'va tutto bene: silenzio');
      const first = await read();
      assert.equal(first.step, 1); assert.ok(first.sha, 'baseline registrata');
      assert.ok(Date.parse(first.next) > Date.now() + 40 * 3600_000, 'prossimo controllo fra circa 2 giorni');
      // problema: il primo fallimento riprova dopo 10 minuti senza disturbare
      publicState = 'rotto';
      await set({ sha: first.sha });
      await missions.watchTick(db, env);
      assert.equal(calls.filter((c) => c.method === 'sendMessage').length, 0);
      assert.equal((await read()).fails, 1);
      await set({ sha: first.sha, fails: 1 });
      await missions.watchTick(db, env);
      const alert = calls.filter((c) => c.method === 'sendMessage').at(-1)?.body.text || '';
      assert.match(alert, /Attenzione, Riccardo: controllando «Prova»/);
      assert.match(alert, /Non tocco niente/);
      // l'ultimo controllo andato bene chiude la sorveglianza
      publicState = 'ok';
      await set({ step: 2, sha: first.sha === null ? undefined : first.sha });
      await missions.watchTick(db, env);
      assert.equal(await read(), null);
      // un menu di prova tolto apposta dal sito: il controllo finisce in silenzio
      publicState = 'rotto';
      const before = calls.filter((c) => c.method === 'sendMessage').length;
      await set({ slug: 'osteria-al-tralcio', name: 'Osteria Al Tralcio', fails: 1 });
      await missions.watchTick(db, env);
      assert.equal(calls.filter((c) => c.method === 'sendMessage').length, before, 'nessun avviso');
      assert.equal(await read(), null);
    } finally { publicState = 'ok'; globalThis.fetch = previous; db.close(); }
  });

  it('orologio: un errore su una pratica affidata finisce nel diario di Jarvis', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      for (const sql of readFileSync(new URL('../cloudflare/migrations/0013_jarvis_events.sql', import.meta.url), 'utf8').replace(/^--.*$/gm, '').split(';').filter((x) => x.trim())) await db.prepare(sql).bind().run();
      await pratica(db, 'Pizzeria Luna', 'luna@example.com');
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN });
      const draft = await db.prepare('SELECT id,revision FROM drafts').bind().first();
      await missions.entrust(db, env, { draftId: draft.id, revision: draft.revision, confirmation: 'AFFIDO A JARVIS' });
      await db.prepare('DROP TABLE jarvis_outbox').bind().run();
      const out = await missions.tick(db, env);
      assert.ok(out[0].error, 'il passo della missione fallisce');
      const event = await db.prepare('SELECT kind,request_id,detail_json FROM jarvis_events').bind().first();
      assert.equal(event.kind, 'errore.missione');
      assert.equal(JSON.parse(event.detail_json).stato, 'attesa_invio');
    } finally { globalThis.fetch = previous; db.close(); }
  });

  it('controllo dopo la pubblicazione: un nuovo aggiornamento dello stesso menu sostituisce la sorveglianza vecchia (niente falso allarme)', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN });
      publicState = 'ok';
      await missions.watchRegister(db, { id: 'm-vecchia', request_id: null }, 'prova', 'Prova', 'https://renmenu.pages.dev/menu/?m=prova');
      await missions.watchRegister(db, { id: 'm-altro', request_id: null }, 'altro-locale', 'Altro', 'https://renmenu.pages.dev/menu/?m=altro-locale');
      await missions.watchRegister(db, { id: 'm-nuova', request_id: null }, 'prova', 'Prova', 'https://renmenu.pages.dev/menu/?m=prova');
      const keys = (await db.prepare("SELECT key FROM jarvis_settings WHERE key LIKE 'watch\\_%' ESCAPE '\\' ORDER BY key").bind().all()).results.map((r) => r.key);
      assert.deepEqual(keys, ['watch_m-altro', 'watch_m-nuova'], 'una sola sorveglianza per menu; gli altri locali non si toccano');
    } finally { publicState = 'ok'; globalThis.fetch = previous; db.close(); }
  });

  it('giro mattutino: propone il promemoria con il testo, lo manda in coda solo al tocco e lo segnala quando è inviato', async () => {
    const db = database();
    const previous = globalThis.fetch;
    globalThis.fetch = fakeFetch;
    try {
      calls.length = 0;
      await pratica(db, 'Pizzeria Sole', 'sole@example.com');
      await missions.putSetting(db, 'telegram_chat_id', '42');
      const env = testEnv(db, { TELEGRAM_BOT_TOKEN: TOKEN });
      const draft = await db.prepare('SELECT id,revision FROM drafts').bind().first();
      await missions.entrust(db, env, { draftId: draft.id, revision: draft.revision, confirmation: 'AFFIDO A JARVIS' });
      assert.equal((await db.prepare('SELECT status FROM jarvis_missions').bind().first()).status, 'attesa_invio');
      await db.prepare("UPDATE jarvis_outbox SET status='inviata',sent_at='2026-10-02T08:00:00.000Z'").bind().run();
      await missions.tick(db, env);
      assert.equal((await db.prepare('SELECT status FROM jarvis_missions').bind().first()).status, 'attesa_cliente');
      const days = (n) => new Date(Date.now() - n * 86_400_000).toISOString();
      // dopo 1 giorno niente da proporre
      await db.prepare('UPDATE publication_approvals SET sent_at=?').bind(days(1)).run();
      calls.length = 0;
      await missions.briefing(db, env, { force: true });
      assert.ok(!calls.some((c) => c.method === 'sendMessage' && /Da decidere stamattina/.test(c.body.text || '')));
      // dopo 4 giorni propone il promemoria, con il testo
      await db.prepare('UPDATE publication_approvals SET sent_at=?').bind(days(4)).run();
      calls.length = 0;
      await missions.briefing(db, env, { force: true });
      const proposal = calls.filter((c) => c.method === 'sendMessage').map((c) => c.body).find((b) => /Da decidere stamattina/.test(b.text));
      assert.match(proposal.text, /«Pizzeria Sole» non ha risposto all’anteprima da 4 giorni/);
      assert.match(proposal.text, /Lo mando solo se tocchi il pulsante/);
      const mission = await db.prepare('SELECT id FROM jarvis_missions').bind().first();
      assert.ok(JSON.stringify(proposal.reply_markup).includes(`soll:${mission.id}`));
      assert.equal((await db.prepare("SELECT COUNT(*) n FROM jarvis_outbox WHERE subject LIKE 'Promemoria:%'").bind().first()).n, 0, 'niente in coda prima del tocco');
      // lo stesso giorno non lo ripropone
      calls.length = 0;
      await missions.briefing(db, env, { force: true });
      assert.ok(!calls.some((c) => c.method === 'sendMessage' && /non ha risposto all’anteprima/.test(c.body.text || '')));
      // il tocco lo mette in coda
      await missions.telegramUpdate(db, env, { callback_query: { id: 's1', data: `soll:${mission.id}`, message: { chat: { id: 42 }, message_id: 9 } } });
      assert.match(calls.at(-1).body.text, /il promemoria per «Pizzeria Sole» è in coda/);
      const queued = await db.prepare("SELECT recipient,subject,body,status FROM jarvis_outbox WHERE subject LIKE 'Promemoria:%'").bind().first();
      assert.equal(queued.recipient, 'sole@example.com'); assert.equal(queued.status, 'in_coda');
      assert.match(queued.body, /Riferimento anteprima: RM-/);
      assert.equal((await db.prepare('SELECT status FROM jarvis_missions').bind().first()).status, 'attesa_invio');
      // inviato da Gmail: torna in attesa del locale e lo dice
      await db.prepare("UPDATE jarvis_outbox SET status='inviata' WHERE subject LIKE 'Promemoria:%'").bind().run();
      await missions.tick(db, env);
      assert.equal((await db.prepare('SELECT status FROM jarvis_missions').bind().first()).status, 'attesa_cliente');
      assert.match(calls.at(-1).body.text, /Promemoria inviato a «Pizzeria Sole»/);
    } finally { globalThis.fetch = previous; db.close(); }
  });
});
