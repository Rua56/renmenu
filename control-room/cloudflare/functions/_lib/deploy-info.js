// Osservabilità deploy P0: Cloudflare Pages espone CF_PAGES_* a runtime/build.
// Se mancano, lo diciamo chiaramente invece di inventare un commit.
export function deployInfo(env = {}) {
  const commit = String(env.CF_PAGES_COMMIT_SHA || env.COMMIT_SHA || env.GIT_COMMIT_SHA || '').trim();
  const branch = String(env.CF_PAGES_BRANCH || env.GIT_BRANCH || '').trim();
  const url = String(env.CF_PAGES_URL || '').trim();
  const environment = String(env.CF_PAGES_ENVIRONMENT || env.ENVIRONMENT || env.NODE_ENV || (url.includes('stage') ? 'staging' : '')).trim();
  const deployedAt = String(env.CF_PAGES_DEPLOYMENT_TIME || env.DEPLOYED_AT || '').trim();
  return {
    commit: commit || null,
    shortCommit: commit ? commit.slice(0, 7) : null,
    branch: branch || null,
    environment: environment || null,
    url: url || null,
    deployedAt: deployedAt || null,
    known: Boolean(commit)
  };
}
export function deployLine(env = {}) {
  const info = deployInfo(env);
  if (!info.known) return 'Deploy: commit non esposto da Cloudflare Pages (CF_PAGES_COMMIT_SHA assente): non posso provare quale versione è online.';
  return `Deploy: commit ${info.shortCommit}${info.branch ? ` su ${info.branch}` : ''}${info.environment ? ` · ${info.environment}` : ''}${info.deployedAt ? ` · ${info.deployedAt}` : ''}.`;
}
const KIND = { nuovo: 'nuovo menu', aggiornamento: 'aggiornamento', prezzo: 'aggiornamento prezzo', altro: 'da classificare' };
export function practiceLabel({ name, subject, kind, status, createdAt, updatedAt, referenceCode, items, version } = {}) {
  const when = createdAt || updatedAt;
  let date = '';
  if (when && Number.isFinite(Date.parse(when))) {
    date = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(when)).replace(',', '');
  }
  return [name || subject || 'Pratica', KIND[kind] || kind, date, status ? String(status).replace(/_/g, ' ') : '', referenceCode, version ? `bozza v${version}` : '', items ? `${items} voci` : '']
    .filter(Boolean).join(' · ');
}
