import { defineFn, type FnSpec } from '@faifoapp/ketjs'
import { reverseMoveFunction } from '../../account/functions/posting.ts'
import { COLLECTION_READ_EFFECTS } from '../collection/collections-functions.ts'
import { depositsFunctions } from '../invoice/deposits-functions.ts'
import {
  cancelOrderPaymentHandler,
  reconcileOrderPaymentHandler,
  rejectOrderPaymentHandler,
} from './lifecycle.ts'
import {
  getOrderPaymentProofHandler,
  getOrderPaymentsHandler,
  listPaymentsToReconcileHandler,
  listRefundRequestsHandler,
} from './queries.ts'
import { recordOrderPaymentHandler } from './receipts.ts'
import { approveOrderRefundHandler, requestOrderRefundHandler } from './refunds.ts'
import { PAYMENT_READ_EFFECTS, PAYMENT_WRITE_EFFECTS } from './shared.ts'

const EFFECTS = [
  ...new Set([
    ...PAYMENT_WRITE_EFFECTS,
    ...COLLECTION_READ_EFFECTS,
    ...depositsFunctions.applyDeposit!.effects!,
    'read:storage.Attachment',
    'write:sale.OrderDeposit',
  ]),
]

const REVERSE_EFFECTS = [...new Set([...EFFECTS, ...reverseMoveFunction.effects!])]

export const orderPaymentFunctions: Record<string, FnSpec> = {
  getOrderPayments: defineFn({
    input: { orderId: 'id' },
    effects: [
      ...new Set([
        ...PAYMENT_READ_EFFECTS,
        ...COLLECTION_READ_EFFECTS,
        ...depositsFunctions.applyDeposit!.effects!.filter((effect) => effect.startsWith('read:')),
        'read:account.Defaults',
        'read:storage.Attachment',
        'read:user.User',
      ]),
    ],
    handler: getOrderPaymentsHandler,
  }),
  getOrderPaymentProof: defineFn({
    input: { id: 'id' },
    effects: [...new Set([...PAYMENT_READ_EFFECTS, 'read:storage.Attachment'])],
    handler: getOrderPaymentProofHandler,
  }),
  recordOrderPayment: defineFn({
    input: {
      id: 'id',
      orderId: 'id',
      kind: 'text?',
      basis: 'text?',
      value: 'decimal',
      method: 'text',
      date: 'date?',
      reference: 'text?',
      proofAttachmentId: 'id?',
      note: 'text?',
    },
    effects: EFFECTS,
    idempotent: true,
    handler: recordOrderPaymentHandler,
  }),
  requestOrderRefund: defineFn({
    input: {
      id: 'id',
      orderId: 'id',
      sourceId: 'id?',
      sourceIds: 'json?',
      amount: 'decimal',
      method: 'text?',
      useOriginalMethods: 'bool?',
      reason: 'text',
    },
    effects: EFFECTS,
    idempotent: true,
    handler: requestOrderRefundHandler,
  }),
  approveOrderRefund: defineFn({
    input: { id: 'id' },
    effects: EFFECTS,
    idempotent: true,
    handler: approveOrderRefundHandler,
  }),
  listRefundRequests: defineFn({
    input: {},
    effects: ['read:sale.Order', 'read:sale.OrderPayment', 'read:partner.Partner', 'read:stock.Warehouse'],
    handler: listRefundRequestsHandler,
  }),
  listPaymentsToReconcile: defineFn({
    input: { method: 'text?', from: 'date?', to: 'date?', limit: 'int?', offset: 'int?' },
    effects: [
      'read:sale.OrderPayment',
      'read:sale.Order',
      'read:partner.Partner',
      'read:user.User',
      'read:storage.Attachment',
    ],
    handler: listPaymentsToReconcileHandler,
  }),
  reconcileOrderPayment: defineFn({
    input: { id: 'id' },
    effects: PAYMENT_WRITE_EFFECTS,
    idempotent: true,
    handler: reconcileOrderPaymentHandler,
  }),
  cancelOrderPayment: defineFn({
    input: { id: 'id', reason: 'text' },
    effects: REVERSE_EFFECTS,
    idempotent: true,
    handler: cancelOrderPaymentHandler,
  }),
  rejectOrderPayment: defineFn({
    input: { id: 'id', reason: 'text' },
    effects: REVERSE_EFFECTS,
    idempotent: true,
    handler: rejectOrderPaymentHandler,
  }),
}
