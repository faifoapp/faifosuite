// What every sales screen draws with: addresses, wording, command forms and the tables of one reading.
import { AdoptDraft, CommandPostForm, HiddenFields } from '../../../../ui/client/crm-sales-markup.tsx'
import {
  ActionGroup,
  Badge,
  Button,
  EmptyState,
  FaifoTable,
  Field,
  FormActions,
  FormGrid,
  LinkButton,
  Link,
  Notice,
  Section,
  Stack,
  Surface,
  Text,
} from 'faifo-design'
import type { Tone } from 'faifo-design'
import type { FormValues, JSXChild } from '@faifoapp/ketjs-view'
import { iconChevronLeft } from 'faifo-design/icons'
import { safeReturn, salesQuery } from '../address.mjs'
import { createSalesFormat, salesWords } from '../format.mjs'
import { adminSalesRoutes } from '../routes.mjs'
import type { CommandForm, FormSpec } from './command.ts'
import type { WriteState } from '../../../../ui/client/write-form.ts'
import type { FormHost } from './form-host.ts'
import type { Lang, SalesModel, SalesNotice, SalesScreenId } from './types.ts'

export type { Tone }
export type FieldProps = Parameters<typeof Field>[0]
export type FieldSpec = Omit<FieldProps, 'id'> & { id?: string }
type Option = { value: string; label: string; checked?: boolean; disabled?: boolean }
type Row = { id: string; version?: number }
type Extra = Record<string, string | number | null | undefined>

type Words = Record<string, string>
type SalesWords = Record<
  | 'kind'
  | 'terminal'
  | 'activityType'
  | 'quoteState'
  | 'sendChannel'
  | 'orderState'
  | 'quotePolicy'
  | 'payment'
  | 'messageState'
  | 'channel'
  | 'assignmentMode'
  | 'attention',
  Words
> &
  Record<'terminalTone' | 'quoteTone' | 'orderTone', Record<string, Tone>>

export type KitEnv = {
  screen: SalesScreenId
  /** The address the drawn page answers. */
  query: string
  lang: Lang
  forms: FormHost
  notice: SalesNotice | null
  /** A refusal that belongs to no form on screen. */
  refusal: WriteState | null
  requestId: string
  /** The last read did not land; the page still shows the one before it. */
  failure: 'offline' | 'error' | null
  /** Told where the open dialog's close button leads: in a client modal it is a button, not a link. */
  closesTo?: (href: string) => void
}

export type FormOptions = {
  form: CommandForm
  label: string
  fields?: (FieldSpec | null)[]
  row?: Row | null
  /** Names the subject inside the record: which activity, quote or message. */
  about?: string
  hidden?: Record<string, string | number>
  id?: string
  /** One column puts every field on its own row: a small dialog's form. */
  columns?: 1 | 2 | 3 | 4
  sections?: { id: string; title: string; description?: string; fields: (FieldSpec | null)[] }[]
  /** Draws the fields itself, such as the lines of a quote. */
  body?: (initial: FormValues, errors: Record<string, string>) => JSXChild
  /** Values the fields do not carry. */
  initial?: FormValues
  cancelHref?: string
  variant?: 'primary' | 'secondary' | 'destructive'
  /** Leaves the submit button to a confirmation or a toolbar outside the form. */
  bare?: boolean
}

const present = <T,>(rows: readonly (T | null | undefined | false)[]): T[] =>
  rows.filter((row): row is T => Boolean(row))

const initialOf = (fields: FieldSpec[], form: CommandForm): FormValues => {
  const values: FormValues = {}
  for (const field of fields) {
    // A field that only shows something is not part of the command.
    if (!Object.hasOwn(form.schema.fields, field.name)) continue
    if (field.type === 'checkbox' || field.type === 'switch')
      values[field.name] = field.checked === true || field.value === true
    else if (field.type === 'checkbox-group')
      values[field.name] = ((field.options ?? []) as Option[])
        .filter((option) => option.checked)
        .map((option) => option.value)
    else values[field.name] = field.value === null || field.value === undefined ? '' : String(field.value)
  }
  return values
}
/** A field as its form started: the draft itself lives in the form's session. */
const started = (field: FieldSpec, initial: FormValues): FieldSpec => {
  const value = initial[field.name]
  if (value === undefined) return field
  if (field.type === 'checkbox' || field.type === 'switch') return { ...field, checked: value === true }
  if (field.type === 'checkbox-group')
    return {
      ...field,
      options: ((field.options ?? []) as Option[]).map((option) => ({
        ...option,
        checked: (value as string[]).includes(option.value),
      })),
    }
  return { ...field, value: String(value ?? '') }
}

export const createKit = (model: SalesModel, env: KitEnv) => {
  const lang = env.lang
  const fmt = createSalesFormat(lang, model.clock)
  const words = salesWords(lang) as SalesWords
  const t = (vi: string, en: string): string => (lang === 'en' ? en : vi)
  const query = new URLSearchParams(env.query)
  const screen = env.screen
  const href = (target: SalesScreenId, extra: Extra = {}): string =>
    adminSalesRoutes.href(salesQuery(target, query, extra))
  const here = (extra: Extra = {}) => href(screen, extra)
  /** This address with other values, its dialog kept open. */
  const same = (extra: Extra) => {
    const next = new URLSearchParams(query)
    for (const [name, value] of Object.entries(extra))
      if (value === null || value === undefined || value === '') next.delete(name)
      else next.set(name, String(value))
    return adminSalesRoutes.href(next.toString())
  }
  const nameOf = (rows: { id: string; name: string }[], id: string | null | undefined) =>
    rows.find((row) => row.id === id)?.name ?? ''
  const person = (id: string | null | undefined) => nameOf(model.people, id)
  const owner = (id: string | null | undefined) => person(id) || t('Chưa phân công', 'Unassigned')
  const teamName = (id: string | null | undefined) => nameOf(model.teams, id)
  const stageName = (id: string) => nameOf(model.stages, id) || id

  const badge = (label: string, tone: Tone = 'neutral') => Badge({ label, tone, size: 'small' })
  const quoteBadge = (state: string) => badge(words.quoteState[state] ?? state, words.quoteTone[state])
  /** What needs attention on a record. */
  const flags = (row: { flags: string[] }) =>
    row.flags.map((flag) =>
      badge(words.attention[flag] ?? flag, flag.startsWith('overdue') ? 'danger' : 'warning'),
    )
  const muted = (children: JSXChild) => Text({ children, variant: 'bodySm', tone: 'muted' })
  const lines = (title: JSXChild, words?: JSXChild, tone: Tone | 'muted' = 'muted') => {
    // A part nobody filled in leaves no separator behind.
    const detail = typeof words === 'string' ? words.replace(/^ · | · $/gu, '') : words
    return Stack({
      gap: 'none',
      items: [
        typeof title === 'string' ? Text({ children: title, variant: 'bodyMd' }) : title,
        ...(detail
          ? [Text({ children: detail, variant: 'bodySm', tone: tone === 'neutral' ? 'muted' : tone })]
          : []),
      ],
    })
  }
  const amount = (value: number, short = false) =>
    Text({ children: short ? fmt.short(value) : fmt.money(value), variant: 'bodyMd', numeric: true })
  /** A number is a `tel:` link: the softphone, the phone or the system's handler places the call. */
  const phoneLink = (number: string | null | undefined): JSXChild =>
    number ? Link({ href: `tel:${number.replace(/[^\d+]/g, '')}`, label: number }) : '—'
  const recordHref = (id: string) => href('lead-detail', { id, returnTo: here({ id: null }) })
  const group = (actions: readonly (JSXChild | null | undefined | false)[]) => {
    const shown = present(actions)
    return shown.length ? ActionGroup({ actions: shown }) : undefined
  }
  const back = (label: string, target: string) =>
    LinkButton({ label, href: target, variant: 'secondary', icon: iconChevronLeft })
  const returnHref = () => safeReturn(adminSalesRoutes, query.get('returnTo'), href('cases')) as string

  const field = (
    name: string,
    label: string,
    value: FieldSpec['value'] = '',
    extra: Partial<FieldSpec> = {},
  ) => ({ name, label, value, ...extra }) as FieldSpec
  const choose = (
    name: string,
    label: string,
    value: string,
    rows: readonly { id: string; name: string }[],
    extra: Partial<FieldSpec> = {},
  ) =>
    field(name, label, value, {
      type: 'select',
      options: [
        ...(value === '' && !rows.some((row) => row.id === '')
          ? [{ value: '', label: t('Chưa chọn', 'Not selected') }]
          : []),
        ...rows.map((row) => ({ value: row.id, label: row.name })),
      ],
      ...extra,
    })
  const check = (name: string, label: string, value = true, extra: Partial<FieldSpec> = {}) =>
    field(name, label, null, { type: 'checkbox', checked: value, ...extra })

  const specOf = (options: Omit<FormOptions, 'label'> & { silent?: boolean }): FormSpec => {
    const { form, row = null, about = '' } = options
    const fields = present([
      ...(options.fields ?? []),
      ...(options.sections ?? []).flatMap((section) => section.fields),
    ])
    const key = [form.command, row?.id ?? '', about].join(':')
    return {
      key,
      formId:
        options.id ??
        `sales-${[form.command, row && options.silent ? row.id : '', about].filter(Boolean).join('-')}`,
      form,
      recordId: row?.id ?? '',
      revision: row?.version === undefined ? '' : String(row.version),
      hidden: {
        command: form.command,
        context: query.toString(),
        lang,
        ...(row ? { id: row.id } : {}),
        ...(row?.version === undefined ? {} : { version: String(row.version) }),
        // A quick action from the board, the planner or a list returns to it.
        ...(screen === 'lead-detail' || screen === 'lead-new' ? {} : { stay: '1' }),
        ...Object.fromEntries(
          Object.entries(options.hidden ?? {}).map(([name, value]) => [name, String(value)]),
        ),
      },
      initial: { ...initialOf(fields, form), ...(options.initial ?? {}) },
      ...(options.silent ? { silent: true } : {}),
    }
  }
  // Without the page's script a form still posts itself; the request id keeps a double click one write.
  const hiddenInputs = (spec: FormSpec) => (
    <HiddenFields fields={{ ...spec.hidden, requestId: `${env.requestId}:${spec.key}` }} />
  )

  /** What a form says above its fields after a refusal. */
  const formNotice = (spec: FormSpec, state: WriteState): JSXChild => {
    if (state.status === 'conflict')
      return Notice({
        tone: 'warning',
        announcement: 'assertive',
        title: t('Cần đối chiếu phiên bản mới', 'Review the latest version'),
        message: t(
          'Người khác vừa cập nhật dữ liệu này. Bản nháp của bạn vẫn còn dưới đây; xem lại dữ liệu hiện tại rồi dùng bản nháp trên phiên bản mới.',
          'Someone else just updated this. Your draft is kept below; review the current data, then apply the draft to the latest version.',
        ),
        actions: (
          <AdoptDraft formKey={spec.key}>
            {Button({
              label: t('Đã đối chiếu · dùng phiên bản mới', 'Reviewed · use latest version'),
              type: 'button',
              variant: 'secondary',
            })}
          </AdoptDraft>
        ),
      })
    if (state.status === 'unknown')
      return Notice({
        tone: 'warning',
        announcement: 'assertive',
        title: t('Chưa xác nhận được kết quả', 'The result is not confirmed'),
        // Sending it again may be refused, which says nothing of the first time.
        message:
          state.message ||
          t(
            'Mất kết nối hoặc máy chủ chưa trả lời. Dữ liệu nhập vẫn giữ; bấm lưu lần nữa để gửi lại đúng yêu cầu này, không tạo trùng.',
            'The connection dropped or the server did not answer. Your input is kept; submit again to resend this same request without a duplicate.',
          ),
      })
    if (state.status === 'invalid' || state.status === 'refused')
      return Notice({
        tone: 'danger',
        announcement: 'assertive',
        title: t('Chưa thể lưu', 'Unable to save'),
        message: state.message || t('Kiểm tra các trường được đánh dấu.', 'Check the highlighted fields.'),
      })
    return null
  }

  /** A command form. Its values, field errors, version and retry belong to its session. */
  const form = (options: FormOptions): JSXChild => {
    const spec = specOf(options)
    const { initial, state } = env.forms.open(spec)
    const columns = options.columns ?? 2
    const grid = (fields: (FieldSpec | null)[]) =>
      FormGrid({
        columns: columns === 1 ? 2 : columns,
        items: present(fields).map((one) =>
          Field({
            ...started(one, initial),
            ...(columns === 1 ? { span: 'full' as const } : {}),
            id: one.id ?? `${spec.formId}-${one.name}`,
            error: state.errors[one.name] ?? null,
          }),
        ),
      })
    const sections = options.sections
      ? Stack({
          divided: true,
          items: options.sections.map((section) =>
            Section({
              id: `${spec.formId}-section-${section.id}`,
              title: section.title,
              description: section.description,
              body: grid(section.fields),
            }),
          ),
        })
      : null
    return (
      <CommandPostForm id={spec.formId} formKey={spec.key} action={adminSalesRoutes.command} novalidate>
        {hiddenInputs(spec)}
        {Stack({
          items: present<JSXChild>([
            // Its place stays when it is empty, so the fields under it keep their controls and the focus.
            <>{formNotice(spec, state)}</>,
            sections,
            options.fields?.length ? grid(options.fields) : null,
            options.body?.(initial, state.errors),
            options.bare
              ? null
              : FormActions({
                  actions: present<JSXChild>([
                    Button({ label: options.label, type: 'submit', variant: options.variant ?? 'primary' }),
                    options.cancelHref
                      ? LinkButton({
                          label: t('Huỷ', 'Cancel'),
                          href: options.cancelHref,
                          variant: 'tertiary',
                        })
                      : null,
                  ]),
                }),
          ]),
        })}
      </CommandPostForm>
    )
  }

  // One-click commands post a hidden form drawn beside the page, so their button can sit anywhere.
  const oneClick = new Map<string, JSXChild>()
  const formFor = (command: CommandForm, row: Row | null, about = '', hidden: FormOptions['hidden'] = {}) => {
    const spec = specOf({ form: command, row, about, hidden, silent: true })
    if (!oneClick.has(spec.formId)) {
      env.forms.open(spec)
      oneClick.set(
        spec.formId,
        <CommandPostForm id={spec.formId} formKey={spec.key} action={adminSalesRoutes.command} hidden>
          {hiddenInputs(spec)}
        </CommandPostForm>,
      )
    }
    return spec.formId
  }
  const action = (
    command: CommandForm,
    label: string,
    row: Row | null,
    about = '',
    hidden: FormOptions['hidden'] = {},
    variant: 'primary' | 'secondary' | 'tertiary' = 'secondary',
  ) => Button({ label, type: 'submit', form: formFor(command, row, about, hidden), variant, size: 'compact' })
  const actionForms = () => [...oneClick.values()]

  const tableLabels = {
    selectAll: t('Chọn tất cả', 'Select all'),
    selectRow: t('Chọn dòng', 'Select row'),
    sortedAscending: t('Tăng dần', 'Ascending'),
    sortedDescending: t('Giảm dần', 'Descending'),
    previousPage: t('Trang trước', 'Previous page'),
    nextPage: t('Trang sau', 'Next page'),
    loading: t('Đang tải', 'Loading'),
    loadError: t('Chưa tải được', 'Unable to load'),
    retry: t('Thử lại', 'Retry'),
    empty: t('Chưa có dữ liệu', 'Nothing here yet'),
    emptyHint: t('Các mục sẽ xuất hiện khi có dữ liệu.', 'Items appear here once there is data.'),
  }
  type TableProps<T> = Omit<Parameters<typeof FaifoTable<T>>[0], 'id' | 'labels' | 'caption'> & {
    title?: string
    description?: string
    actions?: JSXChild
    label?: string
    emptyTitle?: string
    emptyMessage?: string
    emptyActions?: JSXChild
  }
  /** A reading table; a titled one is a Surface whose rows run edge to edge. */
  const table = <T extends { id: string }>({
    title,
    description,
    actions,
    label,
    emptyTitle,
    emptyMessage,
    emptyActions,
    ...rest
  }: TableProps<T>): JSXChild => {
    const content = rest.rows.length
      ? FaifoTable<T>({
          responsive: 'stack',
          ...rest,
          id: (row: T) => row.id,
          caption: null,
          labels: { ...tableLabels, region: label ?? title ?? '' },
        } as Parameters<typeof FaifoTable<T>>[0])
      : EmptyState({
          title: emptyTitle ?? tableLabels.empty,
          message: emptyMessage ?? tableLabels.emptyHint,
          actions: emptyActions,
        })
    return title
      ? Surface({
          title,
          description,
          actions,
          padding: rest.rows.length ? 'none' : 'default',
          body: content,
        })
      : content
  }

  /** What the last command did, or why a one-click command was refused, at the top of the page. */
  const notices = (): JSXChild => {
    const shown: JSXChild[] = []
    const { notice, failure } = env
    if (failure)
      shown.push(
        Notice({
          tone: failure === 'offline' ? 'warning' : 'danger',
          announcement: 'assertive',
          title:
            failure === 'offline'
              ? t('Mất kết nối', 'You are offline')
              : t('Chưa tải được dữ liệu CRM', 'Unable to load CRM data'),
          message: t(
            'Trang đang hiện dữ liệu đọc lần trước. Trang tự tải lại khi có mạng.',
            'The page shows what it read before. It reloads once you are back online.',
          ),
          actions: Button({
            id: 'crm-sales-retry',
            label: t('Thử lại', 'Retry'),
            type: 'button',
            variant: 'secondary',
          }),
        }),
      )
    if (notice) {
      const skipped = notice.bulk?.some((row) => row.state === 'skipped')
      shown.push(
        Notice({
          tone: skipped ? 'warning' : 'positive',
          announcement: 'polite',
          title: skipped
            ? t('Đã xử lý · có hồ sơ bị bỏ qua', 'Processed · some records were skipped')
            : t('Đã lưu', 'Saved'),
          message: notice.message || t('Thay đổi đã được ghi.', 'The change was recorded.'),
        }),
      )
    }
    const refusal = env.refusal ?? env.forms.refusal()
    if (refusal)
      shown.push(
        Notice({
          tone: refusal.status === 'invalid' || refusal.status === 'refused' ? 'danger' : 'warning',
          announcement: 'assertive',
          title:
            refusal.status === 'conflict'
              ? t('Hồ sơ vừa được người khác cập nhật', 'The record was just updated by someone else')
              : refusal.status === 'unknown'
                ? t('Chưa xác nhận được kết quả', 'The result is not confirmed')
                : t('Chưa thực hiện được thao tác', 'The action was not completed'),
          message:
            refusal.status === 'unknown'
              ? t(
                  'Mất kết nối hoặc máy chủ chưa trả lời. Kiểm tra dữ liệu rồi thử lại.',
                  'The connection dropped or the server did not answer. Check the data, then try again.',
                )
              : refusal.status === 'refused'
                ? refusal.message
                : `${refusal.message} ${t('Chưa có thay đổi nào được ghi.', 'Nothing was changed.')}`.trim(),
        }),
      )
    // One place that is always there: the page below it is not drawn anew when a notice comes or goes.
    return <>{shown.length ? Stack({ items: shown }) : null}</>
  }

  return {
    model,
    env,
    lang,
    fmt,
    words,
    t,
    query,
    screen,
    href,
    here,
    same,
    person,
    owner,
    teamName,
    stageName,
    badge,
    quoteBadge,
    flags,
    muted,
    lines,
    amount,
    phoneLink,
    recordHref,
    group,
    back,
    returnHref,
    field,
    choose,
    check,
    form,
    formFor,
    action,
    actionForms,
    specOf,
    tableLabels,
    table,
    notices,
    present,
  }
}
export type Kit = ReturnType<typeof createKit>
