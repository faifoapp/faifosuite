import assert from 'node:assert/strict'
import { test } from 'node:test'
import { callFn, compose, migrateOne, sqliteAdapter } from '@faifoapp/ketjs'
import type { Adapter, Row } from '@faifoapp/ketjs'
import { account, address, company, partner, product, uom } from 'faifosuite'

const modules = [address, partner, company, uom, product, account]
const manifest = compose(modules, { headless: true, companies: true })
const scope = { company: 'acme', branches: null }
const call = async (name: string, args: Record<string, unknown>, adapter: Adapter) =>
  (await callFn(name, args, { adapter, manifest, scope })).value as Row

test('account invoices: lines of one tax group round their tax once, as the line they stand for', async () => {
  const adapter = sqliteAdapter()
  await adapter.open()
  try {
    await migrateOne(adapter, manifest)
    await call('partner.savePartner', { id: 'acme-party', kind: 'company', name: 'ACME' }, adapter)
    await call('partner.savePartner', { id: 'vendor', kind: 'company', name: 'Vendor' }, adapter)
    await call('company.saveCompany', { id: 'acme', partnerId: 'acme-party', currency: 'VND' }, adapter)
    for (const [id, code, name, accountType] of [
      ['payable', '331', 'Payable', 'liability_payable'],
      ['goods', '156', 'Goods', 'asset_current'],
      ['tax', '1331', 'Input VAT', 'asset_current'],
    ])
      await call('account.saveAccount', { id, code, name, accountType }, adapter)
    await call('account.saveJournal', { id: 'bills', name: 'Bills', code: 'BILL', type: 'purchase' }, adapter)
    for (const [id, extra] of [
      ['vat10', { amountType: 'percent', amount: '10' }],
      ['levy', { amountType: 'fixed', amount: '7' }],
    ] as const)
      await call(
        'account.saveTax',
        { id, name: id, typeTaxUse: 'purchase', accountId: 'tax', ...extra },
        adapter,
      )

    const bill = async (id: string, lines: Array<{ price: string; taxGroup?: string }>, taxId = 'vat10') => {
      const made = await call(
        'account.createInvoice',
        {
          id,
          journalId: 'bills',
          moveType: 'in_invoice',
          partnerId: 'vendor',
          counterpartAccountId: 'payable',
          lines: lines.map(({ price, taxGroup }, index) => ({
            description: `Part ${index + 1}`,
            quantity: '1',
            priceUnit: price,
            lineAccountId: 'goods',
            taxIds: [taxId],
            ...(taxGroup ? { taxGroup } : {}),
          })),
        },
        adapter,
      )
      assert.equal(made.ok, true, JSON.stringify(made))
      const move = await call('account.getMove', { id }, adapter)
      return [move.amountUntaxed, move.amountTax, move.amountTotal].map(Number)
    }
    // 105 split into three: the line it stands for has 10.5 of tax, which rounds to 11.
    const parts = ['34', '34', '37']
    assert.deepEqual(await bill('whole', [{ price: '105' }]), [105, 11, 116])
    assert.deepEqual(
      await bill(
        'apart',
        parts.map((price) => ({ price })),
      ),
      [105, 10, 115],
    )
    assert.deepEqual(
      await bill(
        'grouped',
        parts.map((price) => ({ price, taxGroup: 'line:1' })),
      ),
      [105, 11, 116],
    )
    // Two source lines keep a rounding each.
    assert.deepEqual(
      await bill('two', [
        { price: '35', taxGroup: 'line:1' },
        { price: '35', taxGroup: 'line:2' },
      ]),
      [70, 8, 78],
    )
    // A levy counts units, so a group does not change it.
    assert.deepEqual(
      await bill(
        'levy',
        parts.map((price) => ({ price, taxGroup: 'line:1' })),
        'levy',
      ),
      [105, 21, 126],
    )
  } finally {
    await adapter.close()
  }
})
