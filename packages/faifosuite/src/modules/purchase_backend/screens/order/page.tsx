import { revealLegacyRecordSection } from '../../../../ui/client/record-legacy-section.ts'
import {
  ActionGroup,
  Badge,
  Button,
  DataTable,
  DescriptionList,
  Link,
  LinkButton,
  Section,
  Stack,
  Surface,
} from 'faifo-design'
import type { FieldProps } from 'faifo-design'
import type { IslandController, JSXChild } from '@faifoapp/ketjs-view'
import { createRecordModal, createRecordPage, recordIsland } from '../../../../ui/client/record-runtime.tsx'
import type { RecordContext, RecordDefinition } from '../../../../ui/client/record-runtime.tsx'
import {
  RecordActionForm,
  RecordDialogTrigger,
  RecordFieldForm,
  RecordNavigationLink,
} from '../../../../ui/client/record-form.tsx'
import { createRecordPageRuntime } from '../../../../ui/client/record-page-runtime.ts'
import { createPurchaseOrderCache, type PurchaseOrderCacheReader } from './cache.ts'
import { orderBillForm, orderForm } from './form.ts'
import type { AddressedRecordPageProps } from '../../../../ui/record-islands.tsx'
import {
  purchaseOrderBack,
  purchaseOrderHref,
  purchaseOrderList,
  purchaseOrderPath,
  purchaseTrail,
} from '../../order-navigation.ts'
import { copyScope, inScope, scopeQuery } from '../../../../ui/scope.ts'
import { relationLabels } from '../../../backend/relation-select.ts'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { PurchaseOrderHelp } from './components/help.tsx'
import { linesInGrid, PurchaseLinesGrid } from './components/line-grid.tsx'
import { postedPurchaseLines } from './line-grid-draft.ts'

type Row = Record<string, unknown>
export type PurchaseOrderModalData = {
  record: Row & { lines: Row[]; pickings: Row[]; moves?: Row[]; bills: Row[] }
  permissions: Record<string, boolean>
  choices: Record<string, Row[]>
  lang: 'vi' | 'en'
  draftId: string
  reports?: { label: string; href: string }[]
}
type Context = RecordContext<PurchaseOrderModalData>
const lang = () => (typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi')
const t = (c: Context, key: string) => c.t(`purchase_backend.${key}`)
const options = (c: Context, name: string) => {
  const source = name.endsWith('AccountId') ? 'accounts' : name
  return (c.data.choices[source] ?? [])
    .filter((row) =>
      name === 'expenseAccountId'
        ? String(row.accountType).startsWith('expense')
        : name === 'payableAccountId'
          ? row.accountType === 'liability_payable'
          : true,
    )
    .map((row) => ({ value: String(row.id), label: String(row.name) }))
}
const linkedName = (row: Row) =>
  typeof row.href === 'string' ? <Link href={row.href} label={String(row.name)} /> : String(row.name)
const field = (c: Context, name: string, label: string, props: Partial<FieldProps> = {}): FieldProps => ({
  id: `purchase-${c.dialog?.name ?? 'record'}-${name}`,
  name,
  label: t(c, `field.${label}`),
  ...props,
  value: c.draft(name, String(props.value ?? '')),
  error: c.fieldError(name),
  disabled: c.busy,
})
const action = (c: Context, command: string, label: string, primary = false, waiting = false) => (
  <RecordActionForm kind={c.kind} command={command}>
    <Button
      type="submit"
      label={t(c, `action.${label}`)}
      variant={primary ? 'primary' : 'secondary'}
      disabled={c.busy || waiting}
    />
  </RecordActionForm>
)
const dialog = (c: Context, name: string, label: string) => (
  <RecordDialogTrigger dialog={name}>
    <Button label={t(c, `action.${label}`)} disabled={c.busy} />
  </RecordDialogTrigger>
)
const input = (form: FormData, keys: string[]) =>
  Object.fromEntries(
    keys.flatMap((key) => {
      const value = String(form.get(key) ?? '')
      return value ? [[key, value]] : []
    }),
  )
/** Each view carries the order's guide, so the modal's Help opens it on every tab. */
const guided =
  (view: (c: Context) => JSXChild) =>
  (c: Context): JSXChild => (
    <>
      <PurchaseOrderHelp lang={c.data.lang} />
      {view(c)}
    </>
  )
/** Opens the guide inside this modal (DS help runtime: `screen-help` resolves the nearest sheet). */
const help = (c: Context) => <Button name="screen-help" type="button" label={t(c, 'modal.help')} />
/** The page's address; a form drawn outside a browser has none and carries no scope. */
const here = () => new URL(typeof location === 'undefined' ? 'http://ket.local' : location.href)
const vendorField = (c: Context): FieldProps => {
  const base = field(c, 'partnerId', 'vendor', { required: true })
  return {
    ...base,
    control: recordIsland('backend.relation-select', {
      id: base.id,
      config: {
        name: base.name,
        triggerId: base.id,
        ariaLabel: base.label,
        value: base.value || null,
        required: true,
        disabled: base.disabled,
        invalid: Boolean(base.error),
        describedBy: base.error ? `${base.id}-error` : undefined,
        options: options(c, 'partners'),
        manager: {
          listFunction: 'partner.listPartners',
          listInput: { excludeIds: (c.data.choices.ownPartners ?? []).map((row) => String(row.id)) },
          requestQuery: scopeQuery(here()),
          searchInDropdown: true,
        },
        labels: relationLabels(c.t, base.label),
      },
    }),
  }
}
const canCreateBill = (c: Context) =>
  c.data.record.state === 'purchase' && c.data.permissions.createVendorBill === true

const create = (c: Context) => (
  <RecordFieldForm
    id="purchase-order-create"
    kind={c.kind}
    command="create"
    columns={3}
    fields={[
      vendorField(c),
      field(c, 'pickingTypeId', 'pickingType', {
        type: 'select',
        options: options(c, 'pickingTypes'),
        value: String(c.data.record.pickingTypeId ?? ''),
        required: true,
      }),
      field(c, 'partnerRef', 'partnerRef'),
      field(c, 'dateOrder', 'dateOrder', { type: 'date' }),
      field(c, 'datePlanned', 'datePlanned', { type: 'date' }),
      field(c, 'notes', 'notes', { type: 'textarea', span: 'full' }),
    ]}
  />
)
type Approval = {
  required: number
  given: { level: string; approverName?: string | null; approvedBy?: string | null; approvedAt?: string }[]
  pending: string[]
  draftedByCaller: boolean
}
/** The order's approval facts; an order read without them waits for one manager, as it always did. */
const approvalOf = (c: Context): Approval =>
  (c.data.record.approval as Approval | undefined) ?? {
    required: c.data.record.state === 'to approve' ? 1 : 0,
    given: [],
    pending: c.data.record.state === 'to approve' ? ['manager'] : [],
    draftedByCaller: false,
  }
/** Who approves the order and who already did; shown once the order needs approval at all. */
const approval = (c: Context) => {
  const state = approvalOf(c)
  if (!state.required && !state.given.length) return null
  const level = (name: string) => t(c, `approval.level.${name}`)
  return (
    <Section
      title={t(c, 'approval.title')}
      body={
        <DescriptionList
          items={[
            {
              id: 'required',
              label: t(c, 'approval.required'),
              value: t(c, `approval.levels.${Math.min(2, state.required)}`),
            },
            {
              id: 'given',
              label: t(c, 'approval.given'),
              value: state.given.length
                ? state.given
                    .map((row) => `${level(row.level)}: ${row.approverName || row.approvedBy || '—'}`)
                    .join(' · ')
                : '—',
            },
            ...(c.data.record.state === 'to approve'
              ? [
                  {
                    id: 'pending',
                    label: t(c, 'approval.pending'),
                    value: state.pending.map(level).join(' · ') || '—',
                  },
                ]
              : []),
            ...(c.data.record.state === 'to approve' && state.draftedByCaller
              ? [{ id: 'own', label: t(c, 'approval.ownLabel'), value: t(c, 'approval.own') }]
              : []),
          ]}
        />
      }
    />
  )
}
const displayValue = (c: Context, key: string) =>
  String((c.data.record.display as Row | undefined)?.[key] ?? c.data.record[key] ?? '—') || '—'

const orderFacts = (c: Context, withTotal: boolean) => (
  <DescriptionList
    columns="auto"
    items={[
      'partnerName',
      'partnerRef',
      'dateOrder',
      'datePlanned',
      ...(withTotal ? ['amountTotal'] : []),
      'notes',
    ].map((key) => ({
      id: key,
      label: t(c, `field.${key === 'partnerName' ? 'vendor' : key}`),
      value: displayValue(c, key),
    }))}
  />
)

const orderLines = (c: Context) =>
  linesInGrid(c) ? (
    <PurchaseLinesGrid context={c} />
  ) : (
    <DataTable
      rows={c.data.record.lines}
      emptyTitle={t(c, 'lines.empty')}
      emptyMessage={t(c, 'lines.emptyHint')}
      id={(row) => String(row.id)}
      responsive="scroll"
      columns={[
        { key: 'name', label: t(c, 'field.product'), cell: linkedName },
        {
          key: 'productQty',
          label: t(c, 'field.productQty'),
          align: 'end',
          cell: (row) => String(row.productQty),
        },
        {
          key: 'qtyReceived',
          label: t(c, 'field.qtyReceived'),
          align: 'end',
          cell: (row) => String(row.qtyReceived),
        },
        {
          key: 'priceUnit',
          label: t(c, 'field.priceUnit'),
          align: 'end',
          cell: (row) => String(row.priceUnitLabel ?? row.priceUnit),
        },
      ]}
    />
  )

const summary = (c: Context) => (
  <Stack
    items={[orderFacts(c, true), approval(c), <Section title={t(c, 'modal.lines')} body={orderLines(c)} />]}
  />
)

const stateBadge = (c: Context, group: 'moveState' | 'billState', state: unknown) => (
  <Badge
    label={t(c, `${group}.${state}`)}
    tone={state === 'done' || state === 'posted' ? 'positive' : 'neutral'}
  />
)

const receiptRows = (c: Context) => (
  <DataTable
    rows={c.data.record.pickings}
    id={(row) => String(row.id)}
    responsive="scroll"
    columns={[
      { key: 'name', label: t(c, 'field.name'), cell: linkedName },
      { key: 'state', label: t(c, 'field.state'), cell: (row) => stateBadge(c, 'moveState', row.state) },
      {
        key: 'receive',
        label: t(c, 'modal.receive'),
        cell: (row) =>
          row.state !== 'done' && row.state !== 'cancel' && c.data.permissions.receiveOrderReceipt ? (
            <RecordActionForm kind={c.kind} command="receive" hidden={{ receiptId: String(row.id) }}>
              <Button type="submit" label={t(c, 'modal.receive')} />
            </RecordActionForm>
          ) : (
            ''
          ),
      },
    ]}
  />
)

const billRows = (c: Context) => (
  <DataTable
    rows={c.data.record.bills}
    id={(row) => String(row.id)}
    responsive="scroll"
    columns={[
      { key: 'name', label: t(c, 'field.name'), cell: linkedName },
      { key: 'state', label: t(c, 'field.state'), cell: (row) => stateBadge(c, 'billState', row.state) },
    ]}
  />
)

const canSyncReceipts = (c: Context) => c.data.record.state === 'purchase' && c.data.permissions.syncReceipts

const lifecycleActions = (c: Context) => [
  ...(['sent', 'to approve'].includes(String(c.data.record.state)) && c.data.permissions.resetToDraft
    ? [action(c, 'reset', 'resetToDraft')]
    : []),
  ...(c.data.record.state === 'purchase' && c.data.permissions.lockOrder
    ? [action(c, c.data.record.locked ? 'unlock' : 'lock', c.data.record.locked ? 'unlock' : 'lock')]
    : []),
  ...(c.data.record.state !== 'cancel' &&
  !c.data.record.locked &&
  !c.data.record.moves?.some((row) => row.state === 'done') &&
  c.data.permissions.cancelOrder
    ? [action(c, 'cancel', 'cancel')]
    : []),
]

const orderPageBody = guided((c) => (
  <Stack
    items={[
      <Surface
        id="purchase-order-info"
        title={t(c, 'modal.info')}
        body={c.creating ? create(c) : <Stack divided items={[orderFacts(c, false), approval(c)]} />}
      />,
      c.creating ? null : <Surface title={t(c, 'modal.lines')} body={orderLines(c)} />,
      !c.creating && (c.data.record.pickings.length > 0 || canSyncReceipts(c)) ? (
        <Surface
          id="purchase-order-receipts"
          title={t(c, 'modal.receipts')}
          actions={canSyncReceipts(c) ? action(c, 'sync', 'syncReceipts') : null}
          body={receiptRows(c)}
        />
      ) : null,
      !c.creating && (c.data.record.bills.length > 0 || canCreateBill(c)) ? (
        <Surface
          id="purchase-order-bills"
          title={t(c, 'modal.bills')}
          actions={canCreateBill(c) ? dialog(c, 'bill', 'createBill') : null}
          body={billRows(c)}
        />
      ) : null,
    ]}
  />
))

const orderActions = (c: Context) =>
  c.creating
    ? [
        help(c),
        <Button
          type="submit"
          form="purchase-order-create"
          label={t(c, 'action.createRfq')}
          variant="primary"
          disabled={c.busy}
        />,
      ]
    : [
        help(c),
        ...(c.data.reports ?? []).map((report) => <LinkButton label={report.label} href={report.href} />),
        // Sending and confirming wait for the line grid to be saved.
        ...(c.data.record.state === 'draft' && c.data.permissions.sendRfq
          ? [action(c, 'send', 'send', false, c.recordChanged)]
          : []),
        // From a threshold, confirming sends the order for approval, so that is the only
        // command; below it a buyer may still ask for a manager's approval.
        ...(['draft', 'sent'].includes(String(c.data.record.state)) && c.data.permissions.confirmOrder
          ? approvalOf(c).required > 0
            ? [action(c, 'confirm', 'requestApproval', true, c.recordChanged)]
            : [
                action(c, 'confirm', 'confirm', true, c.recordChanged),
                action(c, 'requestApproval', 'requestApproval', false, c.recordChanged),
              ]
          : []),
        ...(c.data.record.state === 'to approve' && !approvalOf(c).draftedByCaller
          ? [
              ...(approvalOf(c).pending.includes('manager') && c.data.permissions.approveOrder
                ? [action(c, 'approve', 'approve', !c.data.permissions.finalApproveOrder)]
                : []),
              ...(approvalOf(c).pending.length && c.data.permissions.finalApproveOrder
                ? [action(c, 'finalApprove', 'finalApprove', true)]
                : []),
            ]
          : []),
      ]

export const purchaseOrderModalDefinition: RecordDefinition<PurchaseOrderModalData> = {
  kind: 'purchase.order',
  // The line grid's unsaved changes keep sending and confirming waiting.
  observeDrafts: ['lines'],
  size: (c) => (c.creating ? 'default' : 'large'),
  labels: () => USER_RECORD_LABELS[lang()],
  context: {
    route: (id, creating) => {
      const record = creating ? 'new' : encodeURIComponent(id)
      return `/admin/purchase/record/${record}/context?lang=${lang()}`
    },
    query: ['company', 'branch'],
  },
  title: (c) => (c.creating ? t(c, 'action.createRfq') : String(c.data.record.name)),
  status: (c) => (c.creating ? null : <Badge label={t(c, `state.${c.data.record.state}`)} />),
  body: guided((c) => (c.creating ? create(c) : summary(c))),
  tabs: [
    {
      id: 'info',
      label: (c) => t(c, 'modal.info'),
      visible: (c) => !c.creating,
      view: guided(summary),
    },
    {
      id: 'receipts',
      label: (c) => t(c, 'modal.receipts'),
      visible: (c) => !c.creating,
      view: guided(receiptRows),
    },
    {
      id: 'bills',
      label: (c) => t(c, 'modal.bills'),
      visible: (c) => !c.creating,
      view: guided((c) => (
        <Section
          title={t(c, 'modal.bills')}
          actions={canCreateBill(c) ? dialog(c, 'bill', 'createBill') : null}
          body={billRows(c)}
        />
      )),
    },
    {
      id: 'actions',
      label: (c) => t(c, 'modal.more'),
      visible: (c) => !c.creating,
      view: guided((c) => <Stack items={lifecycleActions(c)} />),
    },
  ],
  actions: (c) => (
    <ActionGroup
      actions={[...orderActions(c), ...(canSyncReceipts(c) ? [action(c, 'sync', 'syncReceipts')] : [])]}
    />
  ),
  dialogs: {
    bill: {
      visible: canCreateBill,
      title: (c) => t(c, 'action.createBill'),
      view: (c) => (
        <RecordFieldForm
          kind={c.kind}
          command="bill"
          columns={2}
          fields={[
            field(c, 'journalId', 'journal', {
              type: 'select',
              options: options(c, 'journals'),
              required: true,
            }),
            ...(['expenseAccountId', 'payableAccountId', 'taxAccountId'] as const).map((name) =>
              field(c, name, name.replace('Id', ''), {
                type: 'select',
                options: options(c, name),
                required: name !== 'taxAccountId',
              }),
            ),
            field(c, 'invoiceDate', 'invoiceDate', { type: 'date' }),
          ]}
          actions={[
            <Button type="submit" label={t(c, 'action.createBill')} variant="primary" disabled={c.busy} />,
          ]}
        />
      ),
    },
  },
  commands: {
    create: {
      fn: 'purchase.createOrder',
      form: orderForm,
      input: (form, c) => ({
        id: c.data.draftId,
        ...input(form, ['partnerId', 'pickingTypeId', 'partnerRef', 'dateOrder', 'datePlanned', 'notes']),
      }),
      after: 'open',
    },
    // Every line the grid changed, in one call (`saveLines`).
    saveLines: {
      fn: 'purchase.saveLines',
      input: (form, c) => {
        // A new line takes this reading's draft id, so a retried save writes it once.
        const posted = postedPurchaseLines(
          c.data.record.lines,
          String(form.get('lines') ?? ''),
          (gridId) => `${c.data.draftId}:${gridId}`,
        )
        return {
          id: c.id,
          ...(c.data.record.revision == null ? {} : { expectedRevision: Number(c.data.record.revision) }),
          lines: posted?.lines ?? null,
          removed: posted?.removed ?? [],
        }
      },
      // Every refusal shows once, above the grid that posted the lines.
      issueField: () => 'lines',
      refreshOnRefusal: true,
      after: 'reload',
    },
    send: { fn: 'purchase.sendRfq', input: (_form, c) => ({ id: c.id }), after: 'reload' },
    confirm: {
      fn: 'purchase.confirmOrder',
      input: (_form, c) => ({ id: c.id, expectedRevision: Number(c.data.record.revision) }),
      after: 'reload',
    },
    requestApproval: {
      fn: 'purchase.confirmOrder',
      input: (_form, c) => ({
        id: c.id,
        requiresApproval: true,
        expectedRevision: Number(c.data.record.revision),
      }),
      after: 'reload',
    },
    finalApprove: {
      fn: 'purchase.finalApproveOrder',
      input: (_form, c) => ({ id: c.id, expectedRevision: Number(c.data.record.revision) }),
      after: 'reload',
      // Someone may have approved or sent it back meanwhile.
      refreshOnRefusal: true,
    },
    approve: {
      fn: 'purchase.approveOrder',
      input: (_form, c) => ({ id: c.id, expectedRevision: Number(c.data.record.revision) }),
      after: 'reload',
      // Someone may have approved or sent it back meanwhile.
      refreshOnRefusal: true,
    },
    reset: { fn: 'purchase.resetToDraft', input: (_form, c) => ({ id: c.id }), after: 'reload' },
    sync: { fn: 'purchase.syncReceipts', input: (_form, c) => ({ id: c.id }), after: 'reload' },
    receive: {
      fn: 'purchase.receiveOrderReceipt',
      input: (form, c) => ({
        id: c.id,
        receiptId: String(form.get('receiptId')),
        expectedRevision: Number(c.data.record.revision),
      }),
      after: 'reload',
      confirm: (c) => t(c, 'modal.confirmReceive'),
    },
    lock: { fn: 'purchase.lockOrder', input: (_form, c) => ({ id: c.id, locked: true }), after: 'reload' },
    unlock: { fn: 'purchase.lockOrder', input: (_form, c) => ({ id: c.id, locked: false }), after: 'reload' },
    cancel: {
      fn: 'purchase.cancelOrder',
      input: (_form, c) => ({ id: c.id }),
      after: 'reload',
      confirm: (c) => t(c, 'modal.confirmCancel'),
    },
    bill: {
      available: canCreateBill,
      fn: 'purchase.createVendorBill',
      form: orderBillForm,
      input: (form, c) => ({
        id: c.data.draftId,
        orderId: c.id,
        ...input(form, ['journalId', 'expenseAccountId', 'payableAccountId', 'taxAccountId', 'invoiceDate']),
      }),
      after: 'reload',
    },
  },
}
export const purchaseOrderModal = createRecordModal(purchaseOrderModalDefinition)

const orderDestination = (value: unknown, c: Context): string => {
  const result = value as { id?: string; state?: string }
  const source = new URL(location.href)
  const list = purchaseOrderList(result.state)
  const id = result.id ?? c.id
  if (source.pathname === purchaseOrderPath(list, id)) return ''
  return purchaseOrderHref(
    source,
    list,
    id,
    purchaseOrderBack(source, purchaseOrderList(c.data.record.state)),
  )
}

const commands = purchaseOrderModalDefinition.commands ?? {}

export const purchaseOrderPageDefinition: RecordDefinition<PurchaseOrderModalData> = {
  ...purchaseOrderModalDefinition,
  tabs: undefined,
  body: orderPageBody,
  cache: false,
  size: 'large',
  pageRuntime: () => createRecordPageRuntime({ kind: 'purchase.order' }),
  pageAsideWhenStacked: 'after',
  pageAsideLabel: (c) => t(c, 'field.amountTotal'),
  pageAside: (c) =>
    c.creating ? undefined : (
      <DescriptionList
        items={[
          {
            id: 'amountUntaxed',
            label: t(c, 'field.amountUntaxed'),
            value: displayValue(c, 'amountUntaxed'),
          },
          { id: 'amountTax', label: t(c, 'field.amountTax'), value: displayValue(c, 'amountTax') },
          { id: 'amountTotal', label: t(c, 'field.amountTotal'), value: displayValue(c, 'amountTotal') },
        ]}
      />
    ),
  commands: {
    ...commands,
    create: { ...commands.create!, navigate: orderDestination },
    confirm: { ...commands.confirm!, navigate: orderDestination },
    approve: { ...commands.approve!, navigate: orderDestination },
    finalApprove: { ...commands.finalApprove!, navigate: orderDestination },
  },
}

const legacyOrderSections = new Map([
  ['info', '#purchase-order-info'],
  ['receipts', '#purchase-order-receipts'],
  ['bills', '#purchase-order-bills'],
  ['actions', '[data-ui="record-page-header"]'],
])

export const purchaseOrderPage = (props: AddressedRecordPageProps): IslandController => {
  const source = new URL(props.href, typeof location === 'undefined' ? 'http://ket.local' : location.href)
  const list = source.pathname.startsWith('/admin/purchase/orders/') ? 'orders' : 'rfqs'
  const { context } = purchaseOrderPageDefinition
  let read: PurchaseOrderCacheReader | undefined
  const definition: RecordDefinition<PurchaseOrderModalData> = {
    ...purchaseOrderPageDefinition,
    // The kept order is only its name and state: it heads a page whose body is still being read.
    headerPreview: !props.preview,
    pageActions: (c) => (
      <ActionGroup
        actions={[
          ...(props.back ? [<RecordNavigationLink href={props.back} label={t(c, 'action.back')} />] : []),
          ...orderActions(c),
          ...(c.creating ? [] : lifecycleActions(c)),
        ]}
      />
    ),
    context:
      'route' in context
        ? {
            route: (id, creating) => {
              return copyScope(source, new URL(context.route(id, creating), source)).href
            },
          }
        : context,
    pageRuntime: () => {
      const runtime = createRecordPageRuntime<PurchaseOrderModalData>({ kind: 'purchase.order' })
      return {
        ...runtime,
        // A page the server drew already shows more than what is kept.
        read: (route, signal, query, offer) =>
          read!(runtime.read, route, signal, query, props.preview ? undefined : offer),
      }
    },
  }
  const controller = createRecordPage(definition, {
    pageTabQuery: false,
    initialPreview: props.preview ? { href: props.href, envelope: props.preview } : undefined,
    path: (id) => inScope(source, purchaseOrderPath(list, id)),
  })({
    ...props,
    // The server and a row opened in the browser name the way back alike.
    trail: props.back
      ? purchaseTrail(
          props.back,
          props.title,
          source.searchParams.get('lang') === 'en' || lang() === 'en' ? 'en' : 'vi',
        )
      : null,
  })
  return {
    ...controller,
    mount(context) {
      read = createPurchaseOrderCache(context.lifetime, source).read
      controller.mount?.(context)
      if (context.root instanceof HTMLElement)
        revealLegacyRecordSection(context.root, source, context.lifetime, legacyOrderSections)
    },
  }
}

export { purchaseOverviewIsland } from '../overview/island.tsx'
