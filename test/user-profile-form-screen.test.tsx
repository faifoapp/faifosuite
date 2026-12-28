import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import {
  profilePageView,
  type ProfilePageData,
} from '../packages/faifosuite/src/modules/user_backend/screens/index.ts'

const translate = ((key: string) => key) as Translator
translate.locale = 'en'
translate.has = () => true
translate.resolves = () => true

const data = (own: Partial<ProfilePageData> = {}): ProfilePageData => ({
  account: { name: 'Ada', login: 'ada', email: null, accessKind: 'internal' },
  timezone: {
    action: '/admin/profile/timezone?lang=en',
    value: 'Asia/Ho_Chi_Minh',
    choices: ['Asia/Ho_Chi_Minh', 'UTC'],
    error: null,
  },
  password: { action: '/admin/profile/password?lang=en', errors: null },
  sessions: [
    {
      id: 'session/a',
      current: false,
      startedAt: 1,
      company: 'Lá Xanh',
      branch: null,
      revokeAction: '/admin/users/ada/sessions/session%2Fa?lang=en',
    },
  ],
  integration: '<a data-integration="oauth" href="/admin/oauth/link">OAuth</a>',
  result: null,
  ...own,
})
const render = (own?: Partial<ProfilePageData>) => renderToString(profilePageView(translate, {}, data(own)))

test('profile: every form posts in the shell, and one action is primary', () => {
  const html = render()
  for (const [action, command] of [
    ['/admin/profile/timezone?lang=en', 'save'],
    ['/admin/profile/password?lang=en', 'change'],
    ['/admin/users/ada/sessions/session%2Fa?lang=en', 'revoke'],
  ]) {
    const form = html.split('<form').find((part) => part.includes(`action="${action}"`))
    assert.ok(form, action)
    assert.match(form, new RegExp(`name="action" value="${command}"`))
  }
  assert.equal(html.match(/data-in-place-scope="screen"/g)?.length, 1, 'the whole page posts in place')
  assert.equal(html.match(/data-submit-variant="primary"/g)?.length, 1)
  assert.match(html, /data-integration="oauth"/)
  assert.match(html, /id="user-profile-help"/)
})

test('profile offers no password form when the sign-in provider owns the password', () => {
  const html = render({ password: null })
  assert.match(html, /action="\/admin\/profile\/timezone\?lang=en"/)
  assert.doesNotMatch(html, /\/admin\/profile\/password/)
  assert.match(html, /user_backend\.profile\.passwordExternal/)
})
