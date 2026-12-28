// How a sales form becomes a write. A form declares its schema once; the session it opens posts the parsed
// values to `POST /admin/crm/sales/command` with the record's version and one request id per intent.
import { defineFormContract, defineFormSchema } from '@faifoapp/ketjs-view'
import type {
  FormContract,
  FormFieldRule,
  FormSession,
  FormTransport,
  FormValues,
  ValidationIssue,
} from '@faifoapp/ketjs-view'
import { createWriteForm, saidIssue, writeTransport } from '../../../../ui/client/write-form.ts'
import type { Lang, SalesNotice } from './types.ts'

export type CommandForm = FormContract & { command: string }

/** One command's form: its name on the server and the fields it accepts. */
export const defineCommandForm = (
  command: string,
  fields: Record<string, FormFieldRule>,
  validate?: (values: Readonly<FormValues>) => true | ValidationIssue[],
): CommandForm => ({
  ...defineFormContract(
    `crm.sales.${command}`,
    defineFormSchema({ fields, ...(validate ? { validate: (values) => validate(values) } : {}) }),
  ),
  command,
})

/** Text as typed; an empty optional one is still sent, because the command reads it as "clear this". */
export const text = (rule: FormFieldRule = {}): FormFieldRule => ({
  type: 'text',
  trim: true,
  ...(rule.required ? {} : { empty: 'keep' as const }),
  ...rule,
})
export const requiredText = (rule: FormFieldRule = {}): FormFieldRule => text({ required: true, ...rule })
export const email = (rule: FormFieldRule = {}): FormFieldRule =>
  text({ pattern: /^$|^[^\s@]+@[^\s@]+$/, ...rule })
export const number = (rule: FormFieldRule = {}): FormFieldRule => ({ type: 'float', ...rule })
export const day = (rule: FormFieldRule = {}): FormFieldRule => ({ type: 'date', ...rule })
export const moment = (rule: FormFieldRule = {}): FormFieldRule => ({ type: 'datetime', ...rule })
export const flag = (): FormFieldRule => ({ type: 'bool' })
export const many = (): FormFieldRule => ({ type: 'text', multiple: true })
export const percent = (rule: FormFieldRule = {}): FormFieldRule => number({ min: 0, max: 100, ...rule })

export type CommandReply = {
  location: string
  response?: { message: string; fields: Record<string, string>; code: string }
  notice?: SalesNotice
}

const lineField = /^(product|quantity|price|discount|tax)-(\d+)$/

/** The parsed values as the command reads them: one pair per field, quote lines numbered. */
export const commandPairs = (contract: FormContract, values: FormValues): Record<string, string> => {
  const pairs: Record<string, string> = {}
  for (const [name, rule] of Object.entries(contract.schema.fields)) {
    const value = values[name]
    if (rule.type === 'array') {
      for (const [index, line] of ((value as FormValues[] | undefined) ?? []).entries())
        for (const [part, held] of Object.entries(line)) pairs[`${part}-${index}`] = String(held ?? '')
    } else if (rule.multiple) pairs[name] = ((value as string[] | undefined) ?? []).join(',')
    else if (rule.type === 'bool') {
      // An unchecked box is absent from a native post, and the command reads it that way.
      if (value === true) pairs[name] = '1'
    } else pairs[name] = value === undefined || value === null ? '' : String(value)
  }
  return pairs
}

/** The issue path of a server field name: `price-0` is the price of the first quote line. */
const pathOf = (field: string) => {
  const line = field.match(lineField)
  return line ? `lines.${line[2]}.${line[1]}` : field
}

/** What the form sends beside its fields, and where the reply goes. */
export type FormSpec = {
  key: string
  formId: string
  form: CommandForm
  recordId: string
  revision: string
  hidden: Record<string, string>
  initial: FormValues
  /** A one-click command: nothing of the form is on screen, so its refusal is said on the page. */
  silent?: boolean
}

export const commandTransport = (action: string, spec: () => FormSpec) =>
  writeTransport<FormValues, CommandReply>(
    (submission, signal) => {
      const { form, hidden } = spec()
      const versioned = submission.expectedRevision && 'version' in hidden
      return fetch(action, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'x-crm-sales-resolve': '1' },
        body: new URLSearchParams({
          ...hidden,
          ...(versioned ? { version: submission.expectedRevision! } : {}),
          ...commandPairs(form, submission.values),
          requestId: submission.mutationId,
        }),
        signal,
      })
    },
    (body, submission) => {
      const reply = body as Partial<CommandReply>
      if (!reply.location) return null
      if (reply.response) {
        const { code, fields, message } = reply.response
        // The server could not finish; the same request id makes sending it again safe.
        if (code === 'E_RETRY') throw new Error(message)
        const known = Object.entries(fields)
          .map(([field, words]) => saidIssue(pathOf(field), words))
          .filter((issue) => Object.hasOwn(spec().form.schema.fields, issue.field!.split('.')[0]!))
        return {
          status: code === 'E_CONFLICT' ? 'conflict' : 'invalid',
          issues: [...known, saidIssue(null, message)],
        }
      }
      return {
        status: 'committed',
        accepted: submission.values,
        // The next read brings the record's new version.
        revision: submission.expectedRevision ?? submission.mutationId,
        value: reply as CommandReply,
      }
    },
  )

/** The name an issue is said under: the price of the first quote line is `price-0`. */
export const controlName = (field: string) => {
  const line = field.match(/^lines\.(\d+)\.(\w+)$/)
  return line ? `${line[2]}-${line[1]}` : field
}

export type SalesFormSession = FormSession<FormValues, CommandReply>
export const openForm = (spec: FormSpec, transport: FormTransport<FormValues, CommandReply>, lang: Lang) =>
  createWriteForm<FormValues, CommandReply>(spec.form as FormContract<FormValues>, {
    lang,
    recordId: spec.recordId || 'new',
    revision: spec.revision || null,
    initial: spec.initial,
    transport,
    say: (issue) => issueWords(issue, lang),
    nameOf: controlName,
  })

/** What a form's own check says. */
const issueWords = (issue: ValidationIssue, lang: Lang): string => {
  const t = (vi: string, en: string) => (lang === 'en' ? en : vi)
  const { min, max } = issue.params as { min?: number; max?: number }
  switch (issue.code) {
    case 'required':
      return t('Nhập trường này.', 'Fill in this field.')
    case 'min':
      return t(`Nhập từ ${min} trở lên.`, `Enter ${min} or more.`)
    case 'max':
      return t(`Nhập tối đa ${max}.`, `Enter ${max} at most.`)
    case 'min_items':
      return t('Thêm ít nhất một dòng.', 'Add at least one line.')
    case 'max_items':
      return t(`Tối đa ${max} dòng.`, `At most ${max} lines.`)
    case 'pattern':
      return t('Định dạng chưa đúng.', 'This format is not valid.')
    default:
      return t('Kiểm tra trường này.', 'Check this field.')
  }
}
