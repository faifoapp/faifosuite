import type { Translator } from '@faifoapp/ketjs'
import { labelFor } from './labels.ts'

type Refusal = { ok: false; errors: Array<{ code: string }> }

export type ElectronicInvoice =
  | {
      ok: true
      provider: string | null
      state: string
      revision: number
      supported: boolean
      requiresDraft: boolean
      current: boolean
      errorCode: string | null
      number: string | null
      issuedAt: string | null
      series: { picked?: string | null; planned?: string | null }
      document: { buyer: { name?: string | null; personName?: string | null; taxCode?: string | null } }
    }
  | Refusal

export const electronicInvoiceCommands = {
  draft: 'ketviet_einvoice.sendIssueDraft',
  issue: 'ketviet_einvoice.queueDocument',
} as const

export const actionsFor = (record: ElectronicInvoice | null) => {
  if (!record?.ok || !record.provider) return { draft: false, issue: false }
  const editable = ['editing', 'draft_sent', 'draft_failed'].includes(record.state)
  return {
    draft: record.supported && editable,
    issue: editable && (!record.requiresDraft || (record.state === 'draft_sent' && record.current)),
  }
}
export const invoiceCommandError = (_: Translator, code: string) => {
  const key = `ketviet_einvoice.error.${code}`
  return _.resolves(key) ? _(key) : labelFor(_)('commandFailed')
}
