import assert from 'node:assert/strict'
import { test } from 'node:test'
import { baseline } from './fixtures/stock/function-contracts.ts'
import * as compatibility from '../packages/faifosuite/src/modules/stock/functions.ts'
import {
  assembleStockFunctions,
  functions,
} from '../packages/faifosuite/src/modules/stock/functions/index.ts'
import stock from '../packages/faifosuite/src/modules/stock/index.ts'
import { permissions } from '../packages/faifosuite/src/permission-catalogue/stock.ts'

/** The baseline plus over-receipt within a company tolerance and shelf life in days. */
function withOverReceiptAndDays() {
  type Spec = { input?: object; output?: object; effects?: string[]; idempotent?: boolean }
  const expected = structuredClone(baseline) as unknown as {
    contract: Record<string, Spec>
    permissions: { functions: Record<string, unknown> }
  }
  const policy = 'read:stock.ReceiptPolicy'
  const reads = [policy, 'read:stock.OverReceiptAcceptance']
  const add = (name: string, at: number, effects: string[]) =>
    expected.contract[name]!.effects!.splice(at, 0, ...effects)
  add('getPicking', 0, reads)
  // Completing already reads the tolerance with the receipt lots; the acceptance comes further on.
  for (const name of ['completePicking', 'validatePicking']) {
    add(name, 0, [policy])
    add(name, 40, ['read:stock.OverReceiptAcceptance'])
  }
  // Handing over merges several effect lists without repeats, so the two reads are not adjacent there.
  for (const name of ['handOverShipment', 'handOverShipments']) {
    add(name, 69, [policy])
    add(name, 83, ['read:stock.OverReceiptAcceptance'])
  }
  add('prepareReceiptLot', 0, [policy])
  add('savePickingLines', 12, [policy])
  Object.assign(expected.contract.getProductConfig!.output!, { shelfLifeDays: 'int?' })
  Object.assign(expected.contract.configureProduct!.input!, { shelfLifeDays: 'int?' })
  expected.contract.acceptOverReceipt = {
    input: { id: 'id', reason: 'text' },
    output: { ok: 'bool', id: 'id?', errors: 'json?' },
    effects: [
      'read:stock.Picking',
      'read:stock.PickingType',
      'read:stock.Move',
      'read:stock.MoveLine',
      'read:stock.Location',
      ...reads,
      'write:stock.OverReceiptAcceptance',
    ],
    idempotent: true,
  }
  expected.permissions.functions.acceptOverReceipt = ['approve', 'approve', 'stock.domain-policy']
  // A parcel's cash also counts the bank transfers confirmed for its order (#3020), so whatever reads the
  // order's deposit reads its payments right after.
  for (const { effects } of Object.values(expected.contract)) {
    const deposit = effects?.indexOf('read:sale.OrderDeposit') ?? -1
    if (deposit >= 0) effects!.splice(deposit + 1, 0, 'read:sale.OrderPayment')
  }
  return expected
}

test('Stock capability split preserves every descriptor, permission and public consumer export', () => {
  const contract = Object.fromEntries(
    Object.entries(functions).map(([key, { handler, ...spec }]) => {
      assert.equal(handler.name, `${key}Handler`, `${key} owns a named handler`)
      assert.equal(stock.functions?.[key], functions[key])
      return [key, spec]
    }),
  )
  assert.deepEqual(JSON.parse(JSON.stringify({ contract, permissions })), withOverReceiptAndDays())
  assert.equal(compatibility.functions, functions)
  assert.deepEqual(compatibility.TRACKING, ['none', 'lot', 'serial'])
})

test('Stock registry refuses duplicate capabilities before any descriptor is lost', () => {
  assert.throws(
    () =>
      assembleStockFunctions([
        { saveWarehouse: functions.saveWarehouse! },
        { saveWarehouse: functions.saveLocation! },
      ]),
    /Duplicate stock function: saveWarehouse/,
  )
})
