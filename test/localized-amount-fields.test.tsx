// Amounts are typed in the reader's marks: "850.000" is 850,000 in Vietnamese, never 850.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { accountingPageView } from '../packages/faifosuite/src/modules/account_backend/components/page-view.tsx'
import type { PageData } from '../packages/faifosuite/src/modules/account_backend/components/page-data.ts'
import {
  field,
  rewardFields,
} from '../packages/faifosuite/src/modules/loyalty_backend/screens/program/fields.ts'
import { recordForm } from '../packages/faifosuite/src/ui/form.tsx'

const translator = (locale: string) =>
  Object.assign((key: string) => key, { locale }) as unknown as Translator
const input = (html: string, name: string) =>
  html.match(new RegExp(`<input[^>]*name="${name}"[^>]*>`, 'u'))?.[0] ?? ''

test('a form decimal with a language shows its marks and leaves other decimals to the browser', () => {
  const html = renderToString(
    recordForm({
      action: '/save',
      submit: 'Save',
      submitVariant: 'primary',
      fields: [
        { name: 'price', label: 'Price', type: 'decimal', numberLocale: 'vi', value: '850000' },
        { name: 'english', label: 'English', type: 'decimal', numberLocale: 'en', value: '28600.5' },
        { name: 'typo', label: 'Typo', type: 'decimal', numberLocale: 'vi', value: '12abc' },
        { name: 'plain', label: 'Plain', type: 'decimal', value: '1.5' },
      ],
    }),
  )
  assert.match(input(html, 'price'), /type="text"/)
  assert.match(input(html, 'price'), /inputmode="decimal"/)
  assert.match(input(html, 'price'), /data-number-locale="vi"/)
  assert.match(input(html, 'price'), /value="850\.000"/)
  assert.doesNotMatch(input(html, 'price'), / step=/)
  assert.match(input(html, 'english'), /value="28,600\.5"/)
  assert.match(input(html, 'typo'), /value="12abc"/)
  assert.match(input(html, 'plain'), /type="number"/)
  assert.match(input(html, 'plain'), /value="1\.5"/)
})

test('every accounting page draws its decimals in the reader’s marks', () => {
  const page: PageData = {
    title: 'Loans',
    blocks: [
      {
        kind: 'form',
        title: 'Terms',
        form: {
          id: 'loan',
          action: '/loan',
          method: 'post',
          submit: 'Save',
          fields: [
            { name: 'principal', label: 'Principal', type: 'decimal', value: '850000.000000' },
            { name: 'termMonths', label: 'Months', type: 'number', value: '12' },
          ],
        },
      },
    ],
  }
  // The server writes the plain number in either language, so a form sent before any script runs
  // keeps its value; the design system's runtime groups it for the reader
  // (e2e/product_backend/number-entry-before-runtime.spec.ts).
  for (const locale of ['vi', 'en']) {
    const html = renderToString(accountingPageView(translator(locale), {}, page))
    assert.match(input(html, 'principal'), /data-number-locale="inherit"/)
    assert.match(input(html, 'principal'), /value="850000"/)
    assert.match(input(html, 'termMonths'), /type="number"/)
  }
})

test('loyalty amounts carry the reader’s language', () => {
  const catalog = { products: [], pricelists: [], partners: [], warehouses: [] }
  for (const locale of ['vi', 'en']) {
    const _ = translator(locale)
    assert.deepEqual(
      (({ numberLocale, value }) => ({ numberLocale, value }))(
        field(_, { minimumAmount: '28600.0000' }, 'minimumAmount', '0', 'decimal'),
      ),
      { numberLocale: 'inherit', value: '28600' },
    )
    const reward = rewardFields(_, { rewardType: 'discount' }, { programType: 'loyalty' }, catalog)
    assert.equal(reward.find((row) => row.name === 'discountMaximum')?.numberLocale, 'inherit')
    assert.equal(field(_, {}, 'maxUsage', '', 'number').numberLocale, undefined)
  }
})
