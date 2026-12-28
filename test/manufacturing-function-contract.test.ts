import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { manufacturingFunctionSpecs } from '../packages/faifosuite/src/modules/manufacturing/index.ts'

// The complete public descriptors, excluding executable handlers: those before splitting the registry for
// #2130, plus `listSaleProductions` (a sale lists the orders it opened), and a record of use that may
// have no transfer and keeps the lines its save changed (`listConsumptionReports`, #2249 F4), and the
// latest record of use on each order a sale opened, with who reported it (`listSaleProductions.latest`, D-7),
// and an order's lines read with whether they are fixed and start from the BOM (`getConsumption`, M12/Q18),
// and a draft's materials saved, read and confirmed, which may save or rewrite its product's BOM
// (`saveProduction.plan`, `getProduction.plan`, `confirmProduction.plan`/`updateBom`, M11), and the sales
// left without an order (`listSalesWithoutProductions`) and the sale's notice on each order it opened
// (`listSaleProductions.saleNotice`), and when each order is due with the card and ribbon of its sale
// (`productionQueue.delivery`, `getProduction.delivery`), and the company's over-receipt tolerance that
// completing a stock transfer reads (#3015: `read:stock.ReceiptPolicy`, `read:stock.OverReceiptAcceptance`).
test('manufacturing capability registries preserve every public function descriptor', () => {
  const contract = Object.fromEntries(
    Object.entries(manufacturingFunctionSpecs)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, { handler: _handler, ...spec }]) => [name, spec]),
  )
  assert.equal(
    createHash('sha256').update(JSON.stringify(contract)).digest('hex'),
    '78d25348d22efdd48fc7c95b4525772d78e95245c39457cea60e50a7af16f96c',
  )
})
