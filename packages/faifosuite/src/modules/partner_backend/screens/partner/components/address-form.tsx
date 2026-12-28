// One address of a partner, in the dialog the partner page opens: the island this module puts into its
// own `partner_backend:address.form` joint.
//
// The fields are one KetJS form session, which keeps the draft through a refusal, sends one save at a
// time and repeats the same save after a lost answer. The provinces and divisions of a country are a
// Mirror's readings, keyed by country and parent: choosing again abandons the reading before it.

import { createMirror, effect, signal } from '@faifoapp/ketjs-view'
import type { IslandController, JSXChild, ValidationIssue } from '@faifoapp/ketjs-view'
import { ActionGroup, Button, Field, FormGrid, Notice, Stack, Text } from 'faifo-design'
import type { FieldProps } from 'faifo-design'
import { SessionForm, sessionDraftId } from '../../../../../ui/client/island-markup.tsx'
import { createWriteForm, saidIssue, writeTransport } from '../../../../../ui/client/write-form.ts'
import { PARTNER_KIND } from '../../../paths.ts'
import { addressForm, type AddressFormValues } from '../form.ts'
import type { AddressFormProps, Division } from '../types.ts'

type Name = keyof AddressFormValues
type DivisionKey = readonly ['address.divisions', country: string, parent: string | null]

const parseDivisions = (raw: unknown): Division[] => {
  if (!Array.isArray(raw)) throw new Error('Invalid divisions')
  return raw.map((row: { id: unknown; officialName: unknown }) => ({
    id: String(row.id),
    officialName: String(row.officialName),
  }))
}

const readDivisions = async ([, countryCode, parentId]: DivisionKey, context: { signal: AbortSignal }) => {
  const response = await fetch('/_ket/fn/address.listDivisionChildren', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ countryCode, parentId, limit: 1000 }),
    signal: context.signal,
  })
  const payload = (await response.json()) as { ok?: boolean; value?: unknown }
  if (!response.ok || payload.ok === false) throw new Error(`HTTP ${response.status}`)
  return payload.value
}

type AddressReply = Partial<{
  ok: boolean
  id: string
  issues: { field: string | null; message: string }[]
}>

/** The route answers a refusal with its sentences already in the reader's language. */
const transportTo = (action: string) =>
  writeTransport<AddressFormValues, { id: string }>(
    (submission, signal) =>
      fetch(action, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        // A new address is saved under the attempt's own id, so repeating it saves the same address.
        body: JSON.stringify({
          ...submission.values,
          isDefault: submission.values.isDefault ? '1' : '',
          id: submission.mutationId,
        }),
        signal,
      }),
    (body, { values }) => {
      const { ok, id, issues } = body as AddressReply
      if (issues)
        return { status: 'invalid', issues: issues.map(({ field, message }) => saidIssue(field, message)) }
      return ok && id ? { status: 'committed', accepted: values, revision: id, value: { id } } : null
    },
  )

const FORM_ID = 'partner-address-form'

/** The button that reads the divisions again after a failed reading. */
const RETRY_ID = 'partner-address-retry'

const partnerOf = (action: string): string =>
  decodeURIComponent(/\/partners\/([^/]+)\/addresses/u.exec(action)?.[1] ?? '')

const countryOf = ({ address, defaultCountry }: Readonly<AddressFormProps>): string =>
  String(address.countryCode || defaultCountry || 'VN')

/** The session of the form, whose words and requests belong to this address. */
export const openAddress = (props: Readonly<AddressFormProps>) => {
  const { labels, address } = props
  return createWriteForm(addressForm, {
    lang: props.lang,
    recordId: address.id ?? 'new',
    revision: null,
    initial: {
      use: address.use ?? 'contact',
      street1: address.street1 ?? '',
      street2: address.street2 ?? '',
      locality: address.locality ?? '',
      postalCode: address.postalCode ?? '',
      countryId: countryOf(props),
      provinceId: String(props.provinceId ?? ''),
      divisionId: String(address.divisionId ?? ''),
      isDefault: address.isDefault === true,
    },
    transport: transportTo(props.action),
    say: (issue) => labels[issue.messageKey] ?? issue.messageKey,
  })
}

export const addressFormIsland = (props: Readonly<AddressFormProps>): IslandController => {
  const { labels, address } = props
  const firstCountry = countryOf(props)
  const firstProvince = String(props.provinceId ?? '')
  const write = openAddress(props)
  const { session } = write
  const mirror = createMirror({ gcMs: 60_000 })
  const chosen = signal({ country: firstCountry, province: firstProvince })
  // What the page already read is shown as it is; only another choice is read here.
  const provinceReading = mirror.read<DivisionKey, Division[]>({
    key: () => (chosen().country === firstCountry ? null : ['address.divisions', chosen().country, null]),
    load: readDivisions,
    parse: parseDivisions,
  })
  const divisionReading = mirror.read<DivisionKey, Division[]>({
    key: () => {
      const { country, province } = chosen()
      return !province || (country === firstCountry && province === firstProvince)
        ? null
        : ['address.divisions', country, province]
    },
    load: readDivisions,
    parse: parseDivisions,
  })
  const provinces = () =>
    chosen().country === firstCountry ? props.provinces : (provinceReading.data() ?? [])
  const divisions = () => {
    const { country, province } = chosen()
    if (!province) return []
    return country === firstCountry && province === firstProvince
      ? props.divisions
      : (divisionReading.data() ?? [])
  }
  let root: HTMLElement | null = null
  let stopDraft: (() => void) | undefined

  const sentence = (issue: ValidationIssue | undefined): string | null => (issue ? write.say(issue) : null)
  const id = (name: Name) => `partner-address-${name}`
  const saving = () => session.status() === 'submitting'
  /** While a save is under way or its answer is missing, the session takes no change: the fields say so. */
  const locked = () => session.locked()

  const field = (name: Name, label: string, extra: Partial<FieldProps> = {}) => (
    <Field
      id={id(name)}
      name=""
      label={label}
      value={String(session.values()[name] ?? '')}
      error={sentence(session.errors(name, true)[0])}
      disabled={locked()}
      autocomplete="off"
      onInput={(event) => session.set(name, (event.currentTarget as HTMLInputElement).value)}
      onBlur={() => session.touch(name)}
      {...extra}
    />
  )
  const select = (
    name: Name,
    label: string,
    options: { value: string; label: string }[],
    choose: (value: string) => void = () => {},
    extra: Partial<FieldProps> = {},
  ) =>
    field(name, label, {
      type: 'select',
      options,
      onInput: undefined,
      onChange: (event) => {
        const value = (event.currentTarget as HTMLSelectElement).value
        session.set(name, value)
        choose(value)
      },
      ...extra,
    })

  const chooseCountry = (country: string) => {
    session.set('provinceId', '')
    session.set('divisionId', '')
    chosen.set({ country, province: '' })
  }
  const chooseProvince = (province: string) => {
    session.set('divisionId', '')
    chosen.set({ country: chosen().country, province })
  }

  /** Close the dialog around this form and have the page read the partner again. */
  const finish = () => {
    const layer = root?.closest<HTMLElement>('[data-ui="modal-layer"]')
    layer?.querySelector<HTMLElement>('[data-ui="modal-close"]')?.click()
    document.dispatchEvent(
      new CustomEvent('faifo:records-changed', {
        cancelable: true,
        // The record runtime reads its own context. A shell refresh would capture the
        // dialog URL while the close control is still checking for unsaved changes.
        detail: { kind: PARTNER_KIND, ids: [partnerOf(props.action)], page: true },
      }),
    )
  }

  const submit = async (event?: Event) => {
    event?.preventDefault()
    if (saving()) return
    const attempt = await (session.status() === 'unknown' ? session.retry() : session.submit())
    if (attempt.status === 'committed') {
      session.reset({ values: attempt.accepted, revision: attempt.revision })
      // Nothing is unsaved now, so the dialog closes without asking.
      requestAnimationFrame(finish)
    } else if (attempt.status === 'invalid')
      requestAnimationFrame(() => root?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
  }

  const onClick = (event: Event) => {
    if (!(event.target as Element).closest(`#${RETRY_ID}`)) return
    void (provinceReading.error() ? provinceReading : divisionReading).refetch()
  }

  const noticeAbove = (): JSXChild => {
    const { status, message } = write.state()
    if (status === 'unknown')
      return <Notice tone="danger" title={labels.unknown!} message={message || labels.unknownHint!} />
    if (message) return <Notice tone="danger" title={message} message="" />
    if (provinceReading.error() || divisionReading.error())
      return (
        <Notice
          tone="danger"
          title={labels.loadError!}
          message=""
          actions={<Button id={RETRY_ID} label={labels.retry!} />}
        />
      )
    return !provinceReading.fetching() && provinces().length === 0 ? (
      <Notice tone="warning" title={labels.catalogMissing!} message="" />
    ) : null
  }

  const choices = (first: string, rows: Division[]) => [
    { value: '', label: first },
    ...rows.map((row) => ({ value: row.id, label: row.officialName })),
  ]

  return {
    view: () => {
      const provincesLoading = provinceReading.fetching()
      const divisionsLoading = divisionReading.fetching()
      return (
        <SessionForm id={FORM_ID} action={props.action} dirty={session.dirty()} onSubmit={submit}>
          <Stack
            items={[
              noticeAbove(),
              <FormGrid
                columns={2}
                items={[
                  select('use', labels.use!, props.uses),
                  select('countryId', labels.country!, props.countries, chooseCountry, { required: true }),
                  field('street1', labels.street!, { required: true, maxLength: 200, span: 'full' }),
                  field('street2', labels.street2!, { maxLength: 200, span: 'full' }),
                  select(
                    'provinceId',
                    labels.province!,
                    choices(provincesLoading ? labels.loading! : labels.chooseProvince!, provinces()),
                    chooseProvince,
                    { required: true, disabled: locked() || provincesLoading },
                  ),
                  select(
                    'divisionId',
                    labels.division!,
                    choices(divisionsLoading ? labels.loading! : labels.chooseDivision!, divisions()),
                    undefined,
                    { required: true, disabled: locked() || divisionsLoading || !chosen().province },
                  ),
                  field('locality', labels.locality!, { maxLength: 200, help: labels.localityHint }),
                  field('postalCode', labels.postalCode!, { maxLength: 32, inputMode: 'numeric' }),
                  field('isDefault', labels.default!, {
                    type: 'checkbox',
                    value: '1',
                    checked: session.values().isDefault === true,
                    onInput: undefined,
                    onChange: (event) =>
                      session.set('isDefault', (event.currentTarget as HTMLInputElement).checked),
                  }),
                ]}
              />,
              address.oneLine ? <Text tone="muted">{address.oneLine}</Text> : null,
              <ActionGroup
                actions={[
                  <Button
                    type="submit"
                    variant="primary"
                    label={session.status() === 'unknown' ? labels.retry! : props.submitLabel}
                    disabled={saving() || provincesLoading || divisionsLoading}
                  />,
                ]}
              />,
            ]}
          />
        </SessionForm>
      )
    },
    mount: (context) => {
      root = context.root as unknown as HTMLElement
      root.addEventListener('click', onClick, { signal: context.lifetime })
      mirror.attach(context.lifetime)
      stopDraft = effect(() => {
        const dirty = session.dirty()
        const box = root?.querySelector<HTMLInputElement>(`#${sessionDraftId(FORM_ID)}`)
        if (box) box.checked = dirty
      })
    },
    dispose: () => {
      stopDraft?.()
      write.dispose()
      mirror.dispose()
    },
  }
}
