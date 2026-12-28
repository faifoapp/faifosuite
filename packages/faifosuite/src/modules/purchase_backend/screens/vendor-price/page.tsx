import { createRecordPageRuntime } from '../../../../ui/client/record-page-runtime.ts'
import { relationLabels } from '../../../backend/relation-select.ts'
import { vendorPriceForm, vendorPriceFormInput } from './form.ts'
import { ActionGroup, Badge, Button, DescriptionList, Inline, Surface } from 'faifo-design'
import type { FieldProps } from 'faifo-design'
import { createRecordPage, recordIsland } from '../../../../ui/client/record-runtime.tsx'
import type { RecordCommand, RecordContext, RecordDefinition } from '../../../../ui/client/record-runtime.tsx'
import { RecordCloseTrigger, RecordFieldForm } from '../../../../ui/client/record-form.tsx'
import { vendorPricePath } from '../../vendor-price-navigation.ts'
import { VendorPricelistHelp } from '../vendor-prices/components/help.tsx'
import { plainDecimal } from '../../../../ui/number-format.ts'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
type Row = Record<string, unknown>
type Data = {
  record: Row
  save: boolean
  draftId: string
  choices: Record<string, Row[]>
  lang: 'vi' | 'en'
  companyLabel: string | null
  currency: string | null
  requestQuery?: string
  ownPartnerIds?: string[]
}
type Context = RecordContext<Data>
const lang = () => (typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi')
const fields: {
  name: string
  label: string
  type?: FieldProps['type']
  lookup?: 'partners' | 'templates' | 'variants' | 'units'
  required?: boolean
  fallback?: string
}[] = [
  { name: 'partnerId', label: 'vendor', lookup: 'partners', required: true },
  { name: 'productTemplateId', label: 'template', lookup: 'templates', required: true },
  { name: 'productId', label: 'variant', lookup: 'variants' },
  { name: 'productUomId', label: 'uom', lookup: 'units', required: true },
  { name: 'minQty', label: 'minQty', type: 'decimal', fallback: '0' },
  { name: 'price', label: 'priceUnit', type: 'decimal', required: true, fallback: '0' },
  { name: 'discount', label: 'discount', type: 'decimal', fallback: '0' },
  { name: 'delay', label: 'delay', type: 'number', fallback: '1' },
  { name: 'sequence', label: 'sequence', type: 'number', fallback: '1' },
  { name: 'productCode', label: 'productCode' },
  { name: 'productName', label: 'productName' },
  { name: 'dateStart', label: 'dateStart', type: 'date' },
  { name: 'dateEnd', label: 'dateEnd', type: 'date' },
]
const cataloguePicker = {
  partners: { listFunction: 'partner.listPartners' },
  templates: { listFunction: 'product.listTemplates', listInput: { purchaseOk: true } },
  variants: {
    listFunction: 'product.listVariants',
    listInput: { purchaseOk: true },
    labelField: 'displayName',
    descriptionField: 'defaultCode',
  },
}

const values = (c: Context): FieldProps[] =>
  fields.map((field) => {
    const held = c.data.record[field.name] ?? field.fallback ?? ''
    const saved = field.type === 'decimal' ? plainDecimal(held) : String(held)
    const options = field.lookup
      ? (c.data.choices[field.lookup] ?? []).map((row) => ({
          value: String(row.id),
          label: String(row.displayName ?? row.name ?? row.code ?? row.id),
        }))
      : undefined
    if (options && saved && !options.some((option) => option.value === saved))
      options.push({ value: saved, label: saved })
    const props: FieldProps = {
      id: `supplier-${field.name}`,
      name: field.name,
      label: c.t(`purchase_backend.field.${field.label}`),
      type: options ? 'select' : field.type,
      ...(field.type === 'decimal' || field.type === 'number' ? { width: 'sm' as const } : {}),
      // Typed in the reader's marks: "28.600" is 28600 in Vietnamese.
      ...(field.type === 'decimal' ? { numberLocale: c.data.lang, align: 'end' as const } : {}),
      required: field.required,
      disabled: c.busy,
      value: c.draft(field.name, field.type === 'date' ? saved.slice(0, 10) : saved),
      error: c.fieldError(field.name),
      ...(options ? { options: [{ value: '', label: '—' }, ...options] } : {}),
    }
    if (!c.data.save || !field.lookup || field.lookup === 'units') return props
    return {
      ...props,
      control: recordIsland('backend.relation-select', {
        id: props.id,
        config: {
          name: props.name,
          triggerId: props.id,
          ariaLabel: props.label,
          value: props.value || null,
          required: props.required,
          disabled: props.disabled,
          invalid: Boolean(props.error),
          describedBy: props.error ? `${props.id}-error` : undefined,
          options: props.options,
          labels: relationLabels(c.t, props.label!),
          manager: {
            ...cataloguePicker[field.lookup],
            ...(field.lookup === 'partners' ? { listInput: { excludeIds: c.data.ownPartnerIds ?? [] } } : {}),
            requestQuery: c.data.requestQuery,
            // Keep the empty option for the variant. Its full catalogue is searched in the picker dialog.
            searchInDropdown: field.lookup !== 'variants',
          },
        },
      }),
    }
  })

const save: RecordCommand<Data> = {
  fn: 'purchase.saveSupplierInfo',
  available: (c) => c.data.save,
  issueField: (field) => (field === 'templateId' ? 'productTemplateId' : field),
  form: vendorPriceForm,
  input: (form, c) => ({
    id: c.creating ? c.data.draftId : c.id,
    ...vendorPriceFormInput((name) => form.get(name)),
  }),
  after: 'refresh',
}

export const vendorPricelistDefinition: RecordDefinition<Data> = {
  kind: 'purchase.vendorPrice',
  size: 'large',
  pageRuntime: () => createRecordPageRuntime({ kind: 'purchase.vendorPrice' }),
  labels: () => USER_RECORD_LABELS[lang()],
  context: {
    route: (id, creating) => {
      const record = creating ? 'new' : encodeURIComponent(id)
      return `/admin/purchase/vendor-price/${record}/context?lang=${lang()}`
    },
    query: ['company', 'branch'],
  },
  title: (c) =>
    c.t(c.creating ? 'purchase_backend.action.addVendorPrice' : 'purchase_backend.pricelists.record'),
  status: (c) => (
    <Inline
      items={[c.data.companyLabel, c.data.currency]
        .filter(Boolean)
        .map((value) => <Badge label={String(value)} tone="neutral" />)}
    />
  ),
  pageActions: (c) => (
    <ActionGroup
      actions={[
        <VendorPricelistHelp lang={c.data.lang} />,
        <RecordCloseTrigger>
          <Button label={c.t('recordModal.close')} variant="secondary" />
        </RecordCloseTrigger>,
        ...(c.data.save
          ? [
              <Button
                type="submit"
                form="purchase-vendor-price-form"
                label={c.t('recordModal.save')}
                variant="primary"
                disabled={c.busy}
              />,
            ]
          : []),
      ]}
    />
  ),
  body: (c) => (
    <Surface
      body={
        c.data.save ? (
          <RecordFieldForm
            id="purchase-vendor-price-form"
            columns={3}
            kind={c.kind}
            command={c.creating ? 'create' : 'save'}
            fields={values(c)}
          />
        ) : (
          <DescriptionList
            columns="auto"
            items={values(c).map((field) => ({
              id: field.name!,
              label: field.label!,
              value:
                field.options?.find((option) => option.value === field.value)?.label ??
                String(field.value || '—'),
            }))}
          />
        )
      }
    />
  ),
  commands: {
    create: { ...save, after: 'open' },
    save,
  },
}
export const vendorPricelistPage = createRecordPage(vendorPricelistDefinition, { path: vendorPricePath })
