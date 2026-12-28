import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TICK_CYCLE, fixedTickGroup, parseTickState, planTick } from '../cloudflare/functions/_lib/tick-scheduler.js';

// Mezzogiorno UTC di un mercoledì: fuori da ogni finestra fissa (13:00/14:00 a Roma).
const T0 = Date.parse('2026-12-30T12:00:00.000Z');
const min = (n) => T0 + n * 60_000;

describe('rotazione tick Jarvis (limite CPU piano gratuito)', () => {
  it('un gruppo per minuto, pratiche ogni 2, bozze ogni 4, missioni e relazioni ogni 8', () => {
    let state = parseTickState(null);
    const runs = [];
    for (let n = 0; n < 16; n += 1) {
      const plan = planTick(state, min(n));
      assert.equal(plan.run.length, 1);
      runs.push(plan.run[0]);
      state = plan.state;
    }
    assert.deepEqual(runs.slice(0, 8), TICK_CYCLE);
    assert.deepEqual(runs.slice(8), TICK_CYCLE);
    assert.equal(runs.filter((g) => g === 'pratiche').length, 8);
    assert.equal(runs.filter((g) => g === 'bozze').length, 4);
    assert.equal(runs.filter((g) => g === 'missioni').length, 2);
    assert.equal(runs.filter((g) => g === 'relazioni').length, 2);
  });

  it('nessun gruppo affamato su una giornata simulata fuori dalle finestre fisse', () => {
    let state = parseTickState(null);
    const count = {};
    // 10:00-20:00 UTC: a Roma 11:00-21:00, nessuna finestra fissa.
    for (let n = 0; n < 600; n += 1) {
      const plan = planTick(state, Date.parse('2026-12-30T10:00:00.000Z') + n * 60_000);
      count[plan.run[0]] = (count[plan.run[0]] || 0) + 1;
      state = plan.state;
    }
    assert.equal(count.pratiche, 300);
    assert.equal(count.bozze, 150);
    assert.equal(count.missioni, 75);
    assert.equal(count.relazioni, 75);
  });

  it('doppio tick nello stesso minuto non riesegue nulla', () => {
    const first = planTick(parseTickState(null), min(0));
    const second = planTick(first.state, min(0) + 30_000);
    assert.deepEqual(second.run, []);
    assert.equal(second.skipped, 'stesso-minuto');
    const third = planTick(second.state, min(1));
    assert.deepEqual(third.run, ['bozze']);
  });

  it('gruppo in ritardo oltre due cicli salta la fila, poi la rotazione riprende', () => {
    let state = parseTickState(null);
    for (let n = 0; n < 8; n += 1) state = planTick(state, min(n)).state;
    // Orologio fermo 30 minuti: al riavvio gira il gruppo più in ritardo (missioni, minuto 3).
    const plan = planTick(state, min(38));
    assert.deepEqual(plan.run, ['missioni']);
    // Il minuto dopo tocca al successivo più in ritardo, senza perdere il filo della rotazione.
    const next = planTick(plan.state, min(39));
    assert.deepEqual(next.run, ['bozze']);
  });

  it('lavori a orario fisso in esclusiva: backup alle 3, briefing alle 8, riflessione lunedì 8:15', () => {
    // 3:30 a Roma in inverno = 2:30 UTC; 8:05 a Roma = 7:05 UTC (mercoledì).
    assert.equal(fixedTickGroup(Date.parse('2026-12-30T02:30:00.000Z')), 'backup');
    assert.equal(fixedTickGroup(Date.parse('2026-12-30T07:05:00.000Z')), 'briefing');
    // Domenica 8:05 a Roma: niente briefing.
    assert.equal(fixedTickGroup(Date.parse('2027-01-03T07:05:00.000Z')), null);
    // Lunedì 8:20 a Roma: riflessione (dentro il gruppo briefing).
    assert.equal(fixedTickGroup(Date.parse('2026-12-28T07:20:00.000Z')), 'briefing');
    // Mercoledì 8:20 a Roma: fuori finestra, rotazione normale.
    assert.equal(fixedTickGroup(Date.parse('2026-12-30T07:20:00.000Z')), null);
    // Ora legale: 3:30 a Roma in estate = 1:30 UTC.
    assert.equal(fixedTickGroup(Date.parse('2027-07-01T01:30:00.000Z')), 'backup');
  });

  it('la finestra fissa non consuma il turno di rotazione', () => {
    const state = parseTickState(null);
    const plan = planTick(state, Date.parse('2026-12-30T02:30:00.000Z'));
    assert.deepEqual(plan.run, ['backup']);
    assert.equal(plan.state.i, 0);
    const after = planTick(plan.state, Date.parse('2026-12-30T04:00:00.000Z'));
    assert.deepEqual(after.run, ['pratiche']);
  });

  it('stato assente, corrotto o con chiavi ignote riparte pulito', () => {
    for (const raw of [null, '', 'non-json', '[]', '{"i":-3,"last":{"pratiche":"x","altro":5}}']) {
      const state = parseTickState(raw);
      assert.equal(state.i, 0);
      assert.deepEqual(state.last, {});
      assert.equal(state.readEmpty, true);
    }
    const kept = parseTickState('{"i":3,"lastMinute":10,"last":{"bozze":9},"readEmpty":false}');
    assert.equal(kept.i, 3);
    assert.equal(kept.last.bozze, 9);
    assert.equal(kept.readEmpty, false);
  });

  it('orologio che torna indietro non blocca la rotazione', () => {
    let state = parseTickState(null);
    state = planTick(state, min(10)).state;
    const plan = planTick(state, min(5));
    assert.equal(plan.run.length, 1);
  });
});

import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { onRequest as hook } from '../cloudflare/functions/jarvis-hook/[[route]].js';

describe('hook tick con rotazione', () => {
  function env() {
    const sqlite = new DatabaseSync(':memory:');
    const dir = new URL('../cloudflare/migrations/', import.meta.url);
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      sqlite.exec(readFileSync(new URL(file, dir), 'utf8'));
    }
    const DB = {
      prepare(sql) {
        return { bind(...params) {
          const statement = sqlite.prepare(sql);
          return {
            first: async () => statement.get(...params) || null,
            all: async () => ({ results: statement.all(...params).map((row) => ({ ...row })) }),
            run: async () => ({ meta: { changes: statement.run(...params).changes } }),
          };
        } };
      },
      batch: async (statements) => { for (const s of statements) await s.run(); },
    };
    return { sqlite, env: { DB, JARVIS_CLOCK_SECRET: 'segreto-test', BUCKET: null, AI: null } };
  }
  const tick = (e, secret = 'segreto-test') => hook({
    request: new Request('https://renmenu-jarvis-stage.pages.dev/jarvis-hook/tick', {
      method: 'POST', headers: { 'X-Jarvis-Clock': secret },
    }),
    env: e,
  });

  it('segreto sbagliato: 403 e nessuno stato scritto', async () => {
    const { sqlite, env: e } = env();
    const res = await tick(e, 'sbagliato');
    assert.equal(res.status, 403);
    assert.equal(sqlite.prepare("SELECT value FROM jarvis_settings WHERE key='tick_rotation'").get(), undefined);
  });

  it('un gruppo per minuto, stato persistito, secondo tick nello stesso minuto saltato', async () => {
    const { sqlite, env: e } = env();
    const first = await (await tick(e)).json();
    assert.equal(first.ok, true);
    assert.ok(['pratiche', 'bozze', 'missioni', 'relazioni', 'briefing', 'backup'].includes(first.group));
    const saved = JSON.parse(sqlite.prepare("SELECT value FROM jarvis_settings WHERE key='tick_rotation'").get().value);
    assert.equal(saved.lastMinute, Math.floor(Date.now() / 60_000));
    const second = await (await tick(e)).json();
    assert.equal(second.ok, true);
    assert.equal(second.group, null);
    assert.equal(second.skipped, 'stesso-minuto');
  });
});

import { readingTestStep } from '../cloudflare/functions/_lib/reading-test.js';

describe('prova di lettura senza sprechi', () => {
  it('senza prova in corso non carica la configurazione Gemini (niente decifratura a vuoto)', async () => {
    let loaded = 0;
    const db = { prepare: () => ({ bind: () => ({ first: async () => null }) }) };
    const step = await readingTestStep(db, {}, { gemini: async () => { loaded += 1; return null; } });
    assert.equal(step, null);
    assert.equal(loaded, 0);
  });
});
