import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { accountingPageView } from '../packages/faifosuite/src/modules/account_backend/components/page-view.tsx'
import type { PageBlock } from '../packages/faifosuite/src/modules/account_backend/components/page-data.ts'
import {
  checklistBlock,
  controlsBlock,
  evidenceBlock,
} from '../packages/faifosuite/src/modules/account_backend/screens/period-closes/blocks.ts'
import { configurationLayout } from '../packages/faifosuite/src/modules/account_backend/components/configuration-modal.tsx'

const translate = ((key: string) => key) as Translator
translate.locale = 'en'
translate.has = () => true
translate.resolves = translate.has

const draw = (_: Translator, ...blocks: PageBlock[]) =>
  renderToString(accountingPageView(_, {}, { title: 'Page', blocks })).replace(/<!--[^>]*-->/g, '')

test('a confirmation keeps its refusal beside the button that posts it again', () => {
  const html = renderToString(
    accountingPageView(
      translate,
      {},
      {
        title: 'Opening balances 2026-01-01',
        back: '/admin/accounting/opening-balances',
        blocks: [],
        confirm: {
          id: 'opening-post',
          title: 'Post',
          message: 'This cannot be undone',
          closeHref: '/admin/accounting/opening-balances/opening-1',
          closeLabel: 'Cancel',
          submit: 'Post',
          action: '/admin/accounting/opening-balances/opening-1',
          hidden: { action: 'post' },
          errors: ['The posting period is locked'],
        },
      },
    ),
  )
  assert.match(html, /role="(alert)?dialog"/)
  assert.match(html, /role="alert"[\s\S]*?The posting period is locked/)
  assert.match(html, /form="opening-post-form"/)
  assert.match(html, /name="action" value="post"/)
  assert.match(html, /href="\/admin\/accounting\/opening-balances\/opening-1"/)
})

test('a period close shows its locks by kind and who may still post, as a form only to the chief accountant', () => {
  const period = {
    id: 'close-1',
    periodKey: '2026-12',
    dateFrom: '2026-12-01',
    dateTo: '2026-12-31',
    state: 'open',
    revision: 4,
    lockedKinds: ['bills'],
    softPosters: ['user-chief', 'user-left'],
  }
  const render = (sets: boolean, people: { id: string; name: string }[] = []) =>
    draw(translate, controlsBlock(translate, period, { sets, people, action: '/close' }))
  const form = render(true, [
    { id: 'user-chief', name: 'Lan' },
    { id: 'user-clerk', name: 'Minh' },
  ])
  assert.match(form, /id="close-controls-form"/)
  assert.match(form, /name="action" value="controls"/)
  assert.match(form, /name="expectedRevision" value="4"/)
  // Each kind and each person is its own box, ticked as the period holds it.
  for (const kind of ['invoices', 'bills', 'payments', 'entries'])
    assert.match(form, new RegExp(`name="kind\\.${kind}"`))
  assert.match(form, /name="kind\.bills"[^>]*checked/)
  assert.doesNotMatch(form, /name="kind\.invoices"[^>]*checked/)
  assert.match(form, /name="poster\.user-chief"[^>]*checked/)
  assert.doesNotMatch(form, /name="poster\.user-clerk"[^>]*checked/)
  // Someone named before but no longer listed stays, so saving keeps them.
  assert.match(form, /name="poster\.user-left"[^>]*checked/)

  const read = render(false)
  assert.doesNotMatch(read, /close-controls-form/)
  assert.match(read, /account_backend\.close\.kind\.bills/)
  assert.match(read, /user-chief, user-left/)
  // A reader without the form still reads the people by name.
  assert.match(render(false, [{ id: 'user-chief', name: 'Lan' }]), /Lan, user-left/)
})

test("a period close lists the installed standard's evidence item by item, named when the standard names it", () => {
  const named = ((key: string) =>
    key === 'acme_vn.closeEvidence.closing:result' ? 'Result transfer' : key) as Translator
  named.locale = 'en'
  named.has = (key) => !key.startsWith('acme_vn.') || key === 'acme_vn.closeEvidence.closing:result'
  named.resolves = named.has
  const text = draw(
    named,
    checklistBlock(named, [{ id: 's1', code: 'draft_moves', required: true, state: 'complete' }], {}),
    evidenceBlock(
      named,
      [
        { id: 'e1', provider: 'acme_vn', code: 'closing:result', required: true, state: 'blocked' },
        { id: 'e2', provider: 'acme_vn', code: 'closing:production', required: false, state: 'blocked' },
        { id: 'e3', provider: 'acme_vn', code: 'tax:01-GTGT', required: true, state: 'passed' },
      ],
      {},
    ),
  )
  assert.match(text, /account_backend\.close\.localEvidence/)
  assert.match(text, /Result transfer/)
  // A code the standard does not name is shown as itself.
  assert.match(text, /closing:production/)
  assert.match(text, /data-tone="danger"[^>]*>[^<]*(<[^>]*>)*[^<]*account_backend\.wave1\.state\.blocked/)
  assert.match(text, /account_backend\.close\.advised/)
  assert.match(text, /account_backend\.wave1\.state\.passed/)
  // A completed checklist step reads as done.
  assert.match(text, /data-tone="positive"/)
})

test('a configuration dialog is only as wide as what it holds', () => {
  const fields = (count: number) => Array.from({ length: count }, (_, at) => ({ name: `field${at}` }))
  for (const count of [1, 2, 3])
    assert.deepEqual(configurationLayout({ fields: fields(count) }), { size: 'small', columns: 1 })
  for (const count of [4, 5, 8])
    assert.deepEqual(configurationLayout({ fields: fields(count) }), {
      size: 'default',
      columns: 1,
    })
  assert.deepEqual(configurationLayout({ fields: fields(11) }), { size: 'default', columns: 2 })
  // Rows under the form need the default width.
  assert.deepEqual(configurationLayout({ fields: fields(3), below: () => null }), {
    size: 'default',
    columns: 1,
  })
})
