import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { inboundScreen } from '../packages/faifosuite/src/modules/mail_inbound_backend/screens/index.ts'

const translate = ((key: string) => key) as Translator
translate.locale = 'en'
translate.has = () => true
translate.resolves = () => true

test('inbound email log uses ListPage and retains diagnostic state', () => {
  const html = renderToString(
    inboundScreen(
      translate,
      {},
      {
        rows: [
          {
            id: 'event/a',
            providerEventId: 'provider/a',
            subject: 'Re: Order',
            fromAddress: 'buyer@example.com',
            provider: 'smtp',
            kind: 'reply',
            state: 'failed',
            diagnostic: 'Target was not found',
          },
        ],
      },
    ),
  )

  assert.match(html, /data-ui="list-page"/)
  assert.match(html, /mail_inbound_backend\.state\.failed/)
  assert.match(html, /Target was not found/)
})
