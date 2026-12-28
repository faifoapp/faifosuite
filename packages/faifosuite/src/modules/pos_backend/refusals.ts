import type { Translator } from '@faifoapp/ketjs'

/**
 * The refusals of `pos` and `loyalty_pos` a reader of these screens can meet, by the sentence the
 * domain writes for its API clients. A sentence that is not listed is shown as the domain wrote it.
 */
const WORDS: Readonly<Record<string, string>> = {
  'the order changed; reload it before continuing': 'orderChanged',
  'the shift changed; reload it before continuing': 'shiftChanged',
  'manual non-cash tender requires a reference': 'referenceRequired',
  'manual non-cash tender cannot exceed the remaining payable': 'tenderTooHigh',
  'payment must be a valid monetary amount': 'tenderInvalid',
  'the order is already fully covered': 'alreadyCovered',
  'paid amount must equal order total': 'notFullyPaid',
  'order needs at least one product': 'needsProduct',
  'only a draft order can be changed': 'draftOnly',
  'only a draft order can be finalized': 'draftOnly',
  'only a new order can be paid': 'draftOnly',
  'only a new non-refund order can be changed': 'draftOnly',
  'payments can only be added to a new order': 'draftOnly',
  'products can only be added to a new non-refund order': 'draftOnly',
  'order is locked by an external payment attempt': 'paymentLocked',
  'manual tenders cannot change while an external payment is pending': 'paymentLocked',
  'external payment is still pending reconciliation': 'paymentLocked',
  'external payment finalization is already in progress': 'paymentLocked',
  'external payment must be reconciled before cancellation': 'paymentLocked',
  'provider tenders must be reversed before cancellation': 'providerTender',
  'provider tenders must be reversed through their payment rail': 'providerTender',
  'the customer and invoice choice are fixed once payment starts': 'buyerFixed',
  'a return must keep the original invoice customer': 'returnKeepsBuyer',
  'customer does not exist': 'customerMissing',
  'invoice customer does not exist': 'customerMissing',
  'quantity must be positive': 'quantityPositive',
  'price and discount are invalid': 'priceInvalid',
  'line unit is incompatible with the product unit': 'unitMismatch',
  'payment method is not configured for this point of sale': 'methodNotLinked',
  'orders require an open POS session': 'sessionNotOpen',
  'session is not open': 'sessionNotOpen',
  'return requires an open session': 'noOpenSession',
  'return shift must use the original POS configuration and warehouse': 'noOpenSession',
  'only a paid sale can be returned': 'paidOnlyRefund',
  'return needs at least one refundable line': 'nothingToRefund',
  'paid orders must be refunded, not cancelled': 'refundNotCancel',
  'product tracking changed; remove and add the line again': 'trackingChanged',
  'selected lot/serial quantity must equal line quantity': 'lotQuantity',
  'stock position changed; reload lot availability': 'stockChanged',
  'a tax account is required before stock is moved': 'taxAccount',
  'pay or cancel every draft order before closing': 'draftOrders',
  'cash difference requires a reason before sealing the shift': 'varianceReason',
  'this point of sale already has an active session': 'activeSession',
  'session must be in closing control': 'sessionState',
  'only an open session can enter closing control': 'sessionState',
  'only opening control can be opened': 'sessionState',
  'operator does not exist': 'operatorMissing',
  'point of sale does not exist': 'configMissing',
  'payment method does not exist': 'methodMissing',
  'warehouse does not exist': 'warehouseMissing',
  'a sales journal is required': 'salesJournal',
  'an income account is required': 'incomeAccount',
  'a receivable account is required': 'receivableAccount',
  'tax account does not exist': 'taxAccountMissing',
  'maximum cash difference cannot be negative': 'differenceNegative',
  'payment method requires a journal with a default account': 'journalAccount',
  'liquidity payment method requires a cash or bank journal': 'journalLiquidity',
  'branch fund cash methods keep their configured journal': 'branchFund',
  'cash must use the configured branch fund': 'branchFund',
}

export const posRefusalWords = (_: Translator, message: string): string => {
  const word = Object.hasOwn(WORDS, message) ? WORDS[message] : undefined
  if (word) return _(`pos_backend.refusal.${word}`)
  return _.resolves(message) ? _(message) : message
}

/** For the test that keeps every listed sentence one the domain still writes. */
export const POS_REFUSAL_SENTENCES = Object.keys(WORDS)
export const POS_REFUSAL_KEYS = [...new Set(Object.values(WORDS))]
