import { randomUUID } from 'node:crypto'
import { json, text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { defineFormSchema, type FormSchema } from '@faifoapp/ketjs-view'
import { formRefusalIssues, readForm, seeOther } from '../backend/forms.ts'
import type { AnyRow, Req } from '../backend/screen.ts'
import { configurationForm } from './screens/configuration-create/form.ts'
import { addLineForm, addPaymentForm, buyerForm } from './screens/order/forms.ts'
import { createPaymentMethodForm } from './screens/payment-method-create/form.ts'
import { linkPaymentMethodForm } from './screens/payment-method-link/form.ts'
import { createOrderForm } from './screens/register/form.ts'
import { createSessionForm } from './screens/session-create/form.ts'
import { closeSessionForm } from './screens/session/form.ts'
import { posFormRefusal, type PosRefusal } from './shared/refusal.ts'

type Values = Record<string, string | undefined>
type Call = (fn: string, input: Record<string, unknown>) => Promise<unknown>
type Run = {
  /** The record the command acts on; empty for a create. */
  id: string
  /** The id of whatever the command creates: the same submit sent twice creates it once. */
  newId: string
  values: Values
  /** The revision the reader saw, when the form named one. */
  revision: number | undefined
  call: Call
  /** The Loyalty wrapper of a POS function where the deployment composes it. */
  installed: (name: string) => string
}
type Command = {
  /** The function the viewer must be allowed; `installed` picks the Loyalty wrapper. */
  permission: string | ((installed: Run['installed']) => string)
  schema: FormSchema
  alias?: Readonly<Record<string, string>>
  run: (command: Run) => Promise<unknown>
}

const noFields = defineFormSchema({ fields: {} })
const refused = (message: string) => ({ ok: false, errors: [{ message }] })
/** TT99 C22: the invoice in the organisation's name, a person's, or as the customer is marked. */
const invoiceChoice = (value: string | undefined): boolean | null =>
  value === 'organisation' ? true : value === 'person' ? false : null
const stamped = (revision: number | undefined) =>
  revision === undefined ? {} : { expectedRevision: revision }

const COMMANDS = {
  'order.line': {
    permission: 'pos.addLine',
    schema: addLineForm,
    run: ({ id, newId, values, revision, call }) =>
      call('pos.addLine', { id: newId, orderId: id, ...values, ...stamped(revision) }),
  },
  'order.buyer': {
    permission: 'pos.updateOrder',
    schema: buyerForm,
    run: async ({ id, values, revision, call }) => {
      const order = revision === undefined ? ((await call('pos.getOrder', { id })) as AnyRow | null) : null
      return call('pos.updateOrder', {
        id,
        expectedRevision: revision ?? Number(order?.revision ?? 0),
        ...(values.partnerId ? { partnerId: values.partnerId } : { clearPartner: true }),
        invoiceToOrganisation: invoiceChoice(values.invoiceTo),
      })
    },
  },
  'order.payment': {
    permission: 'pos.addPayment',
    schema: addPaymentForm,
    alias: { tenderedAmount: 'amount' },
    run: ({ id, newId, values, revision, call }) =>
      call('pos.addPayment', { id: newId, orderId: id, ...values, ...stamped(revision) }),
  },
  'order.validate': {
    permission: (installed) => installed('validateOrder'),
    schema: noFields,
    run: ({ id, revision, call, installed }) =>
      call(installed('validateOrder'), { id, ...stamped(revision) }),
  },
  'order.cancel': {
    permission: (installed) => installed('cancelOrder'),
    schema: noFields,
    run: ({ id, revision, call, installed }) => call(installed('cancelOrder'), { id, ...stamped(revision) }),
  },
  'order.refund': {
    permission: (installed) => installed('refundOrder'),
    schema: noFields,
    run: async ({ id, newId, revision, call, installed }) => {
      const [order, sessions] = (await Promise.all([
        call('pos.getOrder', { id }),
        call('pos.listSessions', { state: 'opened' }),
      ])) as [AnyRow | null, AnyRow[]]
      const session = sessions.find((candidate) => candidate.configId === order?.configId)
      if (!order || !session) return refused('return requires an open session')
      return call(installed('refundOrder'), {
        id: newId,
        originalOrderId: id,
        sessionId: session.id,
        expectedRevision: revision ?? order.revision,
      })
    },
  },
  'session.open': {
    permission: 'pos.openSession',
    schema: noFields,
    run: ({ id, revision, call }) => call('pos.openSession', { id, ...stamped(revision) }),
  },
  'session.closing': {
    permission: 'pos.startClosing',
    schema: noFields,
    run: ({ id, revision, call }) => call('pos.startClosing', { id, ...stamped(revision) }),
  },
  'session.close': {
    permission: 'pos.closeSession',
    schema: closeSessionForm,
    run: ({ id, values, revision, call }) =>
      call('pos.closeSession', { id, ...values, ...stamped(revision) }),
  },
  'session.create': {
    permission: 'pos.createSession',
    schema: createSessionForm,
    run: ({ newId, values, call }) => call('pos.createSession', { id: newId, ...values }),
  },
  'register.create': {
    permission: 'pos.createOrder',
    schema: createOrderForm,
    run: ({ id, newId, values, call }) => {
      const organisation = invoiceChoice(values.invoiceTo)
      return call('pos.createOrder', {
        id: newId,
        sessionId: id,
        ...(values.partnerId ? { partnerId: values.partnerId } : {}),
        ...(organisation === null ? {} : { invoiceToOrganisation: organisation }),
      })
    },
  },
  'configuration.create': {
    permission: 'pos.saveConfig',
    schema: configurationForm,
    run: ({ newId, values, call }) => call('pos.saveConfig', { id: newId, ...values }),
  },
  'method.create': {
    permission: 'pos.savePaymentMethod',
    schema: createPaymentMethodForm,
    run: ({ newId, values: { isCash, ...values }, call }) =>
      call('pos.savePaymentMethod', { id: newId, ...values, isCash: isCash === '1' }),
  },
  'method.link': {
    permission: 'pos.linkPaymentMethod',
    schema: linkPaymentMethodForm,
    run: ({ values, call }) =>
      call('pos.linkPaymentMethod', { id: `${values.configId}:${values.paymentMethodId}`, ...values }),
  },
} satisfies Record<string, Command>

export type PosCommandName = keyof typeof COMMANDS

const commandOf = (name: string | undefined): (Command & { name: PosCommandName }) | null =>
  name && Object.hasOwn(COMMANDS, name)
    ? { ...COMMANDS[name as PosCommandName], name: name as PosCommandName }
    : null

/**
 * A cross-origin POST carries the signed-in user's session cookie without their intent, and every
 * write behind these routes acts on money, stock or customer records.
 */
export const crossSite = (req: Req): boolean => {
  if (req.headers['sec-fetch-site'] === 'cross-site') return true
  const origin = req.headers.origin
  if (typeof origin !== 'string' || !origin) return false
  try {
    return new URL(origin).host !== String(req.headers.host ?? '')
  } catch {
    return true
  }
}

const installedOf = async (ctx: ServeContext, req: Req): Promise<Run['installed']> => {
  const { functions } = await ctx.live(req)
  return (name) => (functions[`loyalty_pos.${name}`] ? `loyalty_pos.${name}` : `pos.${name}`)
}

/** Which of these commands the viewer may run. A page offers only these, and the write checks again. */
export const allowedCommands = async <Name extends PosCommandName>(
  ctx: ServeContext,
  url: URL,
  req: Req,
  names: readonly Name[],
): Promise<Record<Name, boolean>> => {
  const installed = await installedOf(ctx, req)
  return Object.fromEntries(
    await Promise.all(
      names.map(async (name) => {
        const { permission }: Command = COMMANDS[name]
        return [
          name,
          await ctx.allows(typeof permission === 'string' ? permission : permission(installed), url, req),
        ] as const
      }),
    ),
  ) as Record<Name, boolean>
}

export type PosSubmit =
  | { status: 'forbidden' }
  | { status: 'done'; id: string }
  | { status: 'refused'; form: Values; refusal: PosRefusal; schema: FormSchema }

/** Run one command for a submitted form, whether the browser runtime or a native POST sent it. */
export const submitCommand = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  name: PosCommandName,
  id: string,
  form: Record<string, string>,
  newId: string = randomUUID(),
): Promise<PosSubmit> => {
  const command: Command = COMMANDS[name]
  if (!(await allowedCommands(ctx, url, req, [name]))[name]) return { status: 'forbidden' }
  const refusal = posFormRefusal(ctx.translate(ctx.localeOf(url, req)))
  const values = refusal.check(
    command.schema,
    Object.fromEntries(Object.keys(command.schema.fields).map((key) => [key, form[key] || undefined])),
  ) as Values | null
  if (values) {
    const revision = /^\d+$/u.test(form.revision ?? '') ? Number(form.revision) : undefined
    const result = await command.run({
      id,
      newId,
      values,
      revision,
      call: (fn, input) => ctx.call(fn, input, url, req),
      installed: await installedOf(ctx, req),
    })
    if (refusal.accept(result, command.schema.fields, command.alias))
      return { status: 'done', id: String((result as AnyRow).id ?? newId) }
  }
  return { status: 'refused', form, refusal, schema: command.schema }
}

/** The record runtime's commands: `{ command, id, …fields }` in, field-addressed refusals out. */
export const commandRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'POST') return text('POST', { status: 405 })
    if (crossSite(req)) return text('Forbidden', { status: 403 })
    if (!String(req.headers['content-type'] ?? '').startsWith('application/json'))
      return text('application/json', { status: 415 })
    const form = await readForm(req)
    const command = commandOf(form.command)
    if (!command) return text('unknown command', { status: 400 })
    const key = req.headers['idempotency-key']
    const outcome = await submitCommand(
      ctx,
      url,
      req,
      command.name,
      form.id ?? '',
      form,
      typeof key === 'string' && /^[\w-]{16,64}$/u.test(key) ? key : undefined,
    )
    if (outcome.status === 'forbidden') return json({ ok: false }, { status: 403 })
    if (outcome.status === 'refused')
      return json(
        { ok: false, error: { issues: formRefusalIssues(outcome.refusal, outcome.schema) } },
        { status: 422 },
      )
    return json({ ok: true, value: { id: outcome.id } })
  }

/**
 * The native half of a page's forms. It answers a POST with the redirect of a stored command or a
 * plain refusal, and hands a refused form back for the page to show again with status 422.
 */
export const nativeSubmit = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  /** The command a submitted form names, or null when the page has none by that name. */
  name: (action: string) => string | null,
  id: string,
  done: (id: string) => string,
  /** The form, when the route had to read it to know which page answers. */
  submitted?: Record<string, string>,
): Promise<
  | { answer: ReturnType<typeof text>; refused?: undefined }
  | { answer?: undefined; refused: Extract<PosSubmit, { status: 'refused' }> }
> => {
  if (crossSite(req)) return { answer: text('Forbidden', { status: 403 }) }
  const form = submitted ?? (await readForm(req))
  const command = commandOf(name(form.action ?? form.__command ?? '') ?? undefined)
  if (!command) return { answer: text('unknown action', { status: 400 }) }
  const outcome = await submitCommand(ctx, url, req, command.name, id, form)
  if (outcome.status === 'forbidden') return { answer: text('Forbidden', { status: 403 }) }
  if (outcome.status === 'refused') return { refused: outcome }
  return { answer: seeOther(done(outcome.id)) }
}
