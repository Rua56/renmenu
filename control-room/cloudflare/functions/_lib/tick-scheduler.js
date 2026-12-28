// Rotazione del tick di Jarvis per il piano gratuito Cloudflare (10 ms CPU/invocazione).
// Prima ogni minuto giravano tutti i sottosistemi in sequenza: 1.033 errori «Exceeded CPU»
// in 24 ore (dashboard, 28 dicembre 2026). Ora ogni minuto gira UN gruppo solo:
// le pratiche/foto ogni 2 minuti, le bozze ogni 4, missioni e relazioni ogni 8.
// I lavori a orario fisso (backup 3:00, briefing 8:00, riflessione lunedì 8:15) hanno
// la precedenza nella loro finestra e la rotazione riprende dopo: nessuna coda si perde,
// perché ogni sottosistema legge il suo lavoro dal database quando arriva il suo turno.
// Modulo puro: stato JSON in jarvis_settings, ora iniettata, nessuna importazione di DB.
export const TICK_STATE_KEY = 'tick_rotation';
export const TICK_CYCLE = ['pratiche', 'bozze', 'pratiche', 'missioni', 'pratiche', 'bozze', 'pratiche', 'relazioni'];
const GROUPS = [...new Set(TICK_CYCLE)];
// Oltre due cicli senza girare un gruppo diventa urgente e salta la fila (anti-affamamento
// se l'orologio salta minuti o una finestra fissa occupa la rotazione).
const OVERDUE_MINUTES = TICK_CYCLE.length * 2;

export function parseTickState(raw) {
  let saved = null;
  try { saved = JSON.parse(raw || 'null'); } catch { saved = null; }
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
  const last = {};
  if (saved.last && typeof saved.last === 'object') {
    for (const group of GROUPS) if (Number.isFinite(saved.last[group])) last[group] = saved.last[group];
  }
  return {
    i: Number.isInteger(saved.i) && saved.i >= 0 ? saved.i % TICK_CYCLE.length : 0,
    lastMinute: Number.isFinite(saved.lastMinute) ? saved.lastMinute : null,
    last,
    // La prova di lettura gira solo se l'ultimo giro pratiche non ha trovato foto vere.
    readEmpty: saved.readEmpty !== false,
  };
}

// Ora di Roma (giorno settimana, ora, minuto) senza dipendere dal fuso del Worker.
const ROME_FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Rome', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
});
function romeParts(nowMs) {
  const parts = ROME_FORMAT.formatToParts(new Date(nowMs));
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return { weekday: get('weekday'), hour: Number(get('hour')) % 24, minute: Number(get('minute')) };
}

// Lavori a orario fisso: finestre già presidiate dai sottosistemi stessi (backupDue,
// briefingDue, reflectionDue), qui serve solo dare loro il minuto in esclusiva.
export function fixedTickGroup(nowMs) {
  const { weekday, hour, minute } = romeParts(nowMs);
  if (hour === 3) return 'backup';
  if (hour === 8 && minute < 15 && weekday !== 'Sun') return 'briefing';
  if (hour === 8 && minute >= 15 && minute < 30 && weekday === 'Mon') return 'briefing';
  return null;
}

// Piano per questo minuto. Idempotente: due tick nello stesso minuto, il secondo non
// riesegue nulla. Lo stato va persistito PRIMA di eseguire (claim): se l'invocazione
// viene interrotta dalla CPU, il gruppo aspetta il prossimo giro e le code restano in DB.
export function planTick(state, nowMs) {
  const minute = Math.floor(nowMs / 60_000);
  if (state.lastMinute === minute) return { run: [], state, skipped: 'stesso-minuto' };
  const fixed = fixedTickGroup(nowMs);
  let group = fixed;
  let i = state.i;
  if (!group) {
    const overdue = GROUPS
      .filter((g) => state.last[g] != null && minute - state.last[g] > OVERDUE_MINUTES)
      .sort((a, b) => state.last[a] - state.last[b])[0];
    group = overdue || TICK_CYCLE[i];
    if (!overdue) i = (i + 1) % TICK_CYCLE.length;
  }
  const next = {
    i,
    lastMinute: minute,
    last: GROUPS.includes(group) ? { ...state.last, [group]: minute } : state.last,
    readEmpty: state.readEmpty,
  };
  return { run: [group], state: next, skipped: null };
}
