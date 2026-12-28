import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { projectsListScreen } from '../packages/faifosuite/src/modules/flow_backend/screens/projects-list.tsx'

const translate = ((key: string) => key) as Translator
translate.locale = 'en'
translate.has = () => true
translate.resolves = translate.has

test('projects existing page controls sit above the table in the shared command bar', () => {
  const html = renderToString(
    projectsListScreen(
      translate,
      {},
      {
        rows: [{ id: 'p31', key: 'P31', name: 'Project 31', total: 0, done: 0, state: 'empty' }],
        projectCount: 31,
        issueCount: 0,
        issuesDone: 0,
        activeCount: 0,
        activity: [],
        tab: 'all',
        tabs: [],
        pager: { from: 31, to: 31, total: 31, prev: '/admin/flow/projects?lang=vi', next: null },
      },
    ),
  )
  assert.equal(html.match(/data-ui="pager"/g)?.length, 1)
  assert.match(html, /31-31 \/ 31/)
  assert.ok(html.indexOf('data-ui="pager"') < html.indexOf('data-ui="faifo-table"'))
})
