import type { JSXChild, TemplateResult } from '@faifoapp/ketjs-view'
import { Button, Field, Icon, IconButton, LinkButton, type IconSource } from 'faifo-design'
import { iconChevronRight, iconImage, iconX } from 'faifo-design/icons'
import { RecordCloseTrigger } from './client/record-form.tsx'
import { RECORD_COMMAND_FIELD } from './client/record-runtime.tsx'

// Payment & refund dialog markup, owned by the kit (`ui/client/payment-dialogs.css`).
// Screen modules pass data and translated strings; raw HTML elements live here so modules
// compose semantic components without writing markup directly.

export type PaymentSummaryFact = readonly [label: string, value: string]

export type PaymentQuickChip = {
  label: string
  value: string
  pressed?: boolean
}

export type PaymentMethodTile = {
  id: string
  label: string
  icon: IconSource
  checked: boolean
  disabled?: boolean
  unconfiguredLabel?: string
}

export type PaymentSourceItem = {
  id: string
  methodLabel: string
  meta?: string
  amountLabel: string
  checked: boolean
  available: string
  method: string
}

export const PaymentDialogForm = (props: {
  id: string
  kind: string
  dialog: 'collect' | 'refund'
  command: string
  hidden?: Readonly<Record<string, string>>
  dataset?: Readonly<Record<string, string>>
  children: JSXChild
}): TemplateResult => (
  <form
    id={props.id}
    data-ui="record-form"
    data-record-kind={props.kind}
    data-sale-pay-dialog={props.dialog}
    method="post"
    action=""
    novalidate
    {...Object.fromEntries(Object.entries(props.dataset ?? {}).map(([k, v]) => [`data-${k}`, v]))}
    class="sale-pay-form fd-record-form"
  >
    <input type="hidden" name={RECORD_COMMAND_FIELD} value={props.command} autocomplete="off" />
    {Object.entries(props.hidden ?? {}).map(([name, value]) => (
      <input type="hidden" name={name} value={value} autocomplete="off" />
    ))}
    {props.children}
  </form>
)

export const PaymentAmountSection = (props: {
  inputId: string
  name: string
  label: string
  value: string
  suffix: string
  summaries: readonly PaymentSummaryFact[]
  error?: string | null
  errorId: string
  errorKey: string
  afterText?: string
  afterId: string
  afterFull?: boolean
  chips?: readonly PaymentQuickChip[]
  chipsLabel?: string
  disabled?: boolean
}): TemplateResult => (
  <section class="sale-pay-amount">
    <dl class="sale-pay-sums">
      {props.summaries.map(([term, val]) => (
        <div class="sale-pay-sum-item">
          <dt>{term}</dt>
          <dd>{val}</dd>
        </div>
      ))}
    </dl>
    <label for={props.inputId}>{props.label}</label>
    <div class="sale-pay-money">
      <input
        id={props.inputId}
        name={props.name}
        value={props.value}
        inputmode="decimal"
        autocomplete="off"
        disabled={props.disabled === true}
        aria-invalid={props.error ? 'true' : 'false'}
        aria-describedby={`${props.afterId} ${props.errorId}`}
        data-sale-pay-amount=""
        data-sale-pay-live=""
      />
      <span class="sale-pay-money-suffix" aria-hidden="true">
        {props.suffix}
      </span>
    </div>
    <p
      class="sale-pay-error"
      id={props.errorId}
      data-sale-pay-error={props.errorKey}
      role="alert"
      hidden={!props.error}
    >
      {props.error ?? ''}
    </p>
    <p
      class="sale-pay-after"
      id={props.afterId}
      aria-live="polite"
      data-full={props.afterFull ? 'true' : null}
      hidden={!props.afterText}
    >
      {props.afterText ?? ''}
    </p>
    {props.chips?.length ? (
      <div class="sale-pay-chips" role="group" aria-label={props.chipsLabel}>
        {props.chips.map((chip) => (
          <button
            type="button"
            class="sale-pay-chip"
            data-sale-pay-set-amount={chip.value}
            aria-pressed={chip.pressed ? 'true' : 'false'}
            disabled={props.disabled === true}
          >
            {chip.label}
          </button>
        ))}
      </div>
    ) : null}
  </section>
)

export const PaymentMethodTiles = (props: {
  legend: string
  name: string
  tiles: readonly PaymentMethodTile[]
  columns?: 3 | 4
  hiddenTiles?: boolean
  hint?: string
  switchLabel?: string
  /** Where to go, or whom to ask, when a tile is locked because it is not set up. */
  setup?: { text: string; link?: { href: string; label: string } } | null
  error?: string | null
  errorId: string
  disabled?: boolean
}): TemplateResult => (
  <fieldset class="sale-pay-fieldset">
    <legend>{props.legend}</legend>
    {!props.hiddenTiles ? (
      <div class={props.columns === 3 ? 'sale-pay-tiles sale-pay-tiles--three' : 'sale-pay-tiles'}>
        {props.tiles.map((tile) => (
          <label class="sale-pay-tile" data-off={tile.unconfiguredLabel ? 'true' : null}>
            <input
              type="radio"
              name={props.name}
              value={tile.id}
              checked={tile.checked}
              disabled={props.disabled === true || tile.disabled === true}
              autocomplete="off"
            />
            <Icon icon={tile.icon} size="small" />
            <span>
              {tile.label}
              {tile.unconfiguredLabel ? (
                <small class="sale-pay-tile-sub">{tile.unconfiguredLabel}</small>
              ) : null}
            </span>
          </label>
        ))}
      </div>
    ) : null}
    {!props.hiddenTiles && props.setup ? (
      <p class="sale-pay-after">
        {props.setup.text}{' '}
        {props.setup.link ? (
          <LinkButton href={props.setup.link.href} label={props.setup.link.label} variant="secondary" />
        ) : null}
      </p>
    ) : null}
    {props.hint ? <p class="sale-pay-after">{props.hint}</p> : null}
    {props.switchLabel ? (
      <button
        type="button"
        class="sale-pay-link-btn"
        data-sale-pay-toggle-mode=""
        disabled={props.disabled === true}
      >
        {props.switchLabel}
      </button>
    ) : null}
    <p
      class="sale-pay-error"
      id={props.errorId}
      data-sale-pay-error="method"
      role="alert"
      hidden={!props.error}
    >
      {props.error ?? ''}
    </p>
  </fieldset>
)

export const PaymentProofSection = (props: {
  groupLabel: string
  photoLabel: string
  pickLabel: string
  orLabel: string
  referenceLabel: string
  referencePlaceholder: string
  referenceValue: string
  helpText: string
  error?: string | null
  uploading?: boolean
  disabled?: boolean
  uploaded?: {
    name: string
    previewUrl: string | null
    isImage: boolean
    viewLabel: string
    removeLabel: string
    closeLabel: string
  } | null
}): TemplateResult => (
  <div
    class="sale-pay-proof"
    role="group"
    aria-label={props.groupLabel}
    aria-describedby="sale-pay-proof-help"
  >
    <div class="sale-pay-proof-row">
      <div class="sale-pay-proof-photo">
        <span class="sale-pay-label" id="sale-pay-shot-label">
          {props.photoLabel}
        </span>
        {props.uploaded ? (
          <div class="sale-pay-shot">
            <button
              type="button"
              class="sale-pay-shot-view"
              data-sale-pay-proof-view=""
              data-proof-src={props.uploaded.previewUrl ?? ''}
              data-proof-alt={props.uploaded.name}
              data-close-label={props.uploaded.closeLabel}
              disabled={!props.uploaded.isImage}
              aria-label={props.uploaded.viewLabel}
            >
              {props.uploaded.isImage && props.uploaded.previewUrl ? (
                <img class="sale-pay-shot-thumb" src={props.uploaded.previewUrl} alt="" />
              ) : (
                <Icon icon={iconImage} size="small" />
              )}
              <span class="sale-pay-shot-name">{props.uploaded.name}</span>
            </button>
            <span data-sale-pay-proof-remove="">
              <IconButton
                icon={<Icon icon={iconX} size="small" />}
                label={props.uploaded.removeLabel}
                variant="tertiary"
                size="compact"
                disabled={props.disabled === true}
              />
            </span>
          </div>
        ) : (
          <button
            type="button"
            class="sale-pay-pick"
            data-sale-pay-proof-pick=""
            aria-describedby="sale-pay-proof-help"
            disabled={props.disabled === true || props.uploading === true}
          >
            <Icon icon={iconImage} size="small" />
            <span>{props.pickLabel}</span>
          </button>
        )}
        <input
          type="file"
          autocomplete="off"
          data-sale-pay-proof-file=""
          accept="image/png,image/jpeg,image/webp,application/pdf"
          hidden
          tabindex="-1"
          aria-label={props.photoLabel}
        />
      </div>
      <span class="sale-pay-or">{props.orLabel}</span>
      <Field
        id="sale-pay-reference"
        name="reference"
        label={props.referenceLabel}
        value={props.referenceValue}
        placeholder={props.referencePlaceholder}
        disabled={props.disabled === true}
        control={
          <input
            data-ui="field-control"
            class="fd-field-control"
            id="sale-pay-reference"
            name="reference"
            type="text"
            value={props.referenceValue}
            placeholder={props.referencePlaceholder}
            disabled={props.disabled === true}
            autocomplete="off"
            data-sale-pay-live=""
          />
        }
      />
    </div>
    <p class="sale-pay-after" id="sale-pay-proof-help" hidden={!props.helpText}>
      {props.helpText}
    </p>
    <p
      class="sale-pay-error"
      id="sale-pay-proof-error"
      data-sale-pay-error="proof"
      role="alert"
      hidden={!props.error}
    >
      {props.error ?? ''}
    </p>
  </div>
)

export const PaymentCollapsibleSection = (props: {
  summaryLabel: string
  summaryMeta: string
  open?: boolean
  children: JSXChild
}): TemplateResult => (
  <details class="sale-pay-more" open={props.open ? true : null}>
    <summary>
      <span class="sale-pay-more-chevron">
        <Icon icon={iconChevronRight} size="small" />
      </span>
      <span>{props.summaryLabel}</span>
      <span class="sale-pay-when">{props.summaryMeta}</span>
    </summary>
    <div class="sale-pay-more-body">{props.children}</div>
  </details>
)

export const PaymentSourceList = (props: {
  legend: string
  sources: readonly PaymentSourceItem[]
  disabled?: boolean
}): TemplateResult => (
  <fieldset class="sale-pay-fieldset">
    <legend>{props.legend}</legend>
    <div class="sale-pay-sources">
      {props.sources.map((src) => (
        <label class="sale-pay-source">
          <input
            type="checkbox"
            autocomplete="off"
            value={src.id}
            checked={src.checked}
            disabled={props.disabled === true}
            data-sale-pay-source=""
            data-available={src.available}
            data-method={src.method}
          />
          <span class="sale-pay-source-info">
            <span>{src.methodLabel}</span>
            {src.meta ? <small class="sale-pay-source-meta">{src.meta}</small> : null}
          </span>
          <span class="sale-pay-source-amount">{src.amountLabel}</span>
        </label>
      ))}
    </div>
  </fieldset>
)

export const PaymentReasonSection = (props: {
  label: string
  otherLabel: string
  placeholder: string
  value: string
  chips: readonly string[]
  error?: string | null
  disabled?: boolean
}): TemplateResult => (
  <section class="sale-pay-reason">
    <span class="sale-pay-label" id="sale-refund-reason-label">
      {props.label}
    </span>
    <div class="sale-pay-chips" role="group" aria-labelledby="sale-refund-reason-label">
      {props.chips.map((reasonText) => (
        <button
          type="button"
          class="sale-pay-chip"
          data-sale-pay-reason={reasonText}
          aria-pressed={props.value.trim() === reasonText ? 'true' : 'false'}
          disabled={props.disabled === true}
        >
          {reasonText}
        </button>
      ))}
    </div>
    <Field
      id="sale-refund-reason"
      name="reason"
      label={props.otherLabel}
      labelHidden
      value={props.value}
      placeholder={props.placeholder}
      disabled={props.disabled === true}
      control={
        <input
          data-ui="field-control"
          class="fd-field-control"
          id="sale-refund-reason"
          name="reason"
          type="text"
          value={props.value}
          placeholder={props.placeholder}
          disabled={props.disabled === true}
          autocomplete="off"
          aria-invalid={props.error ? 'true' : 'false'}
          data-sale-pay-live=""
        />
      }
    />
    <p
      class="sale-pay-error"
      id="sale-refund-reason-error"
      data-sale-pay-error="reason"
      role="alert"
      hidden={!props.error}
    >
      {props.error ?? ''}
    </p>
  </section>
)

export const PaymentDialogFooter = (props: {
  hint: string
  closeLabel: string
  submitLabel: string
  formId: string
  loading?: boolean
  disabled?: boolean
}): TemplateResult => (
  <div class="sale-pay-foot">
    <p class="sale-pay-foot-hint">{props.hint}</p>
    <div class="sale-pay-foot-actions">
      <RecordCloseTrigger>
        <Button variant="secondary" label={props.closeLabel} />
      </RecordCloseTrigger>
      <Button
        type="submit"
        form={props.formId}
        variant="primary"
        label={props.submitLabel}
        loading={props.loading === true}
        disabled={props.disabled === true}
      />
    </div>
  </div>
)

export const PaymentReferenceCell = (props: {
  reference?: string
  proof?: {
    href: string
    label: string
    alt: string
    isImage: boolean
    lightbox?: boolean
    closeLabel?: string
  } | null
}): TemplateResult => {
  const ref = props.reference?.trim() ?? ''
  const proof = props.proof
  if (!ref && !proof) return <>{'—'}</>
  if (!proof) return <>{ref}</>
  const proofControl =
    proof.isImage && proof.lightbox ? (
      <button
        type="button"
        class="sale-pay-link-btn"
        data-sale-pay-proof-view=""
        data-proof-src={proof.href}
        data-proof-alt={proof.alt}
        data-close-label={proof.closeLabel ?? ''}
      >
        {proof.label}
      </button>
    ) : (
      <a class="sale-pay-link-btn" href={proof.href} target="_blank" rel="noopener noreferrer">
        {proof.label}
      </a>
    )
  if (!ref) return proofControl
  return (
    <span class="sale-pay-ref-cell">
      <span>{ref}</span>
      <span aria-hidden="true">·</span>
      {proofControl}
    </span>
  )
}
