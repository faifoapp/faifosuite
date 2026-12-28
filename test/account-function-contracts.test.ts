import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compose } from '@faifoapp/ketjs'
import { legacyPresetFunctions } from 'faifosuite'
import { faifosuite } from '../apps/faifosuite/deployment.ts'
import { baseline } from './fixtures/account/function-contracts.ts'
import * as compatibility from '../packages/faifosuite/src/modules/account/functions.ts'
import {
  functions,
  assembleAccountFunctions,
} from '../packages/faifosuite/src/modules/account/functions/index.ts'
import { permissions } from '../packages/faifosuite/src/permission-catalogue/account.ts'
import { assetCostingFunctions } from '../packages/faifosuite/src/modules/account/assets-costing.ts'

test('account capability split preserves the 38 existing descriptors and permission contracts', () => {
  const contract = Object.fromEntries(
    Object.entries(functions)
      .filter(([key]) => key in baseline.contract)
      .map(([key, { handler: _handler, ...spec }]) => {
        const clean = structuredClone(spec)
        if (key === 'createInvoice' || key === 'addMoveLine') {
          assert.equal((clean.input as Record<string, unknown>).lineKind, 'text?')
          delete (clean.input as Record<string, unknown>).lineKind
        }
        if (key === 'getDefaults' || key === 'saveDefaults') {
          const shape = key === 'getDefaults' ? clean.output : clean.input
          for (const field of ['goodsPurchaseAccountId', 'servicePurchaseAccountId']) {
            assert.equal((shape as Record<string, unknown>)[field], 'id?')
            delete (shape as Record<string, unknown>)[field]
          }
        }
        if (key === 'previewAccounts' || key === 'createInvoice')
          clean.effects = clean.effects?.filter(
            (effect) => !['read:account.ProductAccount', 'read:product.Category'].includes(effect),
          )
        return [key, clean]
      }),
  )
  assert.deepEqual(JSON.parse(JSON.stringify(contract)), baseline.contract)
  for (const key of ['addMoveLine', 'postMove', 'reverseMove', 'postAssetScheduleLine', 'runAssetBatch']) {
    const effects = (functions[key] ?? assetCostingFunctions[key])!.effects ?? []
    assert.equal(new Set(effects).size, effects.length, `${key} declares duplicate effects`)
  }
  // Capabilities added after the split carry their own tests; the baseline pins the ones it moved.
  const {
    customerFollowUps: _followRead,
    saveCustomerFollowUp: _followWrite,
    getProductAccounts: _read,
    setProductAccounts: _write,
    listNettablePartners: _nettable,
    previewNetting: _preview,
    postNetting: _post,
    reverseNetting: _reverse,
    // Tested in account-tax-change-http, with their grants below.
    previewTaxChange: _previewTaxChange,
    applyTaxChange: _applyTaxChange,
    revokeTaxChange: _revokeTaxChange,
    listProductTaxEndings: _taxEndings,
    applyDocumentGrid: _documentGrid,
    documentPartnerBalance: _partnerBalance,
    // Tested in sale-payment-term-create-http: a term made from the quotation's picker.
    createPaymentTerm: _createPaymentTerm,
    // Sellers choose a document's term through payment-term-pick (owner D-21), tested there too.
    listPaymentTerms: _listPaymentTerms,
    ...existing
  } = permissions.functions
  assert.deepEqual(existing, baseline.permissions.functions)
  assert.deepEqual(
    permissions.bundles.filter(
      (bundle) => !['product-accounting', 'payment-term-pick', 'payment-term-create'].includes(bundle),
    ),
    baseline.permissions.bundles,
  )
  assert.equal(compatibility.functions, functions)
  assert.equal(Object.keys(functions).length, 47)
  for (const [key, spec] of Object.entries(functions)) assert.equal(spec.handler.name, `${key}Handler`)
})

test('account registry refuses duplicate capability keys', () => {
  assert.throws(() => assembleAccountFunctions([functions, functions]), /Duplicate account function/)
})

test('changing a tax for its products takes the grant of the accounting configuration', () => {
  for (const key of ['applyTaxChange', 'revokeTaxChange'] as const)
    assert.deepEqual(permissions.functions[key], ['configure', 'configure', 'account.configuration-audit'])
  assert.deepEqual(permissions.functions.listProductTaxEndings, [
    'sensitive',
    'sensitive',
    'account.sensitive-data',
  ])
})

test('the older User preset can look at a tax change, and only Manager makes or takes one back', () => {
  const manifest = compose(faifosuite.modules, { headless: true, companies: true })
  const user = legacyPresetFunctions(manifest, 'account', 'user')
  const manager = legacyPresetFunctions(manifest, 'account', 'manager')
  for (const key of ['account.saveTax', 'account.applyTaxChange', 'account.revokeTaxChange']) {
    assert.equal(user.includes(key), false, key)
    assert.equal(manager.includes(key), true, key)
  }
  assert.equal(user.includes('account.listProductTaxEndings'), true)
})

test('customer follow-up read and write retain separate grants', () => {
  assert.deepEqual(permissions.functions.customerFollowUps, [
    'sensitive',
    'sensitive',
    'account.sensitive-data',
  ])
  assert.deepEqual(permissions.functions.saveCustomerFollowUp, ['operate', 'operate'])
})

test('document line grids and partner balances retain separate grants', () => {
  assert.deepEqual(permissions.functions.applyDocumentGrid, ['operate', 'operate'])
  assert.deepEqual(permissions.functions.documentPartnerBalance, [
    'sensitive',
    'sensitive',
    'account.sensitive-data',
  ])
})
