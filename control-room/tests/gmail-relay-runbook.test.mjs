import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';

const guide = readFileSync(new URL('../docs/gmail-trigger-relay.md', import.meta.url), 'utf8');

describe('Gmail Trigger relay runbook P0', () => {
  it('indica lo script come unica via, senza batch D1 incorporato divergente', () => {
    assert.match(guide, /gmail-import\.mjs/);
    assert.doesNotMatch(guide, /INSERT INTO external_events/);
    assert.doesNotMatch(guide, /const e = \{ messageId: 'ID_GMAIL_STABILE'/);
  });
  it('richiede headerMessageId, originalTo, reference e venueName attestato', () => {
    for (const field of ['headerMessageId', 'originalTo', 'reference', 'venueName']) assert.match(guide, new RegExp(field));
    assert.match(guide, /mai nuova pratica/);
    assert.match(guide, /copia dell'ingresso diretto/);
  });
});
