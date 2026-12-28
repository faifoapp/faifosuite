import { validateForm } from '@faifoapp/ketjs-view'
import { purchaseConfigurationForm, purchaseConfigurationInput } from '../configuration-form.ts'
import { defineFn, type Ctx, type FnSpec, type Row } from '@faifoapp/ketjs'
import { compareDecimals } from '../../account/money.ts'
import { configurationEffects, lockPurchaseConfiguration, purchaseConfiguration } from '../approval.ts'
import { receiptTolerance } from '../../stock/over-receipt.ts'
import { company } from '../../stock/scope.ts'

const issue = (field: string, code: string) => ({
  ok: false,
  errors: [{ field, code: `purchase.error.configuration.${code}` }],
})

const normalizedAmount = (value: unknown, saved: unknown) =>
  value === undefined ? saved : value === null ? null : String(value).replace(/^0+(?=\d)/, '')

/**
 * Saves the company's approval thresholds and vendor bill price tolerance. A setting
 * the caller leaves out keeps its value. The final threshold needs the first and must
 * exceed it. Orders already waiting for approval keep the levels they were submitted
 * with; a tolerance applies to bills posted from then on.
 */
export async function saveConfigurationHandler(ctx: Ctx, args: Row) {
  return ctx.tx(async (tx) => {
    const config = await lockPurchaseConfiguration(tx)
    if (!config || Number(config.revision) !== Number(args.expectedRevision))
      return {
        ok: false,
        errors: [{ field: 'expectedRevision', code: 'purchase.error.configurationChanged' }],
      }
    const checked = validateForm(
      purchaseConfigurationForm,
      purchaseConfigurationInput(purchaseConfigurationForm, (name) => args[name]),
    )
    if (!checked.valid) {
      const field = checked.issues[0]?.field ?? 'expectedRevision'
      return issue(field, field === 'priceTolerance' ? 'tolerance' : 'amount')
    }
    const approvalAmount = normalizedAmount(checked.values.approvalAmount, config.approvalAmount)
    const finalApprovalAmount = normalizedAmount(
      checked.values.finalApprovalAmount,
      config.finalApprovalAmount,
    )
    if (
      finalApprovalAmount != null &&
      (approvalAmount == null || compareDecimals(finalApprovalAmount, approvalAmount) <= 0)
    )
      return issue('finalApprovalAmount', 'finalAmount')
    const priceTolerance = normalizedAmount(checked.values.priceTolerance, config.priceTolerance)
    const same = (left: unknown, right: unknown) =>
      left == null || right == null ? (left == null) === (right == null) : compareDecimals(left, right) === 0
    if (
      same(approvalAmount, config.approvalAmount) &&
      same(finalApprovalAmount, config.finalApprovalAmount) &&
      same(priceTolerance, config.priceTolerance)
    )
      return { ok: true, ...config }
    const revision = Number(config.revision) + 1
    await tx.db.update(
      'purchase.Configuration',
      { id: config.id },
      { approvalAmount, finalApprovalAmount, priceTolerance, revision },
    )
    return { ok: true, id: config.id, approvalAmount, finalApprovalAmount, priceTolerance, revision }
  })
}

export const getConfigurationHandler = async (ctx: Ctx) => {
  const overReceiptPercent = await receiptTolerance(ctx)
  return {
    ...(await purchaseConfiguration(ctx)),
    overReceiptPercent: overReceiptPercent === null ? null : String(overReceiptPercent),
  }
}

/**
 * How far over the ordered quantity the company's supplier receipts may go on their own; empty refuses
 * any excess, as before. Beyond it a receipt needs `stock.acceptOverReceipt`.
 */
export async function saveReceiptToleranceHandler(ctx: Ctx, args: Row) {
  const value = String(args.overReceiptPercent ?? '').trim()
  if (value && !(/^\d{1,3}(\.\d{1,2})?$/.test(value) && Number(value) <= 100))
    return issue('overReceiptPercent', 'overReceipt')
  const overReceiptPercent = value || null
  return ctx.tx(async (tx) => {
    const id = company(tx)
    const inserted = await tx.db.insertIfAbsent('stock.ReceiptPolicy', { id, overReceiptPercent })
    if (!('dryRun' in inserted) && !inserted.inserted)
      await tx.db.update('stock.ReceiptPolicy', { id }, { overReceiptPercent })
    return { ok: true, id, overReceiptPercent }
  })
}

export const configurationFunctions: Record<string, FnSpec> = {
  getConfiguration: defineFn({
    input: {},
    effects: ['read:purchase.Configuration', 'read:stock.ReceiptPolicy'],
    agent: true,
    handler: getConfigurationHandler,
  }),
  saveReceiptTolerance: defineFn({
    input: { overReceiptPercent: 'text?' },
    effects: ['read:stock.ReceiptPolicy', 'write:stock.ReceiptPolicy'],
    agent: true,
    idempotent: true,
    handler: saveReceiptToleranceHandler,
  }),
  saveConfiguration: defineFn({
    input: {
      approvalAmount: 'text?',
      finalApprovalAmount: 'text?',
      priceTolerance: 'text?',
      expectedRevision: 'int',
    },
    effects: [...configurationEffects],
    agent: true,
    idempotent: true,
    handler: saveConfigurationHandler,
  }),
}
