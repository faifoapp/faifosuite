import { Button, Field, Notice, type FieldProps } from 'faifo-design'
import { iconBuilding2, iconCreditCard, iconPackage, iconWallet } from 'faifo-design/icons'
import { RecordCloseTrigger, RecordFieldForm } from '../../../../../ui/client/record-form.tsx'
import type { RecordDefinition } from '../../../../../ui/client/record-runtime.tsx'
import {
  PaymentAmountSection,
  PaymentCollapsibleSection,
  PaymentDialogFooter,
  PaymentDialogForm,
  PaymentMethodTiles,
  PaymentProofSection,
  PaymentReasonSection,
  PaymentSourceList,
  type PaymentQuickChip,
  type PaymentSummaryFact,
} from '../../../../../ui/payment-dialogs.tsx'
import { minorText, moneyMinor, percentOfMinor, scaleOf } from '../../../../account/money.ts'
import { t, type Context } from '../shared.tsx'
import type { SaleOrderModalData } from '../types.ts'
import {
  formatPaymentInput,
  parsePaymentAmount,
  paymentCurrencySuffix,
  splitRefundNewestFirst,
} from '../../order-payments/amount.ts'
import {
  getStaleRemaining,
  getUploadedProof,
  rememberedPaymentMethod,
} from '../../order-payments/dialog-behavior.ts'
import { PAYMENT_METHOD_PATH } from '../../payment-methods/paths.ts'
import { paymentMoney } from '../../order-payments/display.ts'
import type { OrderPayments, PaymentSource } from '../../order-payments/types.ts'

export const COLLECT_FORM_ID = 'sale-payment-collect-form'
export const REFUND_FORM_ID = 'sale-payment-refund-form'

export const label = (c: Context, key: string, params?: Record<string, unknown>) =>
  c.t(`sale_backend.orderPayments.${key}`, params)
export const methodLabel = (c: Context, method: unknown) =>
  method ? c.t(`sale_backend.paymentMethod.method.${String(method)}`) : '—'

const methodShortLabel = (c: Context, method: string): string => {
  const key =
    method === 'cash'
      ? 'methodShortCash'
      : method === 'transfer'
        ? 'methodShortTransfer'
        : method === 'cod'
          ? 'methodShortCod'
          : method === 'card'
            ? 'methodShortCard'
            : ''
  return key ? label(c, key) : methodLabel(c, method)
}

const COLLECT_METHODS = [
  ['cash', iconWallet],
  ['transfer', iconBuilding2],
  ['cod', iconPackage],
  ['card', iconCreditCard],
] as const

const REFUND_METHODS = [
  ['cash', iconWallet],
  ['transfer', iconBuilding2],
  ['card', iconCreditCard],
] as const

const ALLOWED_REFUND_METHODS = new Set(['cash', 'transfer', 'card'])

const field = (c: Context, name: string, caption: string, props: Partial<FieldProps> = {}): FieldProps => ({
  ...props,
  id: `sale-payment-${c.dialog?.name}-${name}`,
  name,
  label: label(c, caption),
  value: c.draft(name, String(props.value ?? '')),
  error: c.fieldError(name),
  disabled: c.busy,
})

const submit = (c: Context, text: string, disabled = false) => [
  <RecordCloseTrigger>
    <Button variant="secondary" label={label(c, 'close')} />
  </RecordCloseTrigger>,
  <Button
    type="submit"
    variant="primary"
    label={label(c, text)}
    loading={c.busy}
    disabled={c.busy || disabled}
  />,
]

const configuredMethodSet = (c: Context): Set<string> =>
  new Set(
    (c.data.choices.paymentMethods ?? [])
      .filter((row) => row.configured === true)
      .map((row) => String(row.id)),
  )

export const orderRemainingMinor = (payment: OrderPayments | null | undefined): bigint => {
  if (!payment) return 0n
  const scale = scaleOf(payment.currency)
  if (payment.remaining != null) {
    const value = moneyMinor(payment.remaining, scale)
    return value > 0n ? value : 0n
  }
  const value = moneyMinor(payment.total, scale) - moneyMinor(payment.received, scale)
  return value > 0n ? value : 0n
}

export const orderPendingMinor = (payment: OrderPayments | null | undefined): bigint => {
  if (!payment || payment.pending == null) return 0n
  const value = moneyMinor(payment.pending, scaleOf(payment.currency))
  return value > 0n ? value : 0n
}

export const orderRefundableMinor = (payment: OrderPayments | null | undefined): bigint => {
  if (!payment) return 0n
  const scale = scaleOf(payment.currency)
  if (payment.refundable != null) {
    const value = moneyMinor(payment.refundable, scale)
    return value > 0n ? value : 0n
  }
  return payment.sources.reduce((sum, src) => sum + moneyMinor(src.available, scale), 0n)
}

export const canCollectPayment = (c: Context) =>
  Boolean(
    c.data.orderPayments &&
      c.data.permissions.recordOrderPayment &&
      ['sent', 'sale'].includes(String(c.data.record.state)) &&
      orderRemainingMinor(c.data.orderPayments) > 0n,
  )

export const canRequestRefund = (c: Context) =>
  Boolean(
    c.data.orderPayments?.sources.length &&
      orderRefundableMinor(c.data.orderPayments) > 0n &&
      c.data.permissions.requestOrderRefund,
  )

/** The way out of a locked tile: setup for those who may configure it, accounting for the others. */
const methodSetup = (
  c: Context,
  offered: ReadonlyArray<readonly [string, unknown]>,
  configured: Set<string>,
) => {
  if (offered.every(([id]) => configured.has(id))) return null
  if (c.data.permissions.savePaymentMethod !== true) return { text: label(c, 'methodsAskAccounting') }
  return {
    text: label(c, 'methodsUnconfigured'),
    link: { href: PAYMENT_METHOD_PATH, label: t(c, 'deposit.openMethods') },
  }
}

const dialogDescription = (c: Context): string | null => {
  const parts = [
    String(c.data.record.name ?? '').trim(),
    String(c.data.record.partnerName ?? '').trim(),
  ].filter((part) => part && part !== '—')
  return parts.length ? parts.join(' · ') : null
}

const isMacClient = () => typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform)
const isTouchClient = () => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

const formatDateChip = (c: Context, day: string): string => {
  const today = c.data.paymentDate ?? ''
  if (!day || day === today) return label(c, 'today')
  return day.slice(0, 10).split('-').reverse().join('/')
}

// ── Collect Payment state helper (shared by view and fixed footer) ────────────

function collectState(c: Context) {
  const payment = c.data.orderPayments!
  const currency = payment.currency
  const scale = scaleOf(currency)
  const money = (minor: bigint) => paymentMoney(c.data.lang, minorText(minor, scale), currency)

  const totalMinor = moneyMinor(payment.total, scale)
  const receivedMinor = moneyMinor(payment.received, scale)
  const pendingMinor = orderPendingMinor(payment)
  const remainingMinor = orderRemainingMinor(payment)
  const openInvoiceMinor = payment.openInvoiceBalance ? moneyMinor(payment.openInvoiceBalance, scale) : 0n

  const configured = configuredMethodSet(c)
  const savedMethod = rememberedPaymentMethod(c.data.paymentRememberKey)
  const defaultMethod = savedMethod && configured.has(savedMethod) ? savedMethod : ''

  const defaultAmount = remainingMinor > 0n ? formatPaymentInput(remainingMinor, currency, c.data.lang) : '0'
  const rawValue = c.draft('value', defaultAmount)
  const parsed = parsePaymentAmount(rawValue, currency, totalMinor)
  const typedMinor = parsed?.minor ?? 0n
  const isOver = typedMinor > remainingMinor
  const isValidAmount = parsed !== null && typedMinor > 0n && !isOver

  const method = c.draft('method', defaultMethod)
  const reference = c.draft('reference', '')
  const date = c.draft('date', c.data.paymentDate ?? '')
  const note = c.draft('note', '')

  const uploaded = getUploadedProof(c.id)
  // Subscribe both view() and actions() to hidden state updates (upload, stale remaining).
  const proofTick = c.state('proofTick', '0')
  const proofAttachmentId = uploaded ? uploaded.id : c.state('proofAttachmentId', '')
  const proofUploading = Boolean(uploaded?.uploading)
  const hasProof = Boolean(proofAttachmentId)
  const proofError = uploaded?.error || c.fieldError('reference') || c.fieldError('proofAttachmentId')

  const staleDraft = c.state('staleRemaining', '')
  const staleFromBehavior = getStaleRemaining(c.id)
  const staleMinor =
    staleDraft !== '' ? moneyMinor(staleDraft, scale) : staleFromBehavior !== null ? staleFromBehavior : null

  const autoKindHint = (() => {
    if (!isValidAmount) return ''
    const applied = openInvoiceMinor < typedMinor ? openInvoiceMinor : typedMinor
    if (applied <= 0n) return label(c, 'autoKindDeposit')
    if (typedMinor > applied) {
      return label(c, 'autoKindMixed', {
        invoice: money(applied),
        deposit: money(typedMinor - applied),
      })
    }
    return label(c, 'autoKindInvoice')
  })()

  const submitLabel = c.busy
    ? label(c, 'collecting')
    : isValidAmount
      ? method
        ? label(c, 'collectSubmitWithMethod', {
            amount: money(typedMinor),
            method: methodShortLabel(c, method),
          })
        : label(c, 'collectSubmit', { amount: money(typedMinor) })
      : label(c, 'collect')

  return {
    payment,
    currency,
    scale,
    money,
    totalMinor,
    receivedMinor,
    pendingMinor,
    remainingMinor,
    openInvoiceMinor,
    configured,
    rawValue,
    parsed,
    typedMinor,
    isOver,
    isValidAmount,
    method,
    reference,
    date,
    note,
    uploaded,
    proofTick,
    proofAttachmentId,
    proofUploading,
    hasProof,
    proofError,
    staleMinor,
    autoKindHint,
    submitLabel,
  }
}

const proofBlock = (c: Context, state: ReturnType<typeof collectState>, isTransfer: boolean) => {
  const touch = isTouchClient()
  const shortcut = isMacClient() ? '⌘V' : 'Ctrl+V'
  const helpText =
    state.hasProof || state.reference.trim()
      ? isTransfer
        ? label(c, 'proofSatisfied')
        : ''
      : isTransfer
        ? touch
          ? label(c, 'proofTransferTouchHelp')
          : label(c, 'proofTransferHelp', { shortcut })
        : label(c, 'proofOptionalHelp')

  const isImage = Boolean(state.uploaded?.mimetype?.startsWith('image/') && state.uploaded?.previewUrl)

  return (
    <PaymentProofSection
      groupLabel={label(c, 'reference')}
      photoLabel={label(c, isTransfer ? 'transferProofPhoto' : 'proofPhoto')}
      pickLabel={
        state.proofUploading
          ? label(c, 'uploadingProof')
          : label(c, touch ? 'pickTouchHint' : 'pickOrDropHint')
      }
      orLabel={label(c, 'or')}
      referenceLabel={label(c, 'referenceNumber')}
      referencePlaceholder={label(c, 'referenceShortPlaceholder')}
      referenceValue={state.reference}
      helpText={helpText}
      error={state.proofError}
      uploading={state.proofUploading}
      disabled={c.busy}
      uploaded={
        state.hasProof && state.uploaded
          ? {
              name: state.uploaded.name,
              previewUrl: state.uploaded.previewUrl,
              isImage,
              viewLabel: label(c, 'viewPhoto'),
              removeLabel: label(c, 'removePhoto'),
              closeLabel: label(c, 'closePhoto'),
            }
          : null
      }
    />
  )
}

const collectView = (c: Context) => {
  if (!c.data.orderPayments || !c.data.permissions.recordOrderPayment) return null
  const state = collectState(c)
  const {
    money,
    totalMinor,
    receivedMinor,
    pendingMinor,
    remainingMinor,
    typedMinor,
    isOver,
    isValidAmount,
  } = state
  const isTransfer = state.method === 'transfer'

  const share50 = totalMinor > 0n ? percentOfMinor(totalMinor, '50') : 0n
  const share30 = totalMinor > 0n ? percentOfMinor(totalMinor, '30') : 0n
  const show50 = share50 > 0n && share50 <= remainingMinor
  const show30 = share30 > 0n && share30 <= remainingMinor
  const showChips = remainingMinor > 0n && (show50 || show30 || typedMinor !== remainingMinor)

  const chips: PaymentQuickChip[] = showChips
    ? [
        {
          label: label(c, 'collectAll'),
          value: formatPaymentInput(remainingMinor, state.currency, c.data.lang),
          pressed: typedMinor === remainingMinor,
        },
        ...(show50
          ? [
              {
                label: label(c, 'deposit50'),
                value: formatPaymentInput(share50, state.currency, c.data.lang),
                pressed: typedMinor === share50,
              },
            ]
          : []),
        ...(show30
          ? [
              {
                label: label(c, 'deposit30'),
                value: formatPaymentInput(share30, state.currency, c.data.lang),
                pressed: typedMinor === share30,
              },
            ]
          : []),
      ]
    : []

  const summaries: PaymentSummaryFact[] = [[label(c, 'total'), money(totalMinor)]]
  if (receivedMinor > 0n) summaries.push([label(c, 'received'), money(receivedMinor)])
  if (pendingMinor > 0n) summaries.push([label(c, 'pendingConfirmation'), money(pendingMinor)])
  if (summaries.length > 1) summaries.push([label(c, 'remaining'), money(remainingMinor)])

  const valueError =
    (isOver ? label(c, 'exceedsRemainingError', { amount: money(remainingMinor) }) : null) ??
    c.fieldError('value')

  const afterText = !isValidAmount
    ? ''
    : typedMinor === remainingMinor
      ? pendingMinor > 0n
        ? label(c, 'afterFullWithPending', { amount: money(pendingMinor) })
        : label(c, 'afterFull')
      : `${state.parsed?.isPercent ? label(c, 'afterSharePrefix', { amount: money(typedMinor) }) : ''}${label(
          c,
          'afterRemaining',
          { amount: money(remainingMinor - typedMinor) },
        )}`

  return (
    <PaymentDialogForm
      id={COLLECT_FORM_ID}
      kind={c.kind}
      dialog="collect"
      command="collectPayment"
      hidden={{
        proofAttachmentId: state.proofAttachmentId,
        proofTick: state.proofTick,
        staleRemaining: c.state('staleRemaining', ''),
      }}
      dataset={{
        'order-id': c.id,
        currency: state.currency,
        lang: c.data.lang,
        remaining: minorText(remainingMinor, state.scale),
        'percent-base': minorText(totalMinor, state.scale),
        'proof-invalid': label(c, 'proofInvalid'),
        'proof-failed': label(c, 'proofUploadFailed'),
        'pasted-name': label(c, 'pastedPhotoName'),
        'err-positive': label(c, 'amountPositiveError'),
        'err-exceeds': label(c, 'exceedsRemainingError', { amount: money(remainingMinor) }),
        'err-method': label(c, 'chooseMethodError'),
        'err-proof-missing': label(c, 'proofMissingError'),
      }}
    >
      {state.staleMinor !== null ? (
        <Notice
          tone="warning"
          title={label(c, 'staleTitle')}
          message={label(c, 'staleMessage', { amount: money(state.staleMinor) })}
        />
      ) : null}

      <PaymentAmountSection
        inputId="sale-pay-value"
        name="value"
        label={label(c, 'collectAmount')}
        value={state.rawValue}
        suffix={paymentCurrencySuffix(state.currency)}
        summaries={summaries}
        error={valueError}
        errorId="sale-pay-value-error"
        errorKey="value"
        afterText={afterText}
        afterId="sale-pay-after"
        afterFull={isValidAmount && typedMinor === remainingMinor && pendingMinor === 0n}
        chips={chips}
        chipsLabel={label(c, 'quickAmountLabel')}
        disabled={c.busy || remainingMinor <= 0n}
      />

      <PaymentMethodTiles
        legend={label(c, 'customerPaidBy')}
        name="method"
        columns={4}
        error={c.fieldError('method')}
        errorId="sale-pay-method-error"
        setup={methodSetup(c, COLLECT_METHODS, state.configured)}
        disabled={c.busy}
        tiles={COLLECT_METHODS.map(([id, glyph]) => {
          const off = !state.configured.has(id)
          return {
            id,
            label: methodLabel(c, id),
            icon: glyph,
            checked: !off && state.method === id,
            disabled: off,
            unconfiguredLabel: off ? label(c, 'notConfigured') : undefined,
          }
        })}
      />

      {isTransfer ? proofBlock(c, state, true) : null}

      <PaymentCollapsibleSection
        summaryLabel={label(c, isTransfer ? 'moreOptionsTransfer' : 'moreOptionsAll')}
        summaryMeta={formatDateChip(c, state.date)}
        open={!isTransfer && state.hasProof}
      >
        <Field
          id="sale-pay-date"
          name="date"
          label={label(c, 'date')}
          type="date"
          value={state.date}
          required
          error={c.fieldError('date')}
          disabled={c.busy}
        />
        {!isTransfer ? proofBlock(c, state, false) : null}
        <Field
          id="sale-pay-note"
          name="note"
          label={label(c, 'note')}
          type="textarea"
          rows={2}
          value={state.note}
          error={c.fieldError('note')}
          disabled={c.busy}
        />
      </PaymentCollapsibleSection>
    </PaymentDialogForm>
  )
}

const collectActions = (c: Context) => {
  if (!c.data.orderPayments || !c.data.permissions.recordOrderPayment) return null
  const state = collectState(c)
  return (
    <PaymentDialogFooter
      hint={state.autoKindHint}
      closeLabel={label(c, 'close')}
      submitLabel={state.submitLabel}
      formId={COLLECT_FORM_ID}
      loading={c.busy}
      disabled={c.busy || state.proofUploading || state.remainingMinor <= 0n}
    />
  )
}

// ── Refund Payment state helper (shared by view and fixed footer) ─────────────

function refundState(c: Context) {
  const payment = c.data.orderPayments!
  const currency = payment.currency
  const scale = scaleOf(currency)
  const money = (minor: bigint) => paymentMoney(c.data.lang, minorText(minor, scale), currency)
  const configured = configuredMethodSet(c)

  const allSources = payment.sources
  const defaultSelectedIds = allSources.map((src) => src.id).join(',')
  const selectedRaw = c.state('selectedSourceIds', defaultSelectedIds)
  const selectedSet = new Set(
    selectedRaw
      .split(',')
      .map((id) => id.trim())
      .filter((id) => allSources.some((src) => src.id === id)),
  )
  const chosenSources = allSources.filter((src) => selectedSet.has(src.id))
  const capMinor = chosenSources.reduce((sum, src) => sum + moneyMinor(src.available, scale), 0n)

  const defaultAmount = capMinor > 0n ? formatPaymentInput(capMinor, currency, c.data.lang) : ''
  const rawAmount = c.draft('amount', defaultAmount)
  const parsed = parsePaymentAmount(rawAmount, currency, capMinor)
  const typedMinor = parsed?.minor ?? 0n
  const isOver = typedMinor > capMinor
  const isValidAmount = parsed !== null && typedMinor > 0n && !isOver

  const canUseOriginalFor = (src: PaymentSource) =>
    Boolean(src.method && ALLOWED_REFUND_METHODS.has(src.method) && configured.has(src.method))

  const chosenMethods = new Set(chosenSources.map((src) => src.method ?? ''))
  const isMixed = chosenMethods.size > 1
  const allOwnWay = chosenSources.length > 1 && isMixed && chosenSources.every(canUseOriginalFor)

  const mode = c.state('refundMethodMode', 'original')
  const useOriginal = allOwnWay && mode !== 'single'

  const uniformMethod =
    !isMixed && chosenSources.length > 0 && canUseOriginalFor(chosenSources[0]!)
      ? String(chosenSources[0]!.method)
      : ''

  const method = c.draft('method', uniformMethod)
  const reason = c.draft('reason', '')

  const splitParts = isValidAmount
    ? splitRefundNewestFirst(allSources, selectedSet, typedMinor, currency)
    : new Map<string, bigint>()

  const paidMinor =
    payment.paid != null ? moneyMinor(payment.paid, scale) : moneyMinor(payment.received, scale)
  const refundedMinor = payment.refunded != null ? moneyMinor(payment.refunded, scale) : 0n
  const refundPendingMinor = payment.refundPending != null ? moneyMinor(payment.refundPending, scale) : 0n
  const totalRefundableMinor = orderRefundableMinor(payment)

  const submitLabel = c.busy
    ? label(c, 'sendingRefund')
    : isValidAmount
      ? label(c, 'refundSubmitWithAmount', { amount: money(typedMinor) })
      : label(c, 'sendRefund')

  return {
    payment,
    currency,
    scale,
    money,
    configured,
    allSources,
    selectedSet,
    chosenSources,
    capMinor,
    rawAmount,
    parsed,
    typedMinor,
    isOver,
    isValidAmount,
    isMixed,
    allOwnWay,
    mode,
    useOriginal,
    method,
    reason,
    splitParts,
    paidMinor,
    refundedMinor,
    refundPendingMinor,
    totalRefundableMinor,
    submitLabel,
  }
}

const refundView = (c: Context) => {
  const payment = c.data.orderPayments
  if (!payment || !c.data.permissions.requestOrderRefund) return null
  if (!payment.sources.length)
    return <Notice tone="info" title={label(c, 'noRefund')} message={label(c, 'noRefundHint')} />

  const state = refundState(c)
  const {
    money,
    allSources,
    chosenSources,
    capMinor,
    typedMinor,
    isOver,
    isValidAmount,
    allOwnWay,
    useOriginal,
    isMixed,
  } = state
  const many = allSources.length > 1
  const first = chosenSources[0]

  const summaries: PaymentSummaryFact[] = [[label(c, 'received'), money(state.paidMinor)]]
  if (state.refundedMinor > 0n) summaries.push([label(c, 'refunded'), money(state.refundedMinor)])
  if (state.refundPendingMinor > 0n)
    summaries.push([label(c, 'refundPending'), money(state.refundPendingMinor)])
  if (state.refundedMinor > 0n || state.refundPendingMinor > 0n)
    summaries.push([label(c, 'refundable'), money(state.totalRefundableMinor)])

  const amountError =
    (many && capMinor <= 0n
      ? label(c, 'refundSelectSourceError')
      : isOver
        ? label(c, 'refundExceedsError', { amount: money(capMinor) })
        : null) ??
    c.fieldError('amount') ??
    c.fieldError('sourceId')

  const afterText = !isValidAmount
    ? ''
    : typedMinor === capMinor
      ? chosenSources.length === allSources.length
        ? state.refundedMinor > 0n || state.refundPendingMinor > 0n
          ? label(c, 'refundAfterRest')
          : label(c, 'refundAfterFull')
        : label(c, 'refundAfterSelected')
      : label(c, 'refundAfterRemaining', { amount: money(capMinor - typedMinor) })

  const methodHint = useOriginal
    ? label(c, 'refundEachOriginal')
    : !isMixed && first
      ? first.method === 'cod'
        ? label(c, 'refundCodNote')
        : first.method
          ? label(c, 'refundOriginalNote', { method: methodShortLabel(c, first.method) })
          : label(c, 'refundUnknownNote')
      : chosenSources.length > 1 && !allOwnWay
        ? label(c, 'refundMixedNeedsOneMethod')
        : ''

  const quickReasons = [
    label(c, 'reasonCancel'),
    label(c, 'reasonShort'),
    label(c, 'reasonDefect'),
    label(c, 'reasonOverpaid'),
  ]

  const chips: PaymentQuickChip[] =
    capMinor > 0n && typedMinor !== capMinor
      ? [{ label: label(c, 'refundAll'), value: formatPaymentInput(capMinor, state.currency, c.data.lang) }]
      : []

  return (
    <PaymentDialogForm
      id={REFUND_FORM_ID}
      kind={c.kind}
      dialog="refund"
      command="requestRefund"
      hidden={{
        selectedSourceIds: [...state.selectedSet].join(','),
        refundMethodMode: useOriginal ? 'original' : 'single',
      }}
      dataset={{
        'order-id': c.id,
        currency: state.currency,
        lang: c.data.lang,
        'percent-base': minorText(capMinor, state.scale),
        'selected-count': String(chosenSources.length),
        'needs-single-method': useOriginal ? 'false' : 'true',
        'err-select-source': label(c, 'refundSelectSourceError'),
        'err-positive': label(c, 'amountPositiveError'),
        'err-exceeds': label(c, 'refundExceedsError', { amount: money(capMinor) }),
        'err-method': label(c, 'refundMethodError'),
        'err-reason': label(c, 'reasonError'),
      }}
    >
      <PaymentAmountSection
        inputId="sale-refund-amount"
        name="amount"
        label={label(c, 'refundAmount')}
        value={state.rawAmount}
        suffix={paymentCurrencySuffix(state.currency)}
        summaries={summaries}
        error={amountError}
        errorId="sale-refund-amount-error"
        errorKey="amount"
        afterText={afterText}
        afterId="sale-refund-after"
        chips={chips}
        disabled={c.busy}
      />

      {many ? (
        <PaymentSourceList
          legend={label(c, 'refundSourcesLegend')}
          disabled={c.busy}
          sources={allSources.map((src) => {
            const checked = state.selectedSet.has(src.id)
            const full = moneyMinor(src.available, state.scale)
            const part = state.splitParts.get(src.id) ?? 0n
            const meta = [src.name, src.reference].filter(Boolean).join(' · ')
            const amountLabel =
              checked && isValidAmount && part < full
                ? `${formatPaymentInput(part, state.currency, c.data.lang)} / ${money(full)}`
                : money(full)
            return {
              id: src.id,
              methodLabel: methodLabel(c, src.method),
              meta,
              amountLabel,
              checked,
              available: src.available,
              method: src.method ?? '',
            }
          })}
        />
      ) : null}

      <PaymentMethodTiles
        legend={label(c, 'refundReturnBy')}
        name="method"
        columns={3}
        hiddenTiles={useOriginal}
        hint={methodHint}
        switchLabel={
          allOwnWay ? label(c, useOriginal ? 'refundSwitchToSingle' : 'refundSwitchToOriginal') : undefined
        }
        error={c.fieldError('method')}
        errorId="sale-refund-method-error"
        setup={methodSetup(c, REFUND_METHODS, state.configured)}
        disabled={c.busy}
        tiles={REFUND_METHODS.map(([id, glyph]) => {
          const off = !state.configured.has(id)
          return {
            id,
            label: methodLabel(c, id),
            icon: glyph,
            checked: !off && state.method === id,
            disabled: off,
            unconfiguredLabel: off ? label(c, 'notConfigured') : undefined,
          }
        })}
      />

      <PaymentReasonSection
        label={label(c, 'reason')}
        otherLabel={label(c, 'reasonOther')}
        placeholder={label(c, 'reasonPlaceholder')}
        value={state.reason}
        chips={quickReasons}
        error={c.fieldError('reason')}
        disabled={c.busy}
      />
    </PaymentDialogForm>
  )
}

const refundActions = (c: Context) => {
  const payment = c.data.orderPayments
  if (!payment || !c.data.permissions.requestOrderRefund || !payment.sources.length) return null
  const state = refundState(c)
  return (
    <PaymentDialogFooter
      hint={label(c, 'refundApprovalFooter')}
      closeLabel={label(c, 'close')}
      submitLabel={state.submitLabel}
      formId={REFUND_FORM_ID}
      loading={c.busy}
      disabled={c.busy || state.capMinor <= 0n}
    />
  )
}

const selected = (c: Context) => c.data.orderPayments?.items.find((row) => row.id === c.dialog?.params.id)

export const paymentDialogs: NonNullable<RecordDefinition<SaleOrderModalData>['dialogs']> = {
  collectPayment: {
    title: (c) => label(c, 'collect'),
    description: dialogDescription,
    size: 'small',
    view: collectView,
    actions: collectActions,
  },
  requestRefund: {
    title: (c) => label(c, 'refundTitle'),
    description: dialogDescription,
    size: 'small',
    view: refundView,
    actions: refundActions,
  },
  cancelPayment: {
    title: (c) => label(c, 'cancel'),
    view: (c) =>
      selected(c)?.own && c.data.permissions.cancelOrderPayment ? (
        <RecordFieldForm
          kind={c.kind}
          command="cancelPayment"
          noValidate
          fields={[field(c, 'reason', 'reason', { type: 'textarea', required: true, span: 'full' })]}
          actions={submit(c, 'cancel')}
        />
      ) : null,
  },
  approveRefund: {
    title: (c) => label(c, 'approve'),
    view: (c) => {
      const row = selected(c)
      if (!row || row.own || row.state !== 'requested' || !c.data.permissions.approveOrderRefund) return null
      return (
        <RecordFieldForm
          kind={c.kind}
          command="approveRefund"
          fields={[]}
          body={
            <Notice
              tone="info"
              title={paymentMoney(c.data.lang, row.amount, c.data.orderPayments!.currency)}
              message={row.note ?? ''}
            />
          }
          actions={submit(c, 'approve')}
        />
      )
    },
  },
}
