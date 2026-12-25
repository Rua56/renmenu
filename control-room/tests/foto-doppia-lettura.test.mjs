import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { reconcilePhotoReadings } from '../cloudflare/functions/_lib/foto-doppia-lettura.js';

// Doppia lettura foto piatto/bottiglia: solo fixture finte, nessuna foto vera.
// Le letture hanno la forma di parseClassification (media.js): { kind, description, label }.
const bottiglia = (label, description = 'bottiglia sul banco') => ({ kind: 'bottiglia', description, label });
const piatto = (description) => ({ kind: 'piatto', description, label: {} });
const ETICHETTA = { nome: 'Ribolla Gialla', cantina: 'Cantina Finta', annata: '2024', vitigno: 'Ribolla gialla', denominazione: 'Collio', gradazione: '13,5%' };

describe('Doppia lettura foto · bottiglia', () => {
  it('accordo nome+cantina (maiuscole, accenti e un refuso tollerato): concordi e sure, etichetta intera', () => {
    const out = reconcilePhotoReadings(
      bottiglia({ ...ETICHETTA }),
      bottiglia({ nome: 'RIBOLLA GIALLA', cantina: 'Cantina Finta', annata: '2024', vitigno: 'Ribolla gialla', denominazione: 'Collio', gradazione: '13.5 % vol' })
    );
    assert.equal(out.stato, 'concordi');
    assert.equal(out.sure, true);
    assert.equal(out.kind, 'bottiglia');
    assert.equal(out.label.nome, 'Ribolla Gialla');
    assert.equal(out.label.cantina, 'Cantina Finta');
    assert.equal(out.label.annata, '2024');
    assert.deepEqual(out.campiDaVerificare, []);
    // Refuso di una lettera su parola lunga: identità concorde, grafia da verificare.
    const typo = reconcilePhotoReadings(bottiglia({ nome: 'Ribolla Gialla', cantina: 'Cantina Finta' }), bottiglia({ nome: 'Ribola Gialla', cantina: 'Cantina Finta' }));
    assert.equal(typo.stato, 'concordi');
    assert.equal(typo.sure, true);
    assert.ok(typo.campiDaVerificare.some((c) => c.campo === 'nome (grafia)'));
  });

  it('etichetta divergente (nome o cantina diversi): da-confermare, mai sure, entrambe le letture riportate', () => {
    const nomeDiverso = reconcilePhotoReadings(bottiglia({ ...ETICHETTA }), bottiglia({ ...ETICHETTA, nome: 'Friulano' }));
    assert.equal(nomeDiverso.stato, 'da-confermare');
    assert.equal(nomeDiverso.sure, false);
    assert.deepEqual(nomeDiverso.label, {}, 'nessuna etichetta scelta in silenzio');
    assert.ok(nomeDiverso.campiDaVerificare.some((c) => c.campo === 'nome' && c.letturaA === 'Ribolla Gialla' && c.letturaB === 'Friulano'));
    assert.equal(nomeDiverso.letture.length, 2);
    const cantinaDiversa = reconcilePhotoReadings(bottiglia({ ...ETICHETTA }), bottiglia({ ...ETICHETTA, cantina: 'Tenuta Altra' }));
    assert.equal(cantinaDiversa.sure, false);
    assert.ok(cantinaDiversa.campiDaVerificare.some((c) => c.campo === 'cantina'));
  });

  it('annata/gradazione divergenti: bottiglia sure ma campi da verificare e fuori dall’etichetta, mai scelti', () => {
    const out = reconcilePhotoReadings(
      bottiglia({ ...ETICHETTA }),
      bottiglia({ ...ETICHETTA, annata: '2023', gradazione: '12,5%' })
    );
    assert.equal(out.stato, 'concordi');
    assert.equal(out.sure, true, 'l’identità nome+cantina è concorde');
    assert.equal(out.label.annata, undefined, 'annata divergente non scelta');
    assert.equal(out.label.gradazione, undefined, 'gradazione divergente non scelta');
    assert.deepEqual(out.campiDaVerificare.map((c) => c.campo).sort(), ['annata', 'gradazione']);
    assert.match(out.motivo, /da verificare/);
    // Campo letto una volta sola: stesso trattamento, non entra in etichetta.
    const unaVolta = reconcilePhotoReadings(bottiglia({ nome: 'Ribolla Gialla', cantina: 'Cantina Finta', annata: '2024' }), bottiglia({ nome: 'Ribolla Gialla', cantina: 'Cantina Finta' }));
    assert.equal(unaVolta.sure, true);
    assert.equal(unaVolta.label.annata, undefined);
    assert.ok(unaVolta.campiDaVerificare.some((c) => c.campo === 'annata' && c.letturaB === null));
  });

  it('cantina mancante in una lettura o vitigno divergente: da-confermare, mai sure', () => {
    const senzaCantina = reconcilePhotoReadings(bottiglia({ nome: 'Ribolla Gialla' }), bottiglia({ nome: 'Ribolla Gialla', cantina: 'Cantina Finta' }));
    assert.equal(senzaCantina.stato, 'da-confermare');
    assert.equal(senzaCantina.sure, false);
    const vitigno = reconcilePhotoReadings(bottiglia({ ...ETICHETTA }), bottiglia({ ...ETICHETTA, vitigno: 'Friulano' }));
    assert.equal(vitigno.sure, false, 'vitigno diverso: potrebbe essere un altro vino');
    assert.ok(vitigno.campiDaVerificare.some((c) => c.campo === 'vitigno'));
  });
});

describe('Doppia lettura foto · piatto', () => {
  it('piatto concorde senza conferma: concordi ma MAI sure (regola esistente solo-da-foto)', () => {
    const out = reconcilePhotoReadings(piatto('frico con polenta'), piatto('Frico con polenta'), { filename: 'IMG_2041.jpg', testoCliente: 'questo è nuovo' });
    assert.equal(out.stato, 'concordi');
    assert.equal(out.sure, false);
    assert.equal(out.nome, 'frico con polenta');
    assert.match(out.motivo, /solo dalla foto/);
    // Anche senza contesto del tutto.
    assert.equal(reconcilePhotoReadings(piatto('tiramisù'), piatto('tiramisù in coppa')).sure, false);
  });

  it('piatto concorde con nome file concorde: sure; anche col testo del cliente che lo nomina', () => {
    const daFile = reconcilePhotoReadings(piatto('frico con polenta'), piatto('frico'), { filename: 'frico-con-polenta.jpg' });
    assert.equal(daFile.stato, 'concordi');
    assert.equal(daFile.sure, true);
    assert.equal(daFile.conferma.fonte, 'nome-file');
    const daTesto = reconcilePhotoReadings(piatto('frico con polenta'), piatto('frico con polenta'), { filename: 'IMG_2041.jpg', testoCliente: 'questo è il frico con polenta, foto nuova' });
    assert.equal(daTesto.sure, true);
    assert.equal(daTesto.conferma.fonte, 'testo-cliente');
  });

  it('nome file che indica un altro piatto («dentice.jpg» letto frico): mai sure, conflitto dichiarato', () => {
    const out = reconcilePhotoReadings(piatto('frico con polenta'), piatto('frico con polenta'), { filename: 'dentice.jpg' });
    assert.equal(out.sure, false);
    assert.match(out.motivo, /nome del file indica un altro piatto/);
  });

  it('piatti in disaccordo (frico / fritto non si equivalgono): da-confermare', () => {
    const out = reconcilePhotoReadings(piatto('frico con polenta'), piatto('fritto misto'), { filename: 'frico.jpg' });
    assert.equal(out.stato, 'da-confermare');
    assert.equal(out.sure, false);
    assert.ok(out.campiDaVerificare.some((c) => c.campo === 'nome'));
  });
});

describe('Doppia lettura foto · letture mancanti, foto multiple, altro', () => {
  it('letture mancanti o una sola valida: da-confermare, mai sure', () => {
    for (const [a, b] of [[null, null], [undefined, piatto('frico')], [bottiglia({ ...ETICHETTA }), null], [{ ok: false, reason: 'quota' }, piatto('frico')], [{ kind: 'astronave' }, piatto('frico')]]) {
      const out = reconcilePhotoReadings(a, b);
      assert.equal(out.stato, 'da-confermare');
      assert.equal(out.sure, false);
      assert.equal(out.letture.length, 2, 'entrambe le letture (anche vuote) restano per la Revisione');
    }
  });

  it('tre bottiglie in una foto: da-confermare anche se le letture concordano su una', () => {
    const out = reconcilePhotoReadings(
      bottiglia({ ...ETICHETTA }, 'tre bottiglie in fila sul banco'),
      bottiglia({ ...ETICHETTA }, 'tre bottiglie, etichetta Ribolla Gialla')
    );
    assert.equal(out.stato, 'da-confermare');
    assert.equal(out.sure, false);
    assert.match(out.motivo, /più bottiglie\/piatti/);
    const conteggio = reconcilePhotoReadings({ ...piatto('frico'), quantita: 3 }, piatto('frico'));
    assert.equal(conteggio.sure, false);
  });

  it('altro / menu / logo / locale e tipi in disaccordo: da-confermare, mai sure', () => {
    for (const kind of ['altro', 'menu', 'logo', 'locale']) {
      const out = reconcilePhotoReadings({ kind, description: 'foto', label: {} }, { kind, description: 'foto', label: {} });
      assert.equal(out.stato, 'da-confermare', kind);
      assert.equal(out.sure, false, kind);
    }
    const tipiDiversi = reconcilePhotoReadings(piatto('frico'), bottiglia({ ...ETICHETTA }));
    assert.equal(tipiDiversi.stato, 'da-confermare');
    assert.equal(tipiDiversi.sure, false);
    assert.equal(tipiDiversi.kind, null);
  });

  it('alias italiani tipo/descrizione/etichetta accettati come la forma di media.js', () => {
    const out = reconcilePhotoReadings(
      { tipo: 'bottiglia', descrizione: 'bottiglia', etichetta: { nome: 'Ribolla Gialla', cantina: 'Cantina Finta' } },
      { tipo: 'bottiglia', descrizione: 'bottiglia', etichetta: { nome: 'Ribolla Gialla', cantina: 'Cantina Finta' } }
    );
    assert.equal(out.sure, true);
    assert.equal(out.tipo, 'bottiglia');
    assert.equal(out.etichetta.nome, 'Ribolla Gialla');
  });
});
