// One write form of the staff client: what it does with an answer, a refusal, someone else's change and an
// answer that never came is the same on every screen. A form says how it sends and how its endpoint answers;
// this file says the rest.
//
//   landed    the draft becomes what was accepted
//   invalid   each reason stands beside its field, one about the whole form above it; the draft stays
//   conflict  someone changed the record first; the draft stays
//   refused   the write did not run (signed out, no permission, too many requests, another company): the
//             reason is said, the draft stays open and may be sent again
//   unknown   no answer, so the write may have landed: the form is locked, and sending again repeats the same
//             request under the same id; a refusal of the repeat says nothing of the first one
import { createFormSession, effect, signal } from '@faifoapp/ketjs-view'
import type {
  FormContract,
  FormOutcome,
  FormRefusal,
  FormSession,
  FormSubmission,
  FormTransport,
  FormValues,
  ReadonlySignal,
  ValidationIssue,
} from '@faifoapp/ketjs-view'
import { COMPANY_CHANGED, isCompanyRefusal } from '../drawn-company.ts'
import { drawnCompanyMessages } from './drawn-company-messages.ts'

export type WriteLang = 'vi' | 'en'

/** An answer in the server's own words, for a field or for the whole form. */
export const saidIssue = (
  field: string | null,
  message: string,
  params: Readonly<Record<string, unknown>> = {},
): ValidationIssue => ({ field, code: 'server', messageKey: 'write.said', params: { ...params, message } })

// Statuses answered before a write starts. A gateway may send 408, 409, 422 or 5xx after it forwarded the
// request, so those say nothing of the write.
const NOT_RUN = new Set([401, 403, 404, 405, 413, 415, 429])
// These name another submission with the same key, and that one may have been written.
const HELD_KEY = new Set(['E_IDEMPOTENCY_IN_FLIGHT', 'E_IDEMPOTENCY_CONFLICT'])

const codeOf = (body: unknown): string | null => {
  if (!body || typeof body !== 'object') return null
  const { code, error } = body as { code?: unknown; error?: unknown }
  const held = code ?? (error && typeof error === 'object' ? (error as { code?: unknown }).code : error)
  return typeof held === 'string' ? held : null
}

const keyHeld = (body: unknown): boolean => HELD_KEY.has(codeOf(body) ?? '')

/** KetJS answers 400 and 409 after rolling the action back; its errors always name module, hint and at. */
const rolledBack = (status: number, body: unknown): boolean =>
  (status === 400 || status === 409) &&
  codeOf(body) !== null &&
  ['module', 'hint', 'at'].every((name) => {
    const held = (body as Record<string, unknown>)[name]
    return held === null || typeof held === 'string'
  })

/** A session that ended is sent to the sign-in page, which is no answer to a write. */
const sentToSignIn = ({ redirected, url }: { redirected?: boolean; url?: string }): boolean =>
  redirected === true && !!url && new URL(url).pathname === '/login'

/** Why an answer means the write did not run; null when it does not say so. */
export const writeRefusal = (
  answer: { status: number; redirected?: boolean; url?: string },
  body: unknown,
): FormRefusal | null => {
  const { status } = answer
  if (isCompanyRefusal(status, body)) return { status: 'refused', httpStatus: status, code: COMPANY_CHANGED }
  if (sentToSignIn(answer)) return { status: 'refused', httpStatus: 401, code: null }
  if (keyHeld(body)) return null
  const code = codeOf(body)
  return NOT_RUN.has(status) || rolledBack(status, body)
    ? { status: 'refused', httpStatus: status, code }
    : null
}

const words = {
  vi: {
    signedOut: 'Phiên đăng nhập đã hết nên chưa ghi gì. Đăng nhập lại ở thẻ khác rồi gửi lại.',
    forbidden: 'Bạn chưa có quyền làm việc này nên chưa ghi gì.',
    busy: 'Có quá nhiều yêu cầu cùng lúc nên chưa ghi gì. Chờ một lát rồi gửi lại.',
    refused: 'Máy chủ chưa nhận yêu cầu này nên chưa ghi gì.',
    conflict: 'Người khác vừa cập nhật dữ liệu này. Đối chiếu rồi gửi lại.',
  },
  en: {
    signedOut: 'Your session has ended, so nothing was saved. Sign in again in another tab, then resend.',
    forbidden: 'You do not have permission to do this, so nothing was saved.',
    busy: 'There were too many requests at once, so nothing was saved. Wait a moment, then resend.',
    refused: 'The server did not take this request, so nothing was saved.',
    conflict: 'Someone else just updated this. Compare the two, then resend.',
  },
} satisfies Record<WriteLang, Record<string, string>>
/** The same reasons for a repeat: the request before it got no answer and may have been written. */
const repeatWords = {
  vi: {
    unknown: 'Chưa rõ lần gửi trước đã được ghi hay chưa.',
    company: 'Công ty làm việc đã đổi ở thẻ khác. Tải lại trang để kiểm tra trước khi gửi lại.',
    signedOut: 'Phiên đăng nhập đã hết. Đăng nhập lại ở thẻ khác rồi gửi lại.',
    forbidden: 'Bạn chưa có quyền gửi lại. Tải lại trang để kiểm tra.',
    busy: 'Có quá nhiều yêu cầu cùng lúc. Chờ một lát rồi gửi lại.',
    refused: 'Máy chủ chưa nhận lần gửi lại này. Tải lại trang để kiểm tra.',
  },
  en: {
    unknown: 'It is not known whether the previous attempt was saved.',
    company: 'The working company was changed in another tab. Reload the page to check before resending.',
    signedOut: 'Your session has ended. Sign in again in another tab, then resend.',
    forbidden: 'You do not have permission to resend. Reload the page to check.',
    busy: 'There were too many requests at once. Wait a moment, then resend.',
    refused: 'The server did not take this repeat. Reload the page to check.',
  },
} satisfies Record<WriteLang, Record<string, string>>
export type WriteWords = (typeof words)['vi']

/** Why a write did not run, for the reader. */
export const refusalWords = (
  { httpStatus, code }: FormRefusal,
  lang: WriteLang,
  own: WriteWords = words[lang],
): string => {
  if (code === COMPANY_CHANGED) return drawnCompanyMessages[lang].inline
  if (httpStatus === 401) return own.signedOut
  if (httpStatus === 403) return own.forbidden
  return httpStatus === 429 ? own.busy : own.refused
}

/** Why repeating a write whose answer never came was refused, without a word on what the first one did. */
export const repeatRefusalWords = ({ httpStatus, code }: FormRefusal, lang: WriteLang): string => {
  const own = repeatWords[lang]
  const reason =
    code === COMPANY_CHANGED
      ? own.company
      : httpStatus === 401
        ? own.signedOut
        : httpStatus === 403
          ? own.forbidden
          : httpStatus === 429
            ? own.busy
            : own.refused
  return `${own.unknown} ${reason}`
}

/** What a form says of itself; it changes only when the words on screen do. */
export type WriteState = {
  status: 'idle' | 'invalid' | 'conflict' | 'refused' | 'unknown'
  /** What is said of the form as a whole. With `unknown`, why sending it again was refused. */
  message: string
  /** Words beside each control, by its name. */
  errors: Record<string, string>
  /** Everything said, once each, in the order of the form. */
  messages: string[]
}

type Sent<T extends FormValues> = Readonly<FormSubmission<T>>

/** Reads any answer to a write; one that says nothing of it is thrown, which leaves the outcome unknown. */
export const readWriteAnswer = async <T extends FormValues, R>(
  response: Response,
  /** Reads the endpoint's own answer: what was written, or its reasons. Null for any other body. */
  answer: (body: Record<string, unknown>) => Answered<T, R> | Promise<Answered<T, R>>,
): Promise<FormOutcome<T, R> | FormRefusal> => {
  const body: unknown = await response.json().catch(() => null)
  const refusal = writeRefusal(response, body)
  if (refusal) return refusal
  const own = response.status < 500 && !!body && typeof body === 'object' && !keyHeld(body)
  const outcome = own ? await answer(body as Record<string, unknown>) : null
  if (!outcome) throw new Error(`The write was not answered (${response.status})`)
  return outcome
}
type Answered<T extends FormValues, R> = FormOutcome<T, R> | null

/** Posts a submission and reads its answer. `send` throws when no answer came. */
export const writeTransport =
  <T extends FormValues, R>(
    send: (submission: Sent<T>, gone: AbortSignal) => Promise<Response>,
    answer: (
      body: Record<string, unknown>,
      submission: Sent<T>,
      gone: AbortSignal,
    ) => Answered<T, R> | Promise<Answered<T, R>>,
  ): FormTransport<T, R> =>
  async (submission, gone) =>
    readWriteAnswer(await send(submission, gone), (body) => answer(body, submission, gone))

export type WriteFormOptions<T extends FormValues, R> = {
  lang: WriteLang
  recordId: string
  revision: string | null
  initial: T
  mutationId?: () => string
  transport: FormTransport<T, R>
  /** The words of a check the form makes itself. */
  say: (issue: ValidationIssue) => string
  /** The control an issue is said beside, when it is not named like its field. */
  nameOf?: (field: string) => string
  /** Words of this form in place of the shared ones. */
  words?: Partial<WriteWords>
}

/** A form session whose answers are read and said as on every other screen. */
export const createWriteForm = <T extends FormValues, R>(
  contract: FormContract<T>,
  options: WriteFormOptions<T, R>,
) => {
  const { lang, recordId, revision, initial, mutationId, transport } = options
  const own: WriteWords = { ...words[lang], ...options.words }
  const session: FormSession<T, R> = createFormSession<T, R>(contract, {
    recordId,
    revision,
    initial,
    transport,
    ...(mutationId ? { mutationId } : {}),
  })

  /** An issue in the reader's words; the server's own are already in them. */
  const say = (issue: ValidationIssue): string =>
    typeof issue.params.message === 'string' ? issue.params.message : options.say(issue)

  const read = (): WriteState => {
    const now = session.status()
    const status = now === 'submitting' || now === 'committed' ? 'idle' : now
    const refusal = session.refusal()
    const [submitted, touched] = [session.submitted(), session.touched()]
    const errors: Record<string, string> = {}
    const messages = new Set<string>()
    let message = ''
    for (const issue of session.issues()) {
      const text = say(issue)
      if (issue.field === null) message ||= text
      else {
        const name = options.nameOf?.(issue.field) ?? issue.field
        if (!submitted && !touched.includes(name)) continue
        errors[name] ??= text
      }
      messages.add(text)
    }
    if (refusal)
      message = status === 'unknown' ? repeatRefusalWords(refusal, lang) : refusalWords(refusal, lang, own)
    else if (status === 'conflict' && !messages.size) message = own.conflict
    if (status === 'idle') message = ''
    if (message) messages.add(message)
    return { status, message, errors, messages: [...messages] }
  }

  const state = signal<WriteState>({ status: 'idle', message: '', errors: {}, messages: [] })
  const stop = effect(() => {
    const next = read()
    if (JSON.stringify(state.peek()) !== JSON.stringify(next)) state.set(next)
  })

  return {
    session,
    state: state as ReadonlySignal<WriteState>,
    say,
    dispose() {
      stop()
      session.dispose()
    },
  }
}
export type WriteForm<T extends FormValues = FormValues, R = unknown> = ReturnType<
  typeof createWriteForm<T, R>
>
