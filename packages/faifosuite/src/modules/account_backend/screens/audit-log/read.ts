// What the audit log says about each event: names instead of ids, days in the company's time zone,
// and the fields an edit changed. The domain row carries none of these.
import type { ServeContext, Translator } from '@faifoapp/ketjs'
import { formatDateTime } from '../../../../ui/index.ts'
import { recordModalHref } from '../../../../ui/record-islands.tsx'
import { inScope } from '../../../../ui/scope.ts'
import { optionalRead } from '../../../backend/optional-read.ts'
import type { AnyRow } from '../../../backend/row-list.ts'
import { timezoneOf } from '../../../backend/screen.ts'
import type { Req } from '../../page.ts'
import { ACCOUNT_KIND, ACCOUNTS_PATH } from '../accounts/paths.ts'
import { JOURNAL_KIND, JOURNALS_PATH } from '../journals/paths.ts'
import { canonicalMovePath } from '../move/routes.ts'
import { TERM_KIND, TERMS_PATH } from '../payment-terms/paths.ts'
import { labelOf } from '../shared.tsx'
import { TAX_KIND, TAXES_PATH } from '../taxes/paths.ts'
import type { AuditEventData } from './modal.tsx'

/** The selection group each enumerated configuration field is labelled by. */
const EDIT_SELECTIONS: Record<string, string> = {
  accountType: 'accountType',
  type: 'journalType',
  typeTaxUse: 'taxUse',
  amountType: 'taxAmountType',
}

// Each catalogue edits a record in a modal over its own list.
const CATALOGUES: Record<string, { path: string; kind: string }> = {
  account: { path: ACCOUNTS_PATH, kind: ACCOUNT_KIND },
  journal: { path: JOURNALS_PATH, kind: JOURNAL_KIND },
  tax: { path: TAXES_PATH, kind: TAX_KIND },
  paymentTerm: { path: TERMS_PATH, kind: TERM_KIND },
}

export type AuditEventRow = AnyRow & {
  actorName: string
  subjectName: string
  when: string
  day: string
}

const controlsOf = (row: AnyRow) => (row.details ?? {}) as { before?: AnyRow; after?: AnyRow }
const listed = (value: unknown) => (Array.isArray(value) ? value : [])

export const readAuditLog = async (read: { ctx: ServeContext; url: URL; req: Req; _: Translator }) => {
  const { ctx, url, req, _ } = read
  const timezone = await timezoneOf(ctx, url, req)
  const events = (await ctx.call('account.listAuditEvents', {}, url, req)) as AnyRow[]
  // A change of a period's locks names people too: the ones who may still post.
  const posters = events
    .filter((row) => row.action === 'controlsChanged')
    .flatMap((row) => [
      ...listed(controlsOf(row).before?.softPosters),
      ...listed(controlsOf(row).after?.softPosters),
    ])
  // An edit to the configuration names the record it changed and any account it points at.
  const edits = events.some((row) => row.action === 'updated')
  // Names are a courtesy: a reader allowed the log but not the users or the journals still sees
  // every event, by id.
  const optional = (name: string, input: AnyRow = {}) =>
    optionalRead<AnyRow[]>(ctx, name, input, url, req, [])
  const catalogue = (name: string) =>
    edits ? optional(name, { includeArchived: true }) : Promise.resolve([])
  const [moves, journals, closes, users, accounts, taxes, terms] = await Promise.all([
    optional('account.listMoves'),
    optional('account.listJournals', { includeArchived: true }),
    optional('account.listClosePeriods'),
    optional('user.listUsers', {
      ids: [...new Set([...events.map((row) => row.actorId), ...posters].filter(Boolean).map(String))],
      includeArchived: true,
    }),
    catalogue('account.listAccounts'),
    catalogue('account.listTaxes'),
    catalogue('account.listPaymentTerms'),
  ])
  const names = (rows: AnyRow[], name: (row: AnyRow) => unknown) =>
    new Map(rows.map((row) => [String(row.id), String(name(row) ?? row.id)]))
  const accountName = names(accounts, (row) => `${String(row.code)} · ${String(row.name)}`)
  const journalName = names(journals, (row) => row.name ?? row.code)
  const userName = names(users, (row) => row.name ?? row.login)
  const closeKey = names(closes, (row) => row.periodKey)
  const catalogueName: Record<string, Map<string, string>> = {
    account: accountName,
    journal: journalName,
    tax: names(taxes, (row) => row.name),
    paymentTerm: names(terms, (row) => row.name),
  }
  const moveById = new Map(moves.map((row) => [String(row.id), row]))
  const moveName = (id: unknown) => {
    const move = moveById.get(String(id))
    return move ? String(move.name || move.id) : String(id)
  }
  const moveHref = (id: unknown) => {
    const move = moveById.get(String(id))
    return move ? canonicalMovePath(move, url) : null
  }
  const subjectName = (row: AnyRow) => {
    const id = String(row.subjectId)
    if (row.subjectType === 'move') return moveName(id)
    if (row.subjectType === 'closePeriod')
      return `${_('account_backend.close.period')} ${closeKey.get(id) ?? id}`
    if (row.subjectType === 'defaults') return _('account_backend.menu.defaults')
    return catalogueName[String(row.subjectType)]?.get(id) ?? id
  }
  const subjectHref = (row: AnyRow) => {
    const id = String(row.subjectId)
    if (row.subjectType === 'move') return moveHref(id)
    if (row.subjectType === 'closePeriod')
      return inScope(url, `/admin/accounting/period-closes/${encodeURIComponent(id)}`)
    if (row.subjectType === 'defaults') return inScope(url, '/admin/accounting/defaults')
    const target = CATALOGUES[String(row.subjectType)]
    return target ? recordModalHref(new URL(inScope(url, target.path), url), { kind: target.kind, id }) : null
  }
  // A civil date is already the day; an instant is read in the company's time zone.
  const civil = (value: string) => value.length <= 10
  const dayOf = (value: string) =>
    civil(value) ? value : new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date(value))
  const whenOf = (value: string) =>
    civil(value)
      ? formatDateTime(_.locale, new Date(`${value}T00:00:00Z`), { dateStyle: 'short', timeZone: 'UTC' })
      : formatDateTime(_.locale, new Date(value), {
          dateStyle: 'short',
          timeStyle: 'short',
          timeZone: timezone,
        })
  const rows: AuditEventRow[] = events
    .map((row) => ({
      ...row,
      actorName: row.actorId
        ? (userName.get(String(row.actorId)) ?? String(row.actorId))
        : _('account_backend.audit.system'),
      subjectName: subjectName(row),
      when: whenOf(String(row.createdAt ?? '')),
      day: dayOf(String(row.createdAt ?? '')),
    }))
    .sort(
      (a: AnyRow, b: AnyRow) =>
        String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')) ||
        String(b.id).localeCompare(String(a.id)),
    )

  // A change of a period's locks reads as what it was and what it became.
  const controlDetails = (event: AnyRow): AuditEventData['details'] => {
    const none = _('account_backend.close.noControls')
    const kinds = (held: unknown) =>
      listed(held)
        .map((kind) => _(`account_backend.close.kind.${String(kind)}`))
        .join(', ') || none
    const people = (held: unknown) =>
      listed(held)
        .map((id) => userName.get(String(id)) ?? String(id))
        .join(', ') || none
    const { before, after } = controlsOf(event)
    return [
      {
        id: 'lockedKinds',
        label: _('account_backend.close.lockedKinds'),
        value: `${kinds(before?.lockedKinds)} → ${kinds(after?.lockedKinds)}`,
      },
      {
        id: 'softPosters',
        label: _('account_backend.close.softPosters'),
        value: `${people(before?.softPosters)} → ${people(after?.softPosters)}`,
      },
    ]
  }
  const readable = (key: string, value: unknown) => {
    if (value === null || value === undefined || value === '') return '—'
    if (typeof value === 'boolean') return _(value ? 'account_backend.yes' : 'account_backend.no')
    if (/[aA]ccountId$/.test(key)) return accountName.get(String(value)) ?? String(value)
    // An enumerated field reads by the label its picker shows.
    const group = EDIT_SELECTIONS[key]
    return group ? labelOf(_, group, value) : String(value)
  }
  const changesOf = (event: AnyRow): AuditEventData['changes'] => {
    if (event.action !== 'updated') return []
    const { before, after } = controlsOf(event)
    return Object.keys(after ?? {}).map((key) => ({
      id: key,
      label: _.resolves(`account_backend.field.${key}`) ? _(`account_backend.field.${key}`) : key,
      before: readable(key, before?.[key]),
      after: readable(key, after?.[key]),
    }))
  }
  // The subject and the related document are already named above the details; repeating them under
  // another label made one entry look like two.
  const otherDetails = (event: AnyRow): AuditEventData['details'] =>
    Object.entries((event.details ?? {}) as AnyRow)
      .filter(
        ([, value]) =>
          value != null &&
          value !== '' &&
          typeof value !== 'object' &&
          String(value) !== String(event.subjectId) &&
          String(value) !== String(event.relatedId ?? ''),
      )
      .map(([key, value]) => {
        const label = _.resolves(`account_backend.audit.detail.${key}`)
          ? _(`account_backend.audit.detail.${key}`)
          : key
        if (key === 'journalId')
          return { id: key, label, value: journalName.get(String(value)) ?? String(value) }
        if (moveById.has(String(value)))
          return { id: key, label, value: moveName(value), href: moveHref(value) }
        return { id: key, label, value: String(value) }
      })

  const detail = (event: AuditEventRow): AuditEventData => ({
    title: `${labelOf(_, 'auditAction', event.action)} · ${event.subjectName}`,
    action: String(event.action),
    facts: [
      { id: 'when', label: _('account_backend.audit.when'), value: event.when },
      { id: 'actor', label: _('account_backend.audit.actor'), value: event.actorName },
      {
        id: 'action',
        label: _('account_backend.audit.action'),
        value: labelOf(_, 'auditAction', event.action),
      },
      {
        id: 'subject',
        label: _('account_backend.audit.subject'),
        value: `${labelOf(_, 'auditSubject', event.subjectType)} · ${event.subjectName}`,
        href: subjectHref(event),
      },
      {
        id: 'accountingDate',
        label: _('account_backend.field.accountingDate'),
        value: String(event.accountingDate ?? '—').slice(0, 10),
      },
      { id: 'reason', label: _('account_backend.audit.reason'), value: String(event.reason ?? '—') },
      ...(event.relatedId
        ? [
            {
              id: 'related',
              label: _('account_backend.audit.related'),
              value: moveName(event.relatedId),
              href: moveHref(event.relatedId),
            },
          ]
        : []),
    ],
    changes: changesOf(event),
    details: event.action === 'controlsChanged' ? controlDetails(event) : otherDetails(event),
  })
  return { rows, detail }
}
