// @ts-nocheck Shared by the server render, the browser and the design mock; its tests exercise it.
// How a CRM sales screen names its state. An address is a query naming the screen (`screen=lead-detail&id=…`);
// `routes.mjs` turns it into an admin URL and back.

export const salesTitles = {
  overview: ['Tổng quan CRM', 'CRM overview'],
  pipeline: ['Pipeline CRM', 'CRM pipeline'],
  cases: ['Hồ sơ bán hàng', 'Sales records'],
  'lead-new': ['Tạo hồ sơ bán hàng', 'Create sales record'],
  'lead-detail': ['Hồ sơ bán hàng', 'Sales record'],
  'activity-planner': ['Công việc & lịch', 'Activities & calendar'],
  'crm-settings': ['Cấu hình CRM', 'CRM configuration'],
  'crm-team': ['Đội nhóm', 'Teams'],
}
export const salesTitle = (screen, lang) =>
  (salesTitles[screen] ?? salesTitles.overview)[lang === 'en' ? 1 : 0]

// The language and the scope travel between screens; a screen's own filters stay on it.
const scopeKeys = ['lang', 'company', 'companies', 'branch', 'branches']
const carried = ['viewer', 'role', 'writeScenario', ...scopeKeys]
// One-shot state: a dialog, a reply, a notice. A link never carries it unless it names it.
const transient = [
  'error',
  'notice',
  'modal',
  'panel',
  'dialog',
  'record',
  'resolve',
  'ids',
  'preview',
  'activity',
  'template',
  'stage',
  'target',
  'memberId',
  'configId',
  'group',
  'scenario',
  'quote',
]
// `stage`, `group` and `open` filter and group the record list; there they are the list's own state.
const listState = new Set(['stage', 'group', 'open'])
// View state of a page already drawn: following it changes the page, not its data.
export const softParams = ['peek', 'tab', 'bucket']

/** Identity of the data read. Soft keys belong only to the current address, never to cached data. */
export const salesDataQuery = (query) => {
  const params = new URLSearchParams(query)
  for (const key of softParams) params.delete(key)
  params.sort()
  return params.toString()
}

/** The address of `screen`, from the current one: `extra` sets keys, and null or "" removes them. */
export const salesQuery = (screen, query, extra = {}) => {
  const from = new URLSearchParams(query),
    next = new URLSearchParams({ screen })
  if (from.get('screen') === screen) {
    for (const [key, value] of from)
      if (key !== 'screen' && (!transient.includes(key) || (screen === 'cases' && listState.has(key))))
        next.append(key, value)
  } else for (const key of carried) for (const value of from.getAll(key)) next.append(key, value)
  for (const [key, value] of Object.entries(extra))
    if (value === null || value === undefined || value === '') next.delete(key)
    else next.set(key, String(value))
  return next.toString()
}

// Which address keys change what a screen reads. A dialog drawn from data the page already holds opens
// without a read.
const dialogKeys = [
  'dialog',
  'activity',
  'quote',
  'template',
  'target',
  'memberId',
  'configId',
  'group',
  'stage',
  'resolve',
  'error',
  'notice',
]
/** The address a screen's read answers, without the keys that only choose what is drawn from it. */
export const salesModelQuery = (query) => {
  const params = new URLSearchParams(salesDataQuery(query)),
    screen = params.get('screen'),
    dialog = params.get('dialog')
  // The list's rows are their own read; the page needs only what its dialogs show.
  if (screen === 'cases') {
    const kept = ['screen', 'ids', 'preview', ...scopeKeys]
    for (const key of new Set(params.keys())) if (!kept.includes(key)) params.delete(key)
    if (['import', 'bulk'].includes(dialog)) params.set('dialog', dialog)
    params.sort()
    return params.toString()
  }
  // The board and the planner read a record only while a dialog about it is open.
  const about = ['pipeline', 'activity-planner'].includes(screen) && params.get('id') && params.get('dialog')
  const editsTeam = screen === 'crm-team' && params.get('dialog') === 'config'
  for (const key of [...dialogKeys, 'returnTo']) params.delete(key)
  if (about) params.set('dialog', 'record')
  else if (screen !== 'lead-detail') params.delete('id')
  if (editsTeam) params.set('dialog', 'config')
  // The planner holds every open activity of its filters; words narrow them on the page.
  if (screen === 'activity-planner') params.delete('q')
  params.sort()
  return params.toString()
}

/** A way back that stays inside the CRM screens; anything else falls back to the list. */
export const safeReturn = (routes, value, fallback) => {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return fallback
  const url = new URL(value, 'http://ket.local')
  return url.origin === 'http://ket.local' && routes.parse(url) ? value : fallback
}
