// The page of one close period as data: what its checks found, its locks, and the two ways it closes.
import type { Translator } from '@faifoapp/ketjs'
import type { PageBlock, PageCell } from '../../components/page-data.ts'
import type { AnyRow } from '../../route-kit.ts'
import { type CloseLinks, DRAFT_LISTS } from './links.ts'

type Documents = Record<string, Array<{ text: string; href: string }>>
export type Person = { id: string; name: string }

const t = (_: Translator, key: string, params?: Record<string, unknown>) =>
  _(`account_backend.${key}`, params)

const STATE_TONES = {
  open: 'warning',
  soft_closed: 'info',
  hard_closed: 'positive',
  reopened: 'neutral',
} as const
export const CLOSE_STATES = Object.keys(STATE_TONES) as Array<keyof typeof STATE_TONES>
export const closeTone = (state: unknown) => STATE_TONES[state as keyof typeof STATE_TONES] ?? 'neutral'

/**
 * What a check found, said where it can be acted on: drafts one line per list that still holds them,
 * each opening that list filtered to the period's drafts, and the balance check opening the trial
 * balance it was read from.
 */
const stepEvidence = (_: Translator, row: AnyRow, links: CloseLinks): PageCell => {
  const evidence = (row.evidence ?? {}) as AnyRow
  if (row.code === 'draft_moves') {
    const lists = (evidence.lists ?? {}) as Record<string, unknown>
    return {
      links: DRAFT_LISTS.filter((list) => Number(lists[list] ?? 0) > 0).map((list) => ({
        text: t(_, `close.drafts.${list}`, { count: Number(lists[list]) }),
        href: links.drafts?.[list],
      })),
    }
  }
  // Bank lines and cash counts left open up to the period end, each opening where it is finished.
  const count = Number(evidence.count ?? 0)
  if (row.code === 'bank_reconciled' && count > 0)
    return { links: [{ text: t(_, 'close.bankUnmatched', { count }), href: links.bank }] }
  if (row.code === 'cash_counted' && count > 0)
    return { links: [{ text: t(_, 'close.cashDifferences', { count }), href: links.cash }] }
  if (row.code === 'trial_balance' && links.trialBalance)
    return { links: [{ text: t(_, 'close.openTrialBalance'), href: links.trialBalance }] }
  return ''
}

const required = (_: Translator, row: AnyRow) => t(_, row.required ? 'yes' : 'no')

export const checklistBlock = (_: Translator, steps: AnyRow[], links: CloseLinks): PageBlock => ({
  kind: 'table',
  id: 'close-checklist',
  title: t(_, 'close.checklist'),
  description: t(_, 'close.checklistHint'),
  columns: [
    { key: 'check', label: t(_, 'close.check'), priority: 'primary', wide: true },
    { key: 'required', label: t(_, 'close.required') },
    { key: 'state', label: t(_, 'field.state'), kind: 'status' },
    { key: 'detail', label: t(_, 'close.evidence'), wide: true },
  ],
  rows: steps.map((row) => ({
    id: String(row.id ?? row.code),
    cells: {
      check: t(_, `close.check.${String(row.code)}`),
      required: required(_, row),
      state: {
        text: t(_, `wave1.state.${String(row.state)}`),
        tone: row.state === 'complete' ? 'positive' : row.required ? 'danger' : 'neutral',
      },
      detail: stepEvidence(_, row, links),
    },
  })),
  empty: { title: t(_, 'close.noChecks'), message: t(_, 'close.noChecksHint') },
})

/**
 * Each item the installed accounting standard supplied, named by the module that supplied it; one it
 * does not name is shown by its code.
 */
export const evidenceBlock = (_: Translator, evidence: AnyRow[], documents: Documents): PageBlock => ({
  kind: 'table',
  id: 'close-local-evidence',
  title: t(_, 'close.localEvidence'),
  description: t(_, 'close.localEvidenceHint'),
  columns: [
    { key: 'item', label: t(_, 'close.check'), priority: 'primary', wide: true },
    { key: 'required', label: t(_, 'close.required') },
    { key: 'documents', label: t(_, 'close.evidence') },
    { key: 'state', label: t(_, 'field.state'), kind: 'status' },
  ],
  rows: evidence.map((row) => {
    const name = `${String(row.provider)}.closeEvidence.${String(row.code)}`
    const count = ((row.evidence ?? {}) as AnyRow).count
    return {
      id: String(row.id),
      cells: {
        item: _.resolves(name) ? _(name) : String(row.code),
        required: required(_, row),
        documents: {
          links: [
            ...(typeof count === 'number' ? [{ text: String(count) }] : []),
            ...(documents[String(row.id)] ?? []),
          ],
        },
        state: {
          text:
            row.state !== 'passed' && !row.required
              ? t(_, 'close.advised')
              : t(_, `wave1.state.${String(row.state)}`),
          tone: row.state === 'passed' ? 'positive' : row.required ? 'danger' : 'warning',
        },
      },
    }
  }),
  empty: { title: t(_, 'close.noChecks'), message: t(_, 'close.noChecksHint') },
})

const LOCK_KINDS = ['invoices', 'bills', 'payments', 'entries'] as const

/**
 * What the period locks ahead of the rest while it is open, and who may still post once it is soft
 * closed (D16). The chief accountant sets both; anyone else reads them.
 */
export const controlsBlock = (
  _: Translator,
  period: AnyRow,
  options: { sets: boolean; people: Person[]; action: string },
): PageBlock => {
  const kinds = (period.lockedKinds as string[] | null) ?? []
  const posters = (period.softPosters as string[] | null) ?? []
  const nameOf = (id: string) => options.people.find((person) => person.id === id)?.name ?? id
  const words = { title: t(_, 'close.controls'), description: t(_, 'close.controlsHint') }
  if (!options.sets)
    return {
      kind: 'details',
      ...words,
      items: [
        {
          id: 'lockedKinds',
          label: t(_, 'close.lockedKinds'),
          value: kinds.map((kind) => t(_, `close.kind.${kind}`)).join(', ') || t(_, 'close.noControls'),
        },
        {
          id: 'softPosters',
          label: t(_, 'close.softPosters'),
          value: posters.map(nameOf).join(', ') || t(_, 'close.noControls'),
        },
      ],
    }
  return {
    kind: 'form',
    ...words,
    form: {
      id: 'close-controls-form',
      action: options.action,
      method: 'post',
      submit: t(_, 'close.saveControls'),
      submitVariant: 'secondary',
      hidden: { action: 'controls', expectedRevision: String(period.revision) },
      fields: [
        {
          name: 'lockedKinds',
          label: t(_, 'close.lockedKinds'),
          type: 'checkbox-group',
          span: 'full',
          options: LOCK_KINDS.map((kind) => ({
            name: `kind.${kind}`,
            value: '1',
            label: t(_, `close.kind.${kind}`),
            checked: kinds.includes(kind),
          })),
        },
        {
          name: 'softPosters',
          label: t(_, 'close.softPosters'),
          type: 'checkbox-group',
          span: 'full',
          help: t(_, 'close.softPostersHint'),
          options: [
            ...options.people,
            // Someone named before who is no longer listed stays visible, so saving keeps them.
            ...posters
              .filter((id) => !options.people.some((person) => person.id === id))
              .map((id) => ({ id, name: id })),
          ].map((person) => ({
            name: `poster.${person.id}`,
            value: '1',
            label: person.name,
            checked: posters.includes(person.id),
          })),
        },
      ],
    },
  }
}
