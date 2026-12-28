import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  documentGridRefusal,
  documentGridRows,
} from '../packages/faifosuite/src/modules/account_backend/document-grid.ts'
import {
  GRID_NUMBER,
  gridDecimal,
  postedGridRows,
} from '../packages/faifosuite/src/modules/backend/edit-grid.ts'
import {
  exactGridNumbers,
  finerMoney,
  gridEditorText,
  gridFinerThan,
  gridMoney,
  gridNumber,
} from '../packages/faifosuite/src/ui/grid-number.ts'
import { boot } from './fixtures/sale/commerce.ts'

const added = (rows: Record<string, unknown>[]) =>
  JSON.stringify({
    added: rows.map((values, index) => ({ id: `n${index}`, index, values })),
    updated: [],
    removed: [],
    order: null,
  })

test('a grid posts the rows it gained, in their order, without the ones removed again', () => {
  assert.deepEqual(postedGridRows(added([{ a: 1 }, { a: 2 }])), [{ a: 1 }, { a: 2 }])
  assert.deepEqual(
    postedGridRows(
      JSON.stringify({
        added: [
          { id: 'x', index: 1, values: { a: 'second' } },
          { id: 'y', index: 0, values: { a: 'first' } },
          { id: 'z', index: 2, values: { a: 'gone' } },
        ],
        updated: [],
        removed: ['z'],
        order: ['x', 'y'],
      }),
    ),
    [{ a: 'second' }, { a: 'first' }],
  )
  assert.equal(postedGridRows('[{"sourceKey":"1"}]'), null)
  assert.equal(postedGridRows('not json'), null)
  assert.equal(postedGridRows(undefined), null)
})

test('a number cell is posted as the decimal text it holds', () => {
  for (const [value, text] of [
    [850000, '850000'],
    [28600.5, '28600.5'],
    [-100.125, '-100.125'],
    [0, '0'],
    [0.0000005, '0.0000005'],
    [-1.25e-9, '-0.00000000125'],
    [100_000_000_000_000, '100000000000000'],
    [999_999_999_999_999, '999999999999999'],
    [1.0000000001, '1.0000000001'],
    [1e21, '1000000000000000000000'],
    [-1.25e23, '-125000000000000000000000'],
  ] as const)
    assert.equal(gridDecimal(value), text)
  for (const value of ['850.5', 'abc', '', null, undefined]) assert.equal(gridDecimal(value), value)
})

test('an exact number column reads and shows every digit in the reader’s language', () => {
  for (const [locale, cases, refused] of [
    [
      'vi',
      [
        ['850.000', '850000', '850.000'],
        ['28.600,5', '28600.5', '28.600,5'],
        ['0,001', '0.001', '0,001'],
        ['-1.234,50', '-1234.5', '-1.234,5'],
        ['100.000.000.000.000', '100000000000000', '100.000.000.000.000'],
        ['12.345.678.901.234,5', '12345678901234.5', '12.345.678.901.234,5'],
        ['850.000 ₫', '850000', '850.000'],
        ['-₫ 850.000', '-850000', '-850.000'],
        ['VND -850.000', '-850000', '-850.000'],
        ['12,5 %', '12.5', '12,5'],
        ['1 234 567,5', '1234567.5', '1.234.567,5'],
        ['100.000.000.000.000,01', '100000000000000.01', '100.000.000.000.000,01'],
        ['123.456.789.012.345,678', '123456789012345.678', '123.456.789.012.345,678'],
        ['1,00000000000123', '1.00000000000123', '1,00000000000123'],
        ['1.000.000.000.000.000.000.000', '1000000000000000000000', '1.000.000.000.000.000.000.000'],
      ],
      ['abc', '₫', '1,2,3', '1VND2', '1%2', '1₫2', '1 2', '1 234.567', '--1', '-₫-1', '1đ2'],
    ],
    [
      'en',
      [
        ['850,000', '850000', '850,000'],
        ['28,600.5', '28600.5', '28,600.5'],
        ['0.001', '0.001', '0.001'],
        ['100,000,000,000,000', '100000000000000', '100,000,000,000,000'],
        ['$1,234.50', '1234.5', '1,234.5'],
        ['100,000,000,000,000.01', '100000000000000.01', '100,000,000,000,000.01'],
        ['1,000,000,000,000,000,000,000', '1000000000000000000000', '1,000,000,000,000,000,000,000'],
      ],
      ['abc', '1.2.3', '1VND2', '1%2', '1$2', '1USD2', '1 2', '1 234,567'],
    ],
  ] as const) {
    const [column, plain] = exactGridNumbers({
      label: 'Lines',
      locale,
      rows: [],
      columns: [
        { ...GRID_NUMBER, key: 'amount', label: 'Amount', editable: true },
        { key: 'other', label: 'Other', type: 'number' },
      ],
    }).columns as unknown as {
      format?: (value: unknown) => string
      parse?: (text: string) => unknown
    }[]
    assert.equal(plain!.parse, undefined, 'other columns keep the grid’s own reader')
    for (const [typed, posted, shown] of cases) {
      const value = column!.parse!(typed)
      assert.equal(gridDecimal(value), posted, `${locale} ${typed}`)
      assert.equal(column!.format!(value), shown, `${locale} ${typed} shown`)
    }
    for (const typed of refused) assert.equal(column!.parse!(typed), undefined, typed)
    assert.equal(column!.parse!(''), null)
    assert.equal(column!.format!(null), '')
    // What the editor opens with reads back as the value held, so closing it changes nothing.
    const editor = new Intl.NumberFormat(locale, { maximumFractionDigits: 10, useGrouping: false })
    for (const saved of [
      '1.0000000001',
      '1.00000000000123',
      '100000000000000',
      '100000000000000.01',
      '12345678901234.56',
      '99999999999999999999.5',
      '100000000000000000000',
      '1000000000000000000000',
      '-1000000000000000000000',
      '99999999999999999999999999999999999999',
      '-0.125',
    ]) {
      const held = gridNumber(saved)
      const opened = typeof held === 'number' ? editor.format(held) : gridEditorText(String(held), locale)
      assert.equal(column!.parse!(opened), held, `${locale} ${saved}`)
      assert.equal(gridDecimal(held), saved)
    }
  }
})

test('a cell holds saved text as a number only when no digit is lost', () => {
  for (const [saved, held] of [
    ['850000', 850000],
    ['1.500', 1.5],
    ['-0.125', -0.125],
    ['0.00', 0],
    ['1.00000000000123', '1.00000000000123'],
    ['100000000000000.0100', '100000000000000.01'],
    ['1000000000000000000000', '1000000000000000000000'],
    [1e21, '1000000000000000000000'],
    ['', null],
    [null, null],
    [undefined, null],
    ['abc', 'abc'],
  ] as const)
    assert.equal(gridNumber(saved), held, String(saved))
})

test('a long number outside its column’s limits is refused at the cell', () => {
  const [percent] = exactGridNumbers({
    label: 'Lines',
    locale: 'vi',
    rows: [],
    columns: [{ ...GRID_NUMBER, key: 'discount', label: 'Discount', min: 0, max: 100 }],
  }).columns as unknown as { parse: (text: string) => unknown }[]
  assert.equal(percent!.parse('99,00000000000001'), '99.00000000000001')
  // As numbers these are 100 and 0, the limits themselves.
  assert.equal(percent!.parse('99,999999999999999'), '99.999999999999999')
  assert.equal(percent!.parse(`0,${'0'.repeat(30)}1`), `0.${'0'.repeat(30)}1`)
  for (const typed of [
    '100,00000000000000001',
    '-0,00000000000001',
    '100000000000000,01',
    '1000000000000000000000',
  ])
    assert.equal(percent!.parse(typed), undefined, typed)
})

test('money finer than its currency is named at its changed cell', () => {
  for (const [value, digits, finer] of [
    [28600.5, 0, true],
    ['28600.50', 1, false],
    ['28600.00', 0, false],
    ['100000000000000.01', 0, true],
    [0.0000005, 2, true],
    [1e21, 0, false],
    [12.25, 2, false],
    [-0.5, 0, true],
    ['', 0, false],
    [null, 0, false],
    ['abc', 0, false],
  ] as const)
    assert.equal(gridFinerThan(value, digits), finer, String(value))
  const columns = [
    { ...gridMoney('vi'), key: 'debit', label: 'Nợ' },
    { ...gridMoney('en', 2), key: 'fee', label: 'Fee' },
    { ...GRID_NUMBER, key: 'quantity', label: 'Số lượng' },
  ]
  assert.deepEqual(
    finerMoney(
      { columns },
      {
        added: [{ id: 'new', row: { debit: 28600.5, fee: 1.5, quantity: 1.5 } }],
        updated: [
          { id: 'kept', row: { debit: 28600, fee: 1.25, quantity: 0.001 } },
          { id: 'both', row: { debit: '100000000000000.01', fee: 1.255, quantity: 1 } },
        ],
      },
    ),
    {
      new: { debit: 'Nhập số tiền nguyên: đồng tiền này không có phần lẻ' },
      both: {
        debit: 'Nhập số tiền nguyên: đồng tiền này không có phần lẻ',
        fee: 'Enter at most 2 decimals',
      },
    },
  )
})

test('a journal entry finer than its currency is not sent to the ledger', () => {
  const rows = [{ debit: '28600.5', credit: '0' }]
  assert.match(String(documentGridRefusal({ moveType: 'entry', currency: 'VND' }, rows, 'vi')), /phần lẻ/)
  assert.match(
    String(documentGridRefusal({ moveType: 'entry', currency: 'VND' }, rows, 'en')),
    /whole amount/,
  )
  assert.equal(documentGridRefusal({ moveType: 'entry', currency: 'USD' }, rows, 'vi'), null)
  assert.equal(documentGridRefusal({ moveType: 'out_invoice', currency: 'VND' }, rows, 'vi'), null)
  assert.equal(documentGridRefusal({ moveType: 'entry', currency: 'VND' }, null, 'vi'), null)
})

test('document edits are laid over the saved text, so an untouched number keeps every digit', () => {
  const saved = [{ id: 'a', description: 'A', quantity: '1.500', priceUnit: '100.500', discount: '0' }]
  const posted = (values: Record<string, unknown>, more: unknown[] = []) =>
    JSON.stringify({ added: more, updated: [{ id: 'a', values }], removed: [], order: null })
  assert.deepEqual(documentGridRows(posted({ description: 'B' }), saved), [{ ...saved[0], description: 'B' }])
  assert.deepEqual(
    documentGridRows(
      posted({ priceUnit: 850000, discount: null }, [
        { id: 'new-1', index: 1, values: { description: 'C', quantity: 28600.5, priceUnit: -1 } },
      ]),
      saved,
    ),
    [
      { ...saved[0], priceUnit: '850000', discount: '' },
      { id: 'new-1', description: 'C', quantity: '28600.5', priceUnit: '-1' },
    ],
  )
})

test('opening balances are entered in a grid and posted as its rows', async (t) => {
  const { app, save } = await boot(t)
  await save('account.saveAccount', { id: 'cash', code: '1111', name: 'Tiền mặt', accountType: 'asset_cash' })
  await save('account.saveAccount', { id: 'capital', code: '4111', name: 'Vốn góp', accountType: 'equity' })
  await save('account.saveJournal', { id: 'misc', name: 'Nghiệp vụ khác', code: 'MISC', type: 'general' })

  const page = await (await app.client.request('/admin/accounting/opening-balances/new?lang=vi')).text()
  assert.match(page, /data-island="backend\.ket-grid"/u)
  assert.doesNotMatch(page, /<textarea[^>]*name="lines"/u)
  assert.match(page, /Các dòng nguồn/u)

  const form = (lines: string) =>
    new URLSearchParams({
      id: 'opening-1',
      sourceName: 'Sổ cũ',
      accountingDate: '2026-01-01',
      journalId: 'misc',
      controlDebit: '1000000',
      controlCredit: '1000000',
      lines,
    }).toString()
  const post = (body: string) =>
    app.client.request('/admin/accounting/opening-balances/new?lang=vi', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body,
      redirect: 'manual',
    })

  const refused = await post(form('[{"sourceKey":"1"}]'))
  assert.equal(refused.status, 200)
  assert.match(await refused.text(), /Không đọc được các dòng nguồn/u)

  const created = await post(
    form(
      added([
        { sourceKey: '1', accountId: 'cash', description: 'Tiền mặt đầu kỳ', debit: 1000000, credit: null },
        { sourceKey: '2', accountId: 'capital', description: 'Vốn góp đầu kỳ', debit: null, credit: 1000000 },
      ]),
    ),
  )
  assert.equal(created.status, 303, await created.text())
  assert.match(created.headers.get('location') ?? '', /\/admin\/accounting\/opening-balances\/opening-1/u)
})
