import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import {
  countryPageView,
  type CountryPageData,
} from '../packages/faifosuite/src/modules/address_backend/screens/index.ts'

const translate = ((key: string) => key) as Translator
translate.locale = 'en'
translate.has = () => true
translate.resolves = () => true

const page = (data: Partial<CountryPageData>) =>
  renderToString(
    countryPageView(
      translate,
      {},
      {
        catalog: {
          countryCode: 'VN',
          version: '2025',
          recommended: true,
          installed: true,
          status: 'active',
          recordCount: 2,
          codeSystem: null,
        },
        divisions: [],
        parentName: null,
        backHref: '/admin/addresses?lang=en',
        installAction: '/admin/addresses/VN/install?lang=en',
        ...data,
      },
    ),
  )

test('country browser opens the level below each division', () => {
  const html = page({
    divisions: [
      {
        id: 'division/a',
        code: '01',
        officialName: 'Division A',
        kind: 'province',
        href: '/admin/addresses/VN?parentId=division%2Fa&lang=en',
      },
    ],
  })
  assert.match(html, /href="\/admin\/addresses\/VN\?parentId=division%2Fa&amp;lang=en"/)
  assert.match(html, /address_backend\.divisions\.rootHint/)
  assert.match(html, /data-ui="list-page"[^>]*data-variant="operational"/)
  assert.doesNotMatch(html, /action="[^"]*install/)
})

test('a level below the first is named after its division, and a refused install says why', () => {
  const html = page({ parentName: 'Division A', error: 'address.error.catalogBusy' })
  assert.match(html, /Division A/)
  assert.match(html, /address_backend\.divisions\.childrenHint/)
  assert.match(html, /address\.error\.catalogBusy/)
})
