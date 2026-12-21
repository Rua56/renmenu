import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { deployInfo, deployLine, practiceLabel } from '../cloudflare/functions/_lib/deploy-info.js';
import { buildImportBatch, buildUnlinkedReplyBatch, canonicalMessageId, isDirectMailCopy, replyReference, venueNameFromEvent } from '../cloudflare/functions/_lib/mail-import.js';
import { canonicalMessageId as scriptCanonical, isDirectMailCopy as scriptCopy } from '../staging/gmail-import.mjs';
import { proposeReplyChanges } from '../cloudflare/functions/_lib/approvals.js';
import { prepareUpdate } from '../cloudflare/functions/_lib/update.js';

const event = (over = {}) => ({ messageId: 'gmail123', headerMessageId: '<abc@x.it>', originalTo: 'RenMenu <menu@renmenu.com>', from: 'marco@example.it', to: 'renmenu1569@gmail.com', subject: 'Menu', text: 'Locale: Osteria Prova\nMenu nuovo', receivedAt: '2026-12-21T09:21:00.000Z', relevant: true, bodyComplete: true, hasAttachments: false, attachmentNames: [], ambiguous: false, ...over });
const menu = { id: 'osteria-prova', nome: 'Osteria Prova', sezioni: [
  { nome: { it: 'Dolci' }, voci: [{ nome: { it: 'Panna cotta ai frutti di bosco' }, prezzo: '5,50' }, { nome: { it: 'Strudel di mele' }, prezzo: '5,00' }] },
  { nome: { it: 'Bevande' }, voci: [{ nome: { it: 'Spritz' }, prezzo: '6,00' }] }
] };

describe('P0 affidabilità Jarvis', () => {
  it('deploy osservabile da env Cloudflare Pages, fallback chiaro', () => {
    assert.equal(deployInfo({ CF_PAGES_COMMIT_SHA: '6a99dc3d97f8', CF_PAGES_BRANCH: 'main' }).shortCommit, '6a99dc3');
    assert.match(deployLine({ CF_PAGES_COMMIT_SHA: '6a99dc3d97f8' }), /commit 6a99dc3/);
    assert.match(deployLine({}), /non esposto/);
  });
  it('etichetta pratica distinguibile', () => {
    const label = practiceLabel({ name: 'Osteria Prova', kind: 'aggiornamento', status: 'in_revisione', createdAt: '2026-12-21T08:21:00.000Z', referenceCode: 'RM-Z29Z3D', version: 3, items: 14 });
    assert.match(label, /Osteria Prova · aggiornamento · 21\/12 09:21 · in revisione · RM-Z29Z3D · bozza v3 · 14 voci/);
  });
  it('deduplica header con/senza parentesi e copia diretta display-name', () => {
    assert.equal(canonicalMessageId(event()), canonicalMessageId(event({ headerMessageId: 'abc@x.it' })));
    assert.equal(canonicalMessageId(event()), scriptCanonical(event({ headerMessageId: ' abc@x.it ' })));
    assert.equal(isDirectMailCopy(event()), true);
    assert.equal(scriptCopy(event({ originalTo: 'a@x.it, menu@renmenu.com' })), true);
    assert.equal(buildImportBatch(event()).error, 'DUPLICATE_DIRECT');
  });
  it('nome locale esplicito, non placeholder', () => {
    assert.equal(venueNameFromEvent(event()), 'Osteria Prova');
    const plan = buildImportBatch(event({ originalTo: 'renmenu1569@gmail.com' }));
    assert.ok(JSON.stringify(plan.batch).includes('Osteria Prova'));
    assert.ok(!JSON.stringify(plan.batch).includes('Nuovo contatto email'));
  });
  it('RM minuscolo e unlinked con audit anche senza pratica', () => {
    assert.equal(replyReference(event({ subject: 'Re: anteprima rif. rm-z29z3d' })), 'RM-Z29Z3D');
    const plan = buildUnlinkedReplyBatch(event({ subject: 'Re: rif. RM-Z29Z3D' }), null, 'REPLY_CODE_UNKNOWN');
    assert.equal(plan.kind, 'reply_unlinked');
    assert.equal(plan.batch.length, 2);
    assert.match(JSON.stringify(plan.batch), /REPLY_CODE_UNKNOWN/);
  });
  it('frase 21/12: spritz 5 e panna cotta rimossa nel diff update', () => {
    const text = "Buongiorno, sono Marco dell'Osteria Prova Jarvis. Da domani lo spritz lo facciamo a 5 euro e la panna cotta non la facciamo più. Il resto resta uguale. Grazie, Marco";
    const proposals = proposeReplyChanges(text, menu);
    assert.ok(proposals.some((p) => p.type === 'prezzo' && p.name === 'Spritz' && p.after === '5,00'));
    assert.ok(proposals.some((p) => p.type === 'rimuovi' && /Panna cotta/.test(p.name)));
    const out = prepareUpdate({ slug: 'osteria-prova', current: menu, sha: 'abc', sourceText: text, subject: 'Aggiornamento menu' });
    assert.equal(out.ok, true);
    const items = out.extraction.menu.sezioni.flatMap((s) => s.voci);
    assert.equal(items.find((v) => v.nome.it === 'Spritz').prezzo, '5,00');
    assert.ok(!items.some((v) => /Panna cotta/.test(v.nome.it)));
  });
});
