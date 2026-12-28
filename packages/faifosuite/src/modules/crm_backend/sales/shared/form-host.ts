// The form sessions of one drawn page. A session belongs to the form on screen: it opens when the form is
// first drawn, keeps what is typed while the page redraws around it, and ends when the form goes.
import { attachForm, effect } from '@faifoapp/ketjs-view'
import type { FormValues, ValidationIssue } from '@faifoapp/ketjs-view'
import type { WriteForm, WriteState } from '../../../../ui/client/write-form.ts'
import {
  commandTransport,
  controlName,
  openForm,
  type CommandReply,
  type FormSpec,
  type SalesFormSession,
} from './command.ts'
import type { Lang } from './types.ts'

/** Runs `create` without the page that is being drawn following what it reads. */
const apart = <T>(create: () => T): T => {
  const made: T[] = []
  effect(() => {
    if (!made.length) made.push(create())
  })()
  return made[0]!
}

type Held = {
  /** What the page draws now. */
  spec: FormSpec
  /** What the draft was started from; its versions are the ones a submit is checked against. */
  basis: FormSpec
  write: WriteForm<FormValues, CommandReply>
  session: SalesFormSession
  form: HTMLFormElement | null
  stop: () => void
  landedAt: number | null
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
const controlsOf = (form: HTMLFormElement, name: string): Control[] =>
  Array.from(form.elements).filter(
    (element): element is Control =>
      (element instanceof HTMLInputElement ||
        element instanceof HTMLSelectElement ||
        element instanceof HTMLTextAreaElement) &&
      (element.name === name || element.name === `${name}[]`),
  )

/** The controls of a form as its schema names them: groups as lists. Quote lines are written by their grid. */
const read =
  (session: SalesFormSession) =>
  (form: HTMLFormElement): FormValues => {
    const values: FormValues = {}
    for (const [name, rule] of Object.entries(session.contract.schema.fields)) {
      const controls = controlsOf(form, name)
      const first = controls[0]
      if (!first) continue
      const checked = controls.filter(
        (control): control is HTMLInputElement => control instanceof HTMLInputElement && control.checked,
      )
      if (rule.multiple) values[name] = checked.map((control) => control.value)
      else if (rule.type === 'bool') values[name] = checked.length > 0
      else if (first instanceof HTMLInputElement && first.type === 'radio')
        values[name] = checked[0]?.value ?? ''
      else values[name] = first.value
    }
    return values
  }

/** A day keeps its value in a hidden control; the one a reader types in takes the focus. */
const focusDay = (form: HTMLFormElement, issues: readonly ValidationIssue[]) => {
  const first = issues.find((issue) => issue.field !== null)?.field
  const control = first ? controlsOf(form, controlName(first))[0] : undefined
  if (control?.type !== 'hidden') return
  control
    .closest('[data-ui="date-time-controls"], [data-ui="date-field-control"]')
    ?.querySelector<HTMLInputElement>('[data-ui="date-entry"] input')
    ?.focus()
}

export const createFormHost = (options: {
  action: string
  lang: Lang
  /** Follows a write that landed. */
  landed: (reply: CommandReply) => void
  /** Reads the page again after someone else's change was found. */
  refresh: () => Promise<void>
}) => {
  const held = new Map<string, Held>()
  let drawn = new Set<string>()

  const create = (spec: FormSpec): Held =>
    apart(() => {
      const write = openForm(
        spec,
        commandTransport(options.action, () => ({
          ...entry.basis,
          hidden: { ...entry.basis.hidden, context: entry.spec.hidden.context ?? '' },
        })),
        options.lang,
      )
      const entry: Held = {
        spec,
        basis: spec,
        write,
        session: write.session,
        form: null,
        stop: () => {},
        landedAt: null,
      }
      held.set(spec.key, entry)
      return entry
    })

  /** The form as it is drawn: what is in it and what it says now. */
  const open = (spec: FormSpec): { initial: FormValues; state: WriteState } => {
    drawn.add(spec.key)
    const entry = held.get(spec.key) ?? create(spec)
    entry.spec = spec
    // A control drawn anew shows the draft, not what the form started from.
    return {
      initial: { ...entry.basis.initial, ...entry.session.values.peek() },
      state: entry.write.state(),
    }
  }

  const bind = (entry: Held, form: HTMLFormElement, lifetime: AbortSignal) => {
    entry.stop()
    const { session } = entry
    // The parts of a date and time are drawn disabled until its picker wakes up. The adapter keeps the state
    // it finds and would lock them again at the next refusal, so it must find them ready.
    for (const part of form.querySelectorAll<HTMLInputElement | HTMLButtonElement>(
      '[data-ui="date-time-parts"] :is(input, button)',
    ))
      part.disabled = false
    const detach = attachForm(form, session, {
      signal: lifetime,
      read: read(session),
      control: (issue: ValidationIssue) => {
        return issue.field === null ? null : (controlsOf(form, controlName(issue.field))[0] ?? null)
      },
      formatIssue: entry.write.say,
      onOutcome: (outcome) => {
        if (outcome.status === 'committed') {
          entry.landedAt = Date.now()
          options.landed(outcome.value as CommandReply)
        }
        if (outcome.status === 'conflict') void options.refresh()
        if (outcome.status === 'invalid') focusDay(form, outcome.issues)
      },
    })
    // The adapter writes one control per field; a checkbox group shares its field between controls.
    const groups = Object.entries(session.contract.schema.fields).filter(([, rule]) => rule.multiple)
    const stopGroups = groups.length
      ? effect(() => {
          const values = session.values()
          for (const [name] of groups)
            for (const control of controlsOf(form, name))
              if (control instanceof HTMLInputElement)
                control.checked = ((values[name] as string[] | undefined) ?? []).includes(control.value)
        })
      : () => {}
    entry.form = form
    entry.stop = () => {
      detach()
      stopGroups()
      entry.form = null
      entry.stop = () => {}
    }
  }

  const close = (key: string) => {
    const entry = held.get(key)
    if (!entry) return
    entry.stop()
    entry.write.dispose()
    held.delete(key)
  }

  /** A pristine form follows the record; a draft keeps the version it was started from. */
  const follow = (entry: Held, readAt: number) => {
    const { session, spec, basis } = entry
    if (entry.landedAt !== null) {
      if (readAt < entry.landedAt) return
      entry.landedAt = null
    } else {
      const same =
        spec.revision === basis.revision &&
        JSON.stringify([spec.initial, spec.hidden]) === JSON.stringify([basis.initial, basis.hidden])
      if (same || session.status.peek() === 'conflict') return
    }
    if (session.receive({ values: spec.initial, revision: spec.revision || null })) entry.basis = spec
  }

  return {
    /** Call before drawing: forms not opened again by the drawing end with `sync`. */
    begin: () => {
      drawn = new Set()
    },
    open,
    /** Call after drawing: binds new forms, ends the ones that left, lets pristine ones follow the record. */
    sync: (root: ParentNode, lifetime: AbortSignal, readAt: number) => {
      for (const key of [...held.keys()]) if (!drawn.has(key)) close(key)
      for (const entry of [...held.values()]) {
        const form = root.querySelector(`form[id="${CSS.escape(entry.spec.formId)}"]`)
        if (!(form instanceof HTMLFormElement)) continue
        if (entry.form !== form) bind(entry, form, lifetime)
        follow(entry, readAt)
      }
    },
    /** Whether something typed would be lost, apart from the form being sent. */
    dirty: (except?: string) =>
      [...held.values()].some(
        (entry) =>
          entry.spec.key !== except &&
          (entry.session.locked.peek() || (entry.session.dirty.peek() && entry.landedAt === null)),
      ),
    discard: (except?: string) => {
      for (const key of [...held.keys()]) {
        if (key === except) continue
        const entry = held.get(key)!
        // A form still on screen starts over; one whose write is unresolved is dropped with its page.
        if (!entry.session.reset()) close(key)
      }
    },
    /** What the one-click commands of the page were refused for. */
    refusal: (): WriteState | null => {
      for (const entry of held.values())
        if (entry.spec.silent && entry.write.state().status !== 'idle') return entry.write.state()
      return null
    },
    /** Sends a command that has no form on screen, such as a card dropped on another stage. */
    run: async (spec: FormSpec): Promise<WriteState | null> => {
      const entry = create({ ...spec, silent: true })
      const outcome = await entry.session.submit()
      const said = entry.write.state.peek()
      const landed = outcome.status === 'committed'
      close(spec.key)
      if (landed) {
        options.landed(outcome.value as CommandReply)
        return null
      }
      if (outcome.status === 'conflict') void options.refresh()
      return said
    },
    /** The draft of a form, for what the page computes from it. */
    values: (key: string): FormValues | null => held.get(key)?.session.values() ?? null,
    /** The same, without following it. */
    peek: (key: string): FormValues | null => held.get(key)?.session.values.peek() ?? null,
    /** Words beside each control of a form, by its name. */
    errors: (key: string): Record<string, string> => held.get(key)?.write.state().errors ?? {},
    set: (key: string, field: string, value: unknown) => held.get(key)?.session.set(field, value),
    keyOf: (form: Element | null) =>
      [...held.values()].find((entry) => entry.form === form)?.spec.key ?? null,
    /** The reader compared the two versions: their draft now stands on the current one. */
    adopt: async (key: string) => {
      await options.refresh()
      const entry = held.get(key)
      if (!entry) return
      const draft = entry.session.values.peek()
      if (!entry.session.reset({ values: entry.spec.initial, revision: entry.spec.revision || null })) return
      entry.basis = entry.spec
      for (const [name, value] of Object.entries(draft)) entry.session.set(name, value)
    },
    dispose: () => {
      for (const key of [...held.keys()]) close(key)
    },
  }
}
export type FormHost = ReturnType<typeof createFormHost>
