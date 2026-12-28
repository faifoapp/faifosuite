import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { FnSpec } from '@faifoapp/ketjs'
import {
  functions,
  assemblePurchaseFunctions,
} from '../packages/faifosuite/src/modules/purchase/functions/index.ts'
import { AUTHORIZATION_READ_EFFECTS } from '../packages/faifosuite/src/modules/user/authorization.ts'
import { baseline } from './fixtures/purchase/function-contracts.ts'

test('purchase refactor preserves legacy descriptors and declares the P48 supplier grid boundary', () => {
  const contract = Object.fromEntries(
    Object.entries(functions).map(([key, { handler, ...spec }]) => {
      assert.equal(handler.name, `${key}Handler`)
      return [key, spec]
    }),
  )
  const expected = structuredClone(baseline) as Record<string, Omit<FnSpec, 'handler'>>
  for (const key of ['addLine', 'updateLine'])
    expected[key]!.effects = [...expected[key]!.effects!, 'read:partner.Partner']
  // Company tax-price policy is read by new orders and all quotation writers.
  for (const key of ['createOrder', 'saveDraft', 'addLine', 'updateLine', 'removeLine', 'createVendorBill'])
    expected[key]!.effects = [...expected[key]!.effects!, 'read:account.Defaults']
  expected.createOrder!.effects = [...expected.createOrder!.effects!, 'read:account.Tax']
  expected.saveSupplierInfo!.effects = [...expected.saveSupplierInfo!.effects!, 'write:product.Template']
  const reads = [
    ...AUTHORIZATION_READ_EFFECTS,
    'read:purchase.SupplierInfo',
    'read:product.Template',
    'read:partner.Partner',
    'read:product.Product',
    'read:uom.Unit',
    'read:company.Company',
  ]
  expected.getProductSuppliers = { input: { templateId: 'id' }, effects: reads, agent: true }
  expected.listSupplierPartners = {
    input: { search: 'text?', limit: 'int?' },
    effects: ['read:partner.Partner', 'read:partner.Role'],
    agent: true,
  }
  expected.applyProductSupplierGrid = {
    input: { templateId: 'id', expectedRevision: 'text', changes: 'json' },
    output: { ok: 'bool', id: 'id?', revision: 'text?', errors: 'json?' },
    effects: [...reads, 'write:purchase.SupplierInfo', 'write:product.Template'],
    idempotent: true,
    agent: true,
  }
  // The RFQ line grid saves at once what adding, changing and removing a line each write.
  expected.saveLines = {
    input: { id: 'id', lines: 'json?', removed: 'json?', expectedRevision: 'int?' },
    output: { ok: 'bool', id: 'id?', errors: 'json?' },
    effects: [
      ...['addLine', 'updateLine', 'removeLine'].flatMap((key) => expected[key]!.effects!),
      ...AUTHORIZATION_READ_EFFECTS,
    ],
    idempotent: true,
  }
  // Approval by amount: confirming reads the company's thresholds, approvals are kept per level,
  // and the order says who approved it (purchase-approval.md).
  const approval = [
    'read:purchase.Configuration',
    'read:purchase.OrderApproval',
    'write:purchase.OrderApproval',
  ]
  for (const key of ['confirmOrder', 'approveOrder'])
    expected[key]!.effects = [...expected[key]!.effects!, ...approval]
  expected.approveOrder!.output = { ...expected.approveOrder!.output, pending: 'json?' }
  expected.finalApproveOrder = structuredClone(expected.approveOrder!)
  expected.resetToDraft!.effects = [...expected.resetToDraft!.effects!, 'write:purchase.OrderApproval']
  expected.getOrder!.effects = [
    ...expected.getOrder!.effects!,
    'read:purchase.OrderApproval',
    'read:purchase.Configuration',
    'read:user.User',
  ]
  expected.getConfiguration = {
    input: {},
    effects: ['read:purchase.Configuration', 'read:stock.ReceiptPolicy'],
    agent: true,
  }
  // The over-receipt tolerance is a Stock setting saved from Purchasing settings.
  expected.saveReceiptTolerance = {
    input: { overReceiptPercent: 'text?' },
    effects: ['read:stock.ReceiptPolicy', 'write:stock.ReceiptPolicy'],
    agent: true,
    idempotent: true,
  }
  expected.saveConfiguration = {
    input: {
      approvalAmount: 'text?',
      finalApprovalAmount: 'text?',
      priceTolerance: 'text?',
      expectedRevision: 'int',
    },
    effects: ['read:purchase.Configuration', 'write:purchase.Configuration'],
    agent: true,
    idempotent: true,
  }
  // Vendor bill matching (#1737): reading how a bill compares with its orders, and its hold.
  const matchReads = [
    'read:account.Move',
    'read:account.MoveLine',
    'read:purchase.Order',
    'read:purchase.OrderLine',
    'read:purchase.Configuration',
    'read:purchase.BillHold',
    'read:stock.Move',
    'read:product.Product',
    'read:product.Template',
    'read:uom.Unit',
  ]
  expected.getBillMatch = { input: { id: 'id' }, effects: matchReads, agent: true }
  expected.listBillMatches = { input: { ids: 'json' }, effects: matchReads, agent: true }
  for (const name of ['holdBill', 'releaseBill'])
    expected[name] = {
      input: name === 'holdBill' ? { id: 'id', reason: 'text' } : { id: 'id' },
      output: { ok: 'bool', id: 'id?', errors: 'json?' },
      effects: ['read:account.Move', 'read:purchase.BillHold', 'write:purchase.BillHold'],
      idempotent: true,
      agent: true,
    }
  const importReads = [
    ...AUTHORIZATION_READ_EFFECTS,
    'read:partner.Partner',
    'read:product.Product',
    'read:product.Template',
    'read:purchase.SupplierInfo',
  ]
  expected.previewSupplierImport = { input: { data: 'text', fileName: 'text?' }, effects: importReads }
  expected.importSupplierInfo = {
    input: { data: 'text', fileName: 'text?', expectedRevision: 'text' },
    effects: [
      ...importReads,
      ...expected.saveSupplierInfo!.effects!,
      'read:purchase.SupplierImport',
      'write:purchase.SupplierImport',
      'read:purchase.SupplierImportSequence',
      'write:purchase.SupplierImportSequence',
    ],
    idempotent: true,
  }
  const gridEffects = [
    ...new Set([...expected.createVendorBill!.effects!, ...matchReads, ...AUTHORIZATION_READ_EFFECTS]),
  ]
  expected.previewBillLineGrid = {
    input: { id: 'id', expectedRevision: 'int', changes: 'json' },
    effects: gridEffects.filter((effect) => effect.startsWith('read:')),
  }
  expected.applyBillLineGrid = {
    idempotent: true,
    input: { id: 'id', expectedRevision: 'int', changes: 'json' },
    effects: gridEffects,
  }
  // Receiving validates the stock picking, which allocates the receipt to waiting operations (K61).
  expected.receiveOrderReceipt!.effects = [
    ...expected.receiveOrderReceipt!.effects!,
    'read:stock.ReceiptAllocation',
    'write:stock.ReceiptAllocation',
  ]
  const normalize = (value: object) =>
    JSON.parse(JSON.stringify(value, (key, item) => (key === 'effects' ? [...new Set(item)].sort() : item)))
  // Receiving on an order holds the receipt to the company's over-receipt tolerance.
  expected.receiveOrderReceipt!.effects!.splice(20, 0, 'read:stock.OverReceiptAcceptance')
  expected.receiveOrderReceipt!.effects!.splice(28, 0, 'read:stock.ReceiptPolicy')
  // A confirmed difference is part of what a bill is matched with.
  for (const [name, at] of [
    ['getBillMatch', 4],
    ['listBillMatches', 4],
    ['previewBillLineGrid', 10],
    ['applyBillLineGrid', 10],
  ] as const)
    expected[name]!.effects!.splice(at, 0, 'read:purchase.BillAcceptance')
  assert.deepEqual(normalize(contract), normalize(expected))
})

test('purchase registry rejects duplicate function ownership before overwriting descriptors', () => {
  assert.throws(() => assemblePurchaseFunctions([functions, functions]), /Duplicate purchase function:/)
})
