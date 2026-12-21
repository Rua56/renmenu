import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { deletionPlan, menuOnlineState } from '../cloudflare/functions/_lib/delete-request.js';
import { depublishMenu } from '../cloudflare/functions/_lib/github-live.js';
import { guessIntent } from '../cloudflare/functions/_lib/understanding.js';

const sql = {
  getOne: (db, q, ...a) => db.prepare(q).bind(...a).first(),
  rows: async (db, q, ...a) => (await db.prepare(q).bind(...a).all()).results
};

function dbWith(client, status = 'completata') {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`
    CREATE TABLE clients (id TEXT PRIMARY KEY,name TEXT,menu_id TEXT,menu_url TEXT,internal_notes TEXT);
    CREATE TABLE requests (id TEXT PRIMARY KEY,client_id TEXT,subject TEXT,status TEXT,kind TEXT,plan TEXT);
    CREATE TABLE drafts (id TEXT PRIMARY KEY,request_id TEXT,status TEXT,revision INTEGER,menu_json TEXT);
    CREATE TABLE materials (id TEXT PRIMARY KEY,request_id TEXT,r2_key TEXT);
  `);
  const db = {
    prepare(q) {
      return { bind(...params) {
        const st = sqlite.prepare(q);
        return { first: () => st.get(...params) || null, all: () => ({ results: st.all(...params) }), run: () => ({ meta: { changes: st.run(...params).changes } }) };
      } };
    },
    close: () => sqlite.close()
  };
  sqlite.prepare('INSERT INTO clients VALUES (?,?,?,?,?)').run(client.id, client.name, client.menu_id, client.menu_url || null, client.internal_notes || '');
  sqlite.prepare('INSERT INTO requests VALUES (?,?,?,?,?,?)').run('r1', client.id, `Menu ${client.name}`, status, 'aggiornamento', 'standard');
  return db;
}

describe('depubblicazione e cancellazione locali di prova', () => {
  it('menu assente su GitHub: pratica chiusa e cliente di prova eliminabili', async () => {
    const db = dbWith({ id: 'c1', name: 'Osteria Prova Nuova', menu_id: 'osteria-prova-nuova' });
    try {
      const plan = await deletionPlan(db, sql, { requestId: 'r1', onlineChecker: async () => ({ exists: false }) });
      assert.equal(plan.ok, true);
      assert.equal(plan.retired, true);
      assert.equal(plan.deleteClient, true);
      assert.equal(plan.menuOnline, false);
    } finally { db.close(); }
  });

  it('menu presente: cliente reale bloccato, QR protetto', async () => {
    const db = dbWith({ id: 'c2', name: 'Trattoria Vera', menu_id: 'trattoria-vera' });
    try {
      const plan = await deletionPlan(db, sql, { requestId: 'r1', onlineChecker: async () => ({ exists: true }) });
      assert.equal(plan.ok, false);
      assert.match(plan.blockers.join(' '), /già pubblicato/);
      assert.match(plan.clientNote, /menu online.*QR non si tocca/);
    } finally { db.close(); }
  });

  it('GitHub non verificabile: fail-closed con messaggio chiaro', async () => {
    const client = { id: 'c3', name: 'Osteria Prova Ignota', menu_id: 'osteria-prova-ignota' };
    const db = dbWith(client);
    try {
      assert.equal(await menuOnlineState({}, client), null);
      const plan = await deletionPlan(db, sql, { clientId: 'c3', retired: true, onlineChecker: async () => { throw new Error('github down'); } });
      assert.equal(plan.ok, false);
      assert.match(plan.blockers[0], /Non riesco a verificare su GitHub.*per sicurezza non elimino/);
    } finally { db.close(); }
  });

  it('osteria-prova-jarvis è ritirato noto anche senza GitHub', async () => {
    assert.equal(await menuOnlineState({}, { menu_id: 'osteria-prova-jarvis' }), false);
  });

  it('riconosce il comando di depubblicazione', () => {
    const out = guessIntent('depubblica il menu di prova di Osteria Prova Jarvis', {
      locales: [{ id: 'c1', name: 'Osteria Prova Jarvis', menu_id: 'osteria-prova-jarvis' }], dishes: []
    });
    assert.equal(out.intent, 'depubblica_menu');
    assert.equal(out.locale, 'Osteria Prova Jarvis');
  });

  it('depublishMenu richiede conferma e con fake GitHub cancella, mergea e verifica assenza', async () => {
    const menu = { id: 'osteria-prova-nuova', nome: 'Osteria Prova Nuova', lingue: ['it'], sezioni: [] };
    let onMain = true, onBranch = true, merged = false, branchCreated = false;
    const calls = [];
    const fetch = async (input, init = {}) => {
      const url = new URL(String(input));
      calls.push(`${init.method || 'GET'} ${url.pathname}`);
      const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
      if (url.pathname.endsWith('/contents/menus/osteria-prova-nuova.json') && (init.method || 'GET') === 'GET') {
        const ref = url.searchParams.get('ref');
        const exists = ref === 'main' ? onMain : onBranch;
        return exists ? json({ type: 'file', sha: 'blob1', content: Buffer.from(JSON.stringify(menu)).toString('base64') }) : json({ message: 'Not Found' }, 404);
      }
      if (url.pathname.endsWith('/git/ref/heads/main')) return json({ object: { sha: 'main1' } });
      if (url.pathname.includes('/git/ref/heads/control-room/depublish-')) return branchCreated ? json({ object: { sha: 'head1' } }) : json({ message: 'Not Found' }, 404);
      if (url.pathname.endsWith('/git/refs') && init.method === 'POST') { branchCreated = true; return json({ ref: JSON.parse(init.body).ref }, 201); }
      if (url.pathname.endsWith('/contents/menus/osteria-prova-nuova.json') && init.method === 'DELETE') { onBranch = false; return json({ commit: { sha: 'del1' } }); }
      if (url.pathname.endsWith('/pulls') && (init.method || 'GET') === 'GET') return json([]);
      if (url.pathname.endsWith('/pulls') && init.method === 'POST') {
        const body = JSON.parse(init.body);
        assert.match(body.title, /depubblicazione/);
        return json({ number: 42, state: 'open', draft: false, merged_at: null, html_url: 'https://github.example/pull/42', head: { ref: body.head, sha: 'head1' }, base: { ref: 'main', sha: 'main1' } }, 201);
      }
      if (url.pathname.endsWith('/pulls/42/merge') && init.method === 'PUT') { merged = true; onMain = false; return json({ merged: true, sha: 'merge1' }); }
      return json({ message: `unexpected ${init.method} ${url.pathname}` }, 500);
    };
    const env = { GITHUB_TOKEN: 'test-token', fetch };
    await assert.rejects(() => depublishMenu(env, { slug: 'osteria-prova-nuova' }), (e) => e.code === 'DEPUBLISH_CONFIRMATION_REQUIRED');
    const out = await depublishMenu(env, { slug: 'osteria-prova-nuova', confirmation: 'DEPUBBLICA MENU', operationKey: 'client-c1' });
    assert.equal(out.depublished, true);
    assert.equal(out.pr.number, 42);
    assert.equal(merged, true);
    assert.equal(onMain, false);
    assert.ok(calls.some((c) => c.startsWith('DELETE ')));
    const again = await depublishMenu(env, { slug: 'osteria-prova-nuova', confirmation: 'DEPUBBLICA MENU', operationKey: 'client-c1' });
    assert.equal(again.alreadyAbsent, true);
  });
});
