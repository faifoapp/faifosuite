// A group of exactly three fields reads as one row unless its caller chose the columns, or it is
// drawn in a dialog. The width at which the row appears is the design system's.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { handoverPageView } from '../packages/faifosuite/src/modules/stock_backend/screens/handover/page.tsx'
import { RecordFieldForm } from '../packages/faifosuite/src/ui/client/record-form.tsx'
import { inDialog } from '../packages/faifosuite/src/ui/field-columns.ts'
import { type FormField, recordForm } from '../packages/faifosuite/src/ui/form.tsx'
import { modalForm } from '../packages/faifosuite/src/ui/modal.tsx'

const named = (count: number): FormField[] =>
  Array.from({ length: count }, (_, index) => ({ name: `f${index}`, label: `Field ${index}` }))
const note: FormField = { name: 'note', label: 'Note', type: 'textarea', span: 'full' }
const base = { action: '/', submit: 'Save', submitVariant: 'primary' as const }

const threeColumns = (html: string): number => html.match(/data-columns="3"/g)?.length ?? 0

const server = (fields: FormField[], more: { columns?: 2 | 3; layout?: 'inline' } = {}) =>
  renderToString(recordForm({ ...base, ...more, fields }))
const client = (count: number, columns?: 1 | 2 | 3, extra: readonly { span: 'full' }[] = []) =>
  renderToString(
    RecordFieldForm({
      kind: 'sample',
      columns,
      fields: [
        ...named(count).map(({ name, label }) => ({ id: name, name, label })),
        ...extra.map(({ span }) => ({ id: 'note', name: 'note', label: 'Note', span })),
      ],
    }),
  )

test('both record forms put three fields across and leave two or four as they were', () => {
  for (const [count, expected] of [
    [2, 0],
    [3, 1],
    [4, 0],
  ] as const) {
    assert.equal(threeColumns(server(named(count))), expected, `recordForm with ${count}`)
    assert.equal(threeColumns(client(count)), expected, `RecordFieldForm with ${count}`)
  }
})

test('a field on a whole row is not one of the three', () => {
  assert.equal(threeColumns(server([...named(3), note])), 1)
  assert.equal(threeColumns(server([...named(2), note])), 0)
  assert.equal(threeColumns(client(3, undefined, [{ span: 'full' }])), 1)
  assert.equal(threeColumns(client(2, undefined, [{ span: 'full' }])), 0)
})

test('each titled section counts its own fields', () => {
  const html = renderToString(
    recordForm({
      ...base,
      fields: named(5),
      sections: [{ title: 'Three', fields: ['f0', 'f1', 'f2'] }],
    }),
  )
  assert.equal(threeColumns(html), 1)
})

test('a caller that chose the columns keeps them, as does an inline form', () => {
  assert.equal(threeColumns(server(named(3), { columns: 2 })), 0)
  assert.equal(threeColumns(server(named(4), { columns: 3 })), 1)
  assert.equal(threeColumns(server(named(3), { layout: 'inline' })), 0)
  assert.equal(threeColumns(client(3, 2)), 0)
  assert.equal(threeColumns(client(3, 1)), 0)
  assert.equal(threeColumns(client(4, 3)), 1)
})

test('a form drawn in a dialog keeps two columns', () => {
  assert.equal(threeColumns(inDialog(() => server(named(3)))), 0)
  assert.equal(threeColumns(inDialog(() => client(3))), 0)
  const modal = renderToString(
    modalForm({
      id: 'terms',
      title: 'Terms',
      closeHref: '/',
      closeLabel: 'Close',
      size: 'large',
      form: { ...base, fields: named(3) },
    }),
  )
  assert.equal(threeColumns(modal), 0)
  // The dialog is over once it is drawn: the page behind it follows the rule again.
  assert.equal(threeColumns(server(named(3))), 1)
})

test('a confirmation that asks nothing can drop the empty grid and the divided bar', () => {
  const hidden = { action: 'apply' }
  const alone = renderToString(recordForm({ ...base, fields: [], hidden, actionBar: false }))
  assert.doesNotMatch(alone, /data-ui="form-grid"|data-ui="form-actions"/)
  assert.match(alone, /name="action" value="apply"/)
  assert.match(alone, /type="submit"/)
  // Unasked, or with a field to set apart, the bar stays.
  assert.match(renderToString(recordForm({ ...base, fields: [] })), /data-ui="form-actions"/)
  const filled = renderToString(recordForm({ ...base, fields: named(1), actionBar: false }))
  assert.match(filled, /data-ui="form-grid"/)
  assert.match(filled, /data-ui="form-actions"/)
})

// A whole-row field between the three would break their row, whatever the column count.
test('parcel handover keeps its three fields together, ahead of the allocations', () => {
  const t = ((key: string) => key) as Translator
  t.locale = 'en'
  t.has = () => true
  t.resolves = () => true
  const html = renderToString(
    handoverPageView(
      t,
      {},
      {
        action: '/',
        cancelHref: '/',
        planned: '0',
        values: { receiptId: 'r', handedBy: '', amount: '', reason: '' },
        allocations: '<div id="grid"></div>',
        errors: [],
      },
    ),
  )
  const order = ['name="handedBy"', 'name="amount"', 'name="reason"', 'id="grid"'].map((part) =>
    html.indexOf(part),
  )
  assert.ok(
    order.every((at, index) => at >= 0 && at > (order[index - 1] ?? -1)),
    order.join(' '),
  )
  assert.equal(threeColumns(html), 1)
})
