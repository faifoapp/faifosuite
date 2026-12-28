// What every write form of the staff client owes its reader, as cases a test file runs against the form it
// ships: each case answers the form's own request and looks at the draft, the words and the next request.
import assert from 'node:assert/strict'
import type { FormValues } from '@faifoapp/ketjs-view'
import { COMPANY_CHANGED } from '../drawn-company.ts'
import type { WriteForm } from './write-form.ts'

export type SentWrite = { url: string; headers: Headers; body: string }
export type WriteFormUnderTest = {
  /** Opens the form, in Vietnamese, with a draft that passes its own checks. */
  open: () => WriteForm<any, any>
  /** The endpoint's answer to a write that landed. */
  landed: () => Response
  /** The endpoint's reason beside one field. */
  wrong: { answer: () => Response; name: string; words: string }
  /** The endpoint's answer when the record moved on; a form without versions has none. */
  conflict?: () => Response
  /** The id that makes a repeated request one write. */
  keyOf: (sent: SentWrite) => string | null
}

const json = (body: unknown, status = 200) => Response.json(body, { status })
const ketError = (code: string, module: string | null) => ({
  code,
  message: code,
  module,
  hint: null,
  at: null,
})
const signInPage = () => {
  const page = new Response('<!doctype html><title>Sign in</title>', {
    headers: { 'content-type': 'text/html' },
  })
  Object.defineProperties(page, {
    redirected: { value: true },
    url: { value: 'https://staff.example.test/login?next=%2Fadmin' },
  })
  return page
}

/** Answers that say the write did not run. */
const REFUSALS: Record<string, () => Response> = {
  'a session that ended': () => json({ error: 'unauthenticated' }, 401),
  'the sign-in page': signInPage,
  'a missing permission': () => new Response('Forbidden', { status: 403 }),
  'too many requests': () => new Response('', { status: 429 }),
  'a change of company': () => json(ketError('E_CONFLICT', COMPANY_CHANGED), 409),
}
/** Answers that leave open whether it ran. */
const SILENCES: Record<string, () => Response> = {
  'a lost connection': () => {
    throw new TypeError('Failed to fetch')
  },
  'a gateway that gave up': () => new Response('<h1>Bad gateway</h1>', { status: 502 }),
  'the same write still under way': () => json(ketError('E_IDEMPOTENCY_IN_FLIGHT', null), 409),
}

export const writeFormCases = (form: WriteFormUnderTest): { name: string; run: () => Promise<void> }[] => {
  const withForm = async (
    answers: (() => Response)[],
    check: (held: WriteForm<any, any>, sent: SentWrite[], draft: FormValues) => Promise<void>,
  ) => {
    const kept = globalThis.fetch
    const sent: SentWrite[] = []
    globalThis.fetch = async (input, init) => {
      sent.push({ url: String(input), headers: new Headers(init?.headers), body: String(init?.body) })
      const answer = answers.shift()
      assert.ok(answer, 'the form sent a request nobody asked for')
      return answer()
    }
    const held = form.open()
    try {
      await check(held, sent, structuredClone(held.session.values.peek()))
      assert.equal(answers.length, 0, 'every answer was asked for')
    } finally {
      held.dispose()
      globalThis.fetch = kept
    }
  }
  const lands = async (held: WriteForm<any, any>) => {
    assert.equal((await held.session.submit()).status, 'committed')
    assert.equal(held.state.peek().message, '')
  }
  const open = (held: WriteForm<any, any>, draft: FormValues) => {
    assert.deepEqual(held.session.values.peek(), draft, 'what was entered stays')
    assert.equal(held.session.locked.peek(), false, 'the form can be edited')
  }

  return [
    {
      name: 'a write that lands is sent once',
      run: () =>
        withForm([form.landed], async (held, sent) => {
          await Promise.all([held.session.submit(), held.session.submit()])
          assert.equal(held.session.status.peek(), 'committed')
          assert.equal(sent.length, 1)
          assert.ok(form.keyOf(sent[0]!), 'the request can be repeated safely')
        }),
    },
    {
      name: 'a reason stands beside its field and the draft can be sent again',
      run: () =>
        withForm([form.wrong.answer, form.landed], async (held, _sent, draft) => {
          assert.equal((await held.session.submit()).status, 'invalid')
          const state = held.state.peek()
          assert.equal(state.status, 'invalid')
          assert.equal(state.errors[form.wrong.name], form.wrong.words)
          open(held, draft)
          await lands(held)
        }),
    },
    ...(form.conflict
      ? [
          {
            name: 'a change by someone else is said and keeps the draft',
            run: () =>
              withForm([form.conflict!], async (held, _sent, draft) => {
                assert.equal((await held.session.submit()).status, 'conflict')
                assert.equal(held.state.peek().status, 'conflict')
                assert.notEqual(held.state.peek().message, '')
                assert.deepEqual(held.session.values.peek(), draft)
              }),
          },
        ]
      : []),
    ...Object.entries(REFUSALS).map(([what, answer]) => ({
      name: `${what} is said as the reason, keeps the draft and lets it be sent again`,
      run: () =>
        withForm([answer, form.landed], async (held, _sent, draft) => {
          assert.equal((await held.session.submit()).status, 'refused')
          const state = held.state.peek()
          assert.equal(state.status, 'refused')
          assert.notEqual(state.message, '')
          assert.deepEqual(state.messages, [state.message])
          open(held, draft)
          await lands(held)
        }),
    })),
    ...Object.entries(SILENCES).map(([what, answer]) => ({
      name: `${what} locks the form, and sending again repeats the same request`,
      run: () =>
        withForm([answer, form.landed], async (held, sent, draft) => {
          assert.equal((await held.session.submit()).status, 'unknown')
          assert.equal(held.state.peek().status, 'unknown')
          assert.equal(held.session.locked.peek(), true)
          assert.deepEqual(held.session.values.peek(), draft)
          await lands(held)
          assert.equal(sent[1]!.body, sent[0]!.body)
          assert.equal(form.keyOf(sent[1]!), form.keyOf(sent[0]!))
        }),
    })),
    ...Object.entries(REFUSALS).map(([what, answer]) => ({
      name: `${what} after a lost answer does not say the first write failed`,
      run: () =>
        withForm([SILENCES['a lost connection']!, answer, form.landed], async (held, sent) => {
          await held.session.submit()
          assert.equal((await held.session.submit()).status, 'unknown')
          const { status, message, messages } = held.state.peek()
          assert.equal(status, 'unknown')
          assert.match(message, /^Chưa rõ lần gửi trước đã được ghi hay chưa\. ./u)
          assert.doesNotMatch(messages.join(' '), /chưa ghi gì|chưa lưu/iu)
          assert.equal(held.session.locked.peek(), true)
          await lands(held)
          assert.equal(new Set(sent.map(form.keyOf)).size, 1)
        }),
    })),
  ]
}
