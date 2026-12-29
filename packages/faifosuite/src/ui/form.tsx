import { Disclosure, formatLocaleNumber } from 'faifo-design'
import { each } from '@faifoapp/ketjs-view'
import type { JSXChild, TemplateResult } from '@faifoapp/ketjs-view'
import { actionGroup, button, linkButton } from './actions.tsx'
import { threeAcross } from './field-columns.ts'
import { section, stack } from './surfaces.tsx'
import type { ActionSize, ActionVariant } from './actions.tsx'

export const HOOKS = [
  'record-form',
  'form-grid',
  'form-field',
  'form-label',
  'form-control',
  'form-options',
  'form-option',
  'form-option-input',
  'form-help',
  'form-required',
  'form-error',
  'form-errors',
  'form-actions',
  'form-cluster',
] as const

export type FormOption = {
  value: string
  label: string
  /** Checkbox groups may submit independent boolean fields from one visual control. */
  name?: string
  checked?: boolean
}
export type FormField = {
  /** Declarative public RecordForm behavior; the server still validates submitted values. */
  readOnlyWhen?: string
  hiddenWhen?: string
  /** Secondary fields inside the same form; no nested form or separate save. */
  fields?: readonly FormField[]
  open?: boolean

  readOnly?: boolean
  name: string
  label: string
  /** A trusted control such as a progressively enhanced relational selector. */
  control?: JSXChild
  /** A public field component already owns its label, help, errors and grid span. */
  standaloneControl?: boolean
  type?:
    | 'text'
    | 'email'
    | 'tel'
    | 'password'
    | 'number'
    | 'decimal'
    | 'time'
    | 'color'
    | 'date'
    | 'datetime-local'
    | 'month'
    | 'week'
    | 'select'
    | 'radio'
    | 'checkbox'
    | 'checkbox-group'
    | 'textarea'
  value?: string | number | boolean | null
  inputMode?: 'decimal'
  /** A decimal typed and shown in this language's own marks; the form submits the plain number. */
  numberLocale?: string
  placeholder?: string | null
  required?: boolean
  disabled?: boolean
  help?: string | null
  error?: string | null
  options?: readonly FormOption[]
  span?: 'full' | 'half'
  step?: string | null
}

const control = (field: FormField, id: string, describedBy: string | null): TemplateResult => {
  if (field.control !== undefined) return <>{field.control}</>
  if (field.type === 'textarea')
    return (
      <textarea
        data-ui="form-control"
        class="ks-form-control"
        id={id}
        name={field.name}
        placeholder={field.placeholder ?? null}
        required={field.required === true}
        disabled={field.disabled === true}
        aria-invalid={field.error ? 'true' : null}
        aria-describedby={describedBy}
      >
        {String(field.value ?? '')}
      </textarea>
    )
  if (field.type === 'select')
    return (
      <select
        data-ui="form-control"
        class="ks-form-control"
        id={id}
        name={field.name}
        required={field.required === true}
        disabled={field.disabled === true}
        aria-invalid={field.error ? 'true' : null}
        aria-describedby={describedBy}
      >
        {each(
          field.options ?? [],
          (option) => option.value,
          (option) => (
            <option value={option.value} selected={String(field.value ?? '') === option.value}>
              {option.label}
            </option>
          ),
        )}
      </select>
    )
  if (field.type === 'checkbox')
    return (
      <input
        data-ui="form-control"
        class="ks-form-control"
        id={id}
        type="checkbox"
        name={field.name}
        autocomplete="off"
        value="1"
        checked={field.value === true || field.value === '1'}
        disabled={field.disabled === true}
        aria-invalid={field.error ? 'true' : null}
        aria-describedby={describedBy}
      />
    )
  const localized = field.type === 'decimal' ? field.numberLocale : undefined
  return (
    <input
      data-ui="form-control"
      class="ks-form-control"
      id={id}
      type={localized ? 'text' : field.type === 'decimal' ? 'number' : (field.type ?? 'text')}
      name={field.name}
      autocomplete="off"
      inputmode={localized ? 'decimal' : (field.inputMode ?? null)}
      data-number-locale={localized ?? null}
      value={
        localized && localized !== 'inherit'
          ? formatLocaleNumber(String(field.value ?? ''), localized)
          : String(field.value ?? '')
      }
      placeholder={field.placeholder ?? null}
      required={field.required === true}
      disabled={field.disabled === true}
      readOnly={field.readOnly === true}
      aria-invalid={field.error ? 'true' : null}
      aria-describedby={describedBy}
      step={localized ? null : field.type === 'decimal' ? (field.step ?? 'any') : (field.step ?? null)}
    />
  )
}

/** A standalone design-system field for workflows that own their surrounding form. */
export const formField = (field: FormField, scope = 'workflow'): TemplateResult => {
  const id = `field-${scope}-${field.name}`.replace(/[^a-zA-Z0-9_-]/g, '-')
  const helpId = field.help ? `${id}-help` : null
  const errorId = field.error ? `${id}-error` : null
  const describedBy = [helpId, errorId].filter(Boolean).join(' ') || null
  return (
    <label
      data-ui="form-field"
      class="ks-form-field"
      data-span={field.span ?? 'half'}
      data-kind={field.type ?? (field.control === undefined ? 'text' : 'relation')}
      data-invalid={String(!!field.error)}
      for={id}
    >
      <span data-ui="form-label" class="ks-form-label">
        {field.label}
        {field.required && (
          <span data-ui="form-required" class="ks-form-required" aria-hidden="true">
            {' *'}
          </span>
        )}
      </span>
      {control(field, id, describedBy)}
      {!!field.help && (
        <small data-ui="form-help" class="ks-form-help" id={helpId ?? undefined}>
          {field.help}
        </small>
      )}
      {!!field.error && (
        <small data-ui="form-error" class="ks-form-error" id={errorId ?? undefined}>
          {field.error}
        </small>
      )}
    </label>
  )
}

export const formFields = (
  fields: readonly FormField[],
  scope = 'workflow',
  layout: 'grid' | 'record' = 'grid',
): TemplateResult => (
  <div data-ui="form-grid" class="fd-form-grid" data-layout={layout}>
    {each(
      fields,
      (field) => field.name,
      (field) => formField(field, scope),
    )}
  </div>
)

/** Hidden inputs, one for each value of a repeated name. */
export const hiddenInputs = (
  fields: Readonly<Record<string, string | readonly string[]>> = {},
): TemplateResult[] =>
  Object.entries(fields).flatMap(([name, value]) =>
    (typeof value === 'string' ? [value] : value).map((item) => (
      <input type="hidden" name={name} value={item} autocomplete="off" />
    )),
  )

/** A native, server-rendered form. Domain modules provide data, never markup. */
export type RecordFormOptions = {
  /** Optional DOM id lets controls in a dense record header belong to this form. */
  id?: string | null
  action: string
  fields: readonly FormField[]
  submit: string
  /** Every submit declares its business hierarchy; there is no accidental primary. */
  submitVariant: ActionVariant
  submitSize?: ActionSize
  /** Nothing may be sent for now, such as while the choices offered answer an earlier query. */
  submitDisabled?: boolean
  /** Keep the form submit in a record-level action bar instead of duplicating it here. */
  submitPlacement?: 'inside' | 'external'
  layout?: 'default' | 'inline'
  /** Groups a long form's fields under titles, by field name; a field in no group comes first. */
  sections?: ReadonlyArray<{ title: string; fields: readonly string[] }>
  /**
   * Fields per row once the form is wide enough, as `RecordFieldForm` lays them out. Left out, a
   * group of three goes across and any other keeps two; an inline form keeps two.
   */
  columns?: 2 | 3
  /**
   * `false` for a confirmation that asks nothing: with no field to set the button apart from, it is
   * drawn without the empty grid and the divided action bar. A form with fields keeps both.
   */
  actionBar?: false
  method?: 'get' | 'post'
  enctype?: 'application/x-www-form-urlencoded' | 'multipart/form-data'
  /** Optional behavior scope for a progressively enhanced form. */
  scope?: string | null
  saveBeforeNavigation?: string
  /** Opt into the shared native-form guard; modal layers keep their own guard. */
  unsavedPrompt?: string
  initialDraft?: boolean
  errors?: readonly string[]
  /** Headline above the errors of a refused submit, e.g. "Chưa lưu được". */
  errorTitle?: string
  /**
   * Send the POST by `fetch` and swap the answer in (see `ui/client/form-in-place.ts`): a redirect
   * moves softly and a refusal redraws the form with what was typed. Supply a message for a
   * failure where the runtime cannot confirm the result. Forms still post natively without script.
   */
  inPlace?: { unknownResult: string }
  hidden?: Record<string, string | string[]>
} & (
  | { cancelHref: string; cancelLabel: string }
  | { cancelHref?: null | undefined; cancelLabel?: null | undefined }
)

/** A notice for an unconfirmed POST result. A screen can opt in its native forms through the content slot. */
export const inPlaceFormNotice = (message: string, scope?: 'screen'): TemplateResult => (
  <div
    data-ui="form-errors-group"
    data-in-place-error
    data-in-place-scope={scope}
    role="alert"
    tabindex="-1"
    hidden
  >
    <p data-ui="form-errors-title">{message}</p>
  </div>
)

const sectionedFields = (
  fields: readonly FormField[],
  sections: RecordFormOptions['sections'],
  scopeKey: string,
  columns: RecordFormOptions['columns'],
): TemplateResult => {
  if (!sections?.length) return recordFormFields(fields, scopeKey, columns)
  const grouped = new Set(sections.flatMap((group) => group.fields))
  const loose = fields.filter((field) => !grouped.has(field.name))
  return stack([
    ...(loose.length ? [recordFormFields(loose, scopeKey, columns)] : []),
    ...sections.map((group) =>
      section({
        title: group.title,
        body: recordFormFields(
          fields.filter((field) => group.fields.includes(field.name)),
          scopeKey,
          columns,
        ),
      }),
    ),
  ])
}

/** The submit of a record form, with its way out when it has one. */
const submitRow = (o: RecordFormOptions): TemplateResult =>
  actionGroup({
    actions: [
      button({
        label: o.submit,
        type: 'submit',
        variant: o.submitVariant,
        size: o.submitSize,
        disabled: o.submitDisabled,
      }),
      ...(o.cancelHref
        ? [linkButton({ label: o.cancelLabel, href: o.cancelHref, variant: 'tertiary' })]
        : []),
    ],
  })

const barless = (o: RecordFormOptions): boolean => o.actionBar === false && o.fields.length === 0

export const recordForm = (o: RecordFormOptions): TemplateResult => (
  <form
    id={o.id ?? undefined}
    data-ui="record-form"
    class="fd-record-form"
    data-field-dependencies={
      o.fields.some((field) => field.readOnlyWhen || field.hiddenWhen)
        ? JSON.stringify(
            o.fields
              .filter((field) => field.readOnlyWhen || field.hiddenWhen)
              .map(({ name, readOnlyWhen, hiddenWhen }) => ({ name, readOnlyWhen, hiddenWhen })),
          )
        : undefined
    }
    data-layout={o.layout ?? 'default'}
    data-has-fields={String(o.fields.length > 0)}
    data-submit-variant={o.submitVariant}
    data-scope={o.scope ?? null}
    data-save-before-navigation={o.saveBeforeNavigation ?? null}
    data-unsaved-prompt={o.unsavedPrompt ?? null}
    data-initial-draft={o.initialDraft ? 'true' : undefined}
    data-in-place={o.inPlace ? 'true' : undefined}
    method={o.method ?? 'post'}
    enctype={o.enctype}
    action={o.action}
  >
    {hiddenInputs(o.hidden)}
    {o.inPlace && inPlaceFormNotice(o.inPlace.unknownResult)}
    {!!o.errors?.length &&
      (o.errorTitle ? (
        <div data-ui="form-errors-group" role="alert">
          <p data-ui="form-errors-title">
            <strong>{o.errorTitle}</strong>
          </p>
          <ul data-ui="form-errors" class="fd-form-errors">
            {each(
              o.errors,
              (error, index) => `${index}:${error}`,
              (error) => (
                <li>{error}</li>
              ),
            )}
          </ul>
        </div>
      ) : (
        <ul data-ui="form-errors" class="fd-form-errors" role="alert">
          {each(
            o.errors,
            (error, index) => `${index}:${error}`,
            (error) => (
              <li>{error}</li>
            ),
          )}
        </ul>
      ))}
    {!barless(o) &&
      sectionedFields(
        o.fields,
        o.sections,
        [o.action, o.hidden?.id, o.hidden?.action].filter(Boolean).join('-'),
        o.columns ?? (o.layout === 'inline' ? 2 : undefined),
      )}
    {o.submitPlacement !== 'external' &&
      (barless(o) ? (
        submitRow(o)
      ) : (
        <div data-ui="form-actions" class="fd-form-actions">
          {submitRow(o)}
        </div>
      ))}
  </form>
)

/** Valid block-level grouping for related forms and their external controls. */
export const formCluster = (o: { forms: readonly JSXChild[]; label?: string | null }): TemplateResult => (
  <div data-ui="form-cluster" class="fd-form-cluster" role="group" aria-label={o.label ?? null}>
    {each(
      o.forms,
      (_, index) => index,
      (form) => (
        <>{form}</>
      ),
    )}
  </div>
)

/** Several POST actions for one record, kept in one compact native form. */
export const recordActions = (o: {
  action: string
  label?: string | null
  hidden?: Record<string, string>
  /** Weight of every control in the group; `compact` for a control in a table cell. */
  size?: ActionSize
  actions: ReadonlyArray<{
    value: string
    label: string
    variant?: 'primary' | 'secondary' | 'tertiary' | 'destructive'
    disabled?: boolean
  }>
}): TemplateResult => {
  const primaryCount = o.actions.filter((action) => action.variant === 'primary').length
  if (primaryCount > 1)
    throw new Error(
      `recordActions(${o.action}) declares ${primaryCount} primary actions; keep one decision per group`,
    )

  return (
    <form data-ui="record-form" class="fd-record-form" data-layout="actions" method="post" action={o.action}>
      {Object.entries(o.hidden ?? {}).map(([name, value]) => (
        <input type="hidden" name={name} value={value} autocomplete="off" />
      ))}
      {actionGroup({
        label: o.label,
        actions: o.actions.map((action) =>
          button({
            label: action.label,
            type: 'submit',
            name: 'action',
            value: action.value,
            variant: action.variant,
            size: o.size,
            disabled: action.disabled,
          }),
        ),
      })}
    </form>
  )
}

const recordFormFields = (
  fields: readonly FormField[],
  scopeKey: string,
  columns?: RecordFormOptions['columns'],
): TemplateResult => (
  <div
    data-ui="form-grid"
    class="fd-form-grid"
    data-columns={(columns ?? (threeAcross(fields) ? 3 : 2)) === 3 ? 3 : null}
  >
    {each(
      fields,
      (field) => field.name,
      (field) => {
        const scope = [scopeKey, field.name].filter(Boolean).join('-')
        const id = `field-${scope}`.replace(/[^a-zA-Z0-9_-]/g, '-')
        const helpId = field.help ? `${id}-help` : null
        const errorId = field.error ? `${id}-error` : null
        const describedBy = [helpId, errorId].filter(Boolean).join(' ') || null
        const fieldLabel = (
          <span data-ui="form-label" class="ks-form-label">
            {field.label}
            {field.required && (
              <span data-ui="form-required" class="ks-form-required" aria-hidden="true">
                {' *'}
              </span>
            )}
          </span>
        )
        if (field.fields)
          return (
            <div data-ui="form-field" class="ks-form-field" data-kind="group" data-span="full">
              <Disclosure
                summary={field.label}
                open={field.open}
                body={recordFormFields(
                  field.fields.map((child) => ({ ...child, disabled: field.disabled || child.disabled })),
                  scope,
                  columns === 2 ? 2 : undefined,
                )}
              />
            </div>
          )
        if (field.type === 'checkbox-group')
          return (
            <div
              data-ui="form-field"
              class="ks-form-field"
              data-span={field.span ?? 'half'}
              data-kind="checkbox-group"
              data-invalid={String(!!field.error)}
            >
              <span data-ui="form-label" class="ks-form-label" id={`${id}-label`}>
                {field.label}
                {field.required && (
                  <span data-ui="form-required" class="ks-form-required" aria-hidden="true">
                    {' *'}
                  </span>
                )}
              </span>
              <div
                data-ui="form-options"
                class="ks-form-options"
                role="group"
                aria-labelledby={`${id}-label`}
              >
                {each(
                  field.options ?? [],
                  (option) => option.name ?? option.value,
                  (option) => (
                    <label data-ui="form-option" class="ks-form-option">
                      <input
                        data-ui="form-option-input"
                        class="ks-form-option-input"
                        type="checkbox"
                        name={option.name ?? `${field.name}[]`}
                        autocomplete="off"
                        value={option.value}
                        checked={option.checked === true}
                        disabled={field.disabled === true}
                        aria-invalid={field.error ? 'true' : null}
                        aria-describedby={describedBy}
                      />
                      <span>{option.label}</span>
                    </label>
                  ),
                )}
              </div>
              {!!field.help && (
                <small data-ui="form-help" class="ks-form-help" id={helpId ?? undefined}>
                  {field.help}
                </small>
              )}
              {!!field.error && (
                <small data-ui="form-error" class="ks-form-error" id={errorId ?? undefined}>
                  {field.error}
                </small>
              )}
            </div>
          )
        if (field.type === 'radio')
          return (
            <div
              data-ui="form-field"
              class="ks-form-field"
              data-span={field.span ?? 'half'}
              data-kind="radio"
              data-invalid={String(!!field.error)}
            >
              <span data-ui="form-label" class="ks-form-label" id={`${id}-label`}>
                {field.label}
                {field.required && (
                  <span data-ui="form-required" class="ks-form-required" aria-hidden="true">
                    {' *'}
                  </span>
                )}
              </span>
              <div
                data-ui="form-options"
                class="ks-form-options"
                role="radiogroup"
                aria-labelledby={`${id}-label`}
              >
                {each(
                  field.options ?? [],
                  (option) => option.value,
                  (option) => (
                    <label data-ui="form-option" class="ks-form-option">
                      <input
                        data-ui="form-option-input"
                        class="ks-form-option-input"
                        type="radio"
                        name={field.name}
                        autocomplete="off"
                        value={option.value}
                        checked={String(field.value ?? '') === option.value}
                        required={field.required === true}
                        disabled={field.disabled === true}
                        aria-invalid={field.error ? 'true' : null}
                        aria-describedby={describedBy}
                      />
                      <span>{option.label}</span>
                    </label>
                  ),
                )}
              </div>
              {!!field.help && (
                <small data-ui="form-help" class="ks-form-help" id={helpId ?? undefined}>
                  {field.help}
                </small>
              )}
              {!!field.error && (
                <small data-ui="form-error" class="ks-form-error" id={errorId ?? undefined}>
                  {field.error}
                </small>
              )}
            </div>
          )
        if (field.control !== undefined && field.standaloneControl)
          return field.span === 'full' ? (
            <div data-ui="form-field" class="ks-form-field" data-span="full">
              {field.control}
            </div>
          ) : (
            <>{field.control}</>
          )
        if (field.control !== undefined)
          return (
            <div
              data-ui="form-field"
              class="ks-form-field"
              data-span={field.span ?? 'half'}
              data-kind="relation"
              data-invalid={String(!!field.error)}
            >
              {fieldLabel}
              {field.control}
              {!!field.help && (
                <small data-ui="form-help" class="ks-form-help" id={helpId ?? undefined}>
                  {field.help}
                </small>
              )}
              {!!field.error && (
                <small data-ui="form-error" class="ks-form-error" id={errorId ?? undefined}>
                  {field.error}
                </small>
              )}
            </div>
          )
        return (
          <label
            data-ui="form-field"
            class="ks-form-field"
            data-span={field.span ?? 'half'}
            data-kind={field.type ?? 'text'}
            data-invalid={String(!!field.error)}
            for={id}
          >
            {field.type === 'checkbox' && control(field, id, describedBy)}
            {fieldLabel}
            {field.type !== 'checkbox' && control(field, id, describedBy)}
            {!!field.help && (
              <small data-ui="form-help" class="ks-form-help" id={helpId ?? undefined}>
                {field.help}
              </small>
            )}
            {!!field.error && (
              <small data-ui="form-error" class="ks-form-error" id={errorId ?? undefined}>
                {field.error}
              </small>
            )}
          </label>
        )
      },
    )}
  </div>
)
