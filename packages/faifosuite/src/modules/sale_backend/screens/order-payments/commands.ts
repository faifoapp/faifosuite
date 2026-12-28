import { moneyMinor, scaleOf } from '../../../account/money.ts'
import type { RecordDefinition } from '../../../../ui/client/record-runtime.tsx'
import { input } from '../order/shared.tsx'
import type { SaleOrderModalData } from '../order/types.ts'
import { canonicalPaymentAmount } from './amount.ts'
import { clearUploadedProof, rememberPaymentMethod } from './dialog-behavior.ts'
import { paymentReasonForm } from './form.ts'

const submittedMethods = new Map<string, string>()

const parseSourceIds = (raw: string): string[] =>
  raw
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)

export const paymentCommands: NonNullable<RecordDefinition<SaleOrderModalData>['commands']> = {
  collectPayment: {
    fn: 'sale.recordOrderPayment',
    refreshOnRefusal: true,
    input: (form, c) => {
      const payment = c.data.orderPayments
      const currency = payment?.currency ?? String(c.data.record.currency ?? 'VND')
      const totalMinor = payment ? moneyMinor(payment.total, scaleOf(currency)) : 0n
      const rawValue = String(form.get('value') ?? '')
      const normalized = canonicalPaymentAmount(rawValue, currency, totalMinor)
      const method = String(form.get('method') ?? '').trim()
      if (method) submittedMethods.set(c.data.draftId, method)
      const date = String(form.get('date') ?? '').trim() || c.data.paymentDate || ''
      const reference = String(form.get('reference') ?? '').trim()
      const proofAttachmentId = String(form.get('proofAttachmentId') ?? '').trim()
      const note = String(form.get('note') ?? '').trim()
      return {
        id: c.data.draftId,
        orderId: c.id,
        value: normalized ?? '0',
        method,
        ...(date ? { date } : {}),
        ...(reference ? { reference } : {}),
        ...(proofAttachmentId ? { proofAttachmentId } : {}),
        ...(note ? { note } : {}),
      }
    },
    navigate: (_value, c) => {
      const chosen = submittedMethods.get(c.data.draftId) ?? c.draft('method', '').trim()
      submittedMethods.delete(c.data.draftId)
      if (chosen) rememberPaymentMethod(c.data.paymentRememberKey, chosen)
      clearUploadedProof(c.id)
      return ''
    },
    after: 'reload',
  },
  requestRefund: {
    fn: 'sale.requestOrderRefund',
    refreshOnRefusal: true,
    input: (form, c) => {
      const payment = c.data.orderPayments
      const currency = payment?.currency ?? String(c.data.record.currency ?? 'VND')
      const scale = scaleOf(currency)
      const selectedRaw = String(form.get('selectedSourceIds') ?? '').trim()
      const sourceIds = selectedRaw
        ? parseSourceIds(selectedRaw)
        : (payment?.sources ?? []).map((source) => source.id)
      const selectedSources = (payment?.sources ?? []).filter((source) => sourceIds.includes(source.id))
      const capMinor = selectedSources.reduce((sum, source) => sum + moneyMinor(source.available, scale), 0n)
      const rawAmount = String(form.get('amount') ?? '')
      const normalized = canonicalPaymentAmount(rawAmount, currency, capMinor)
      const mode = String(form.get('refundMethodMode') ?? 'original')
      const method = String(form.get('method') ?? '').trim()
      const reason = String(form.get('reason') ?? '').trim()
      const useOriginalMethods = mode === 'original' && sourceIds.length > 1
      return {
        id: c.data.draftId,
        orderId: c.id,
        ...(sourceIds.length > 1
          ? { sourceIds, useOriginalMethods }
          : sourceIds.length === 1
            ? { sourceId: sourceIds[0] }
            : { sourceIds: [] }),
        amount: normalized ?? '0',
        ...(!useOriginalMethods && method ? { method } : {}),
        reason,
      }
    },
    after: 'reload',
  },
  cancelPayment: {
    fn: 'sale.cancelOrderPayment',
    form: paymentReasonForm,
    input: (form, c) => ({ ...input(form, ['reason']), id: c.dialog?.params.id }),
    after: 'reload',
  },
  approveRefund: {
    fn: 'sale.approveOrderRefund',
    input: (_form, c) => ({ id: c.dialog?.params.id }),
    after: 'reload',
  },
}
