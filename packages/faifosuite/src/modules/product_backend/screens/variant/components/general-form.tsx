import { recordIsland } from '../../../../../ui/client/record-runtime.tsx'
import { Field, FormGrid, Section, Surface, type FieldProps } from 'faifo-design'
import { RecordFieldForm } from '../../../../../ui/client/record-form.tsx'
import type { RecordContext } from '../../../../../ui/client/record-runtime.tsx'
import { plainDecimal } from '../../../../../ui/number-format.ts'
import type { VariantPageData } from '../types.ts'

export const VARIANT_FORM = 'product-variant-form'

export const VariantGeneralForm = ({ context }: { context: RecordContext<VariantPageData> }) => {
  const { record, unitPicker } = context.data
  const unit = record.uoms?.[0]
  const field = (name: string, value: string, type?: FieldProps['type']): FieldProps => ({
    id: `${VARIANT_FORM}-${name}`,
    name,
    label: context.t(`product_backend.field.${name === 'uomId' ? 'uom' : name}`),
    value: context.draft(name, value),
    type,
    // Typed in the reader's marks: "28.600" is 28600 in Vietnamese.
    ...(type === 'decimal' ? { numberLocale: context.data.lang, align: 'end' as const } : {}),
    error: context.fieldError(name),
  })
  const fields = [
    field('defaultCode', record.defaultCode ?? ''),
    field('barcode', record.barcode ?? ''),
    field('weight', plainDecimal(record.weight ?? 0), 'decimal'),
    field('volume', plainDecimal(record.volume ?? 0), 'decimal'),
  ]
  if ('cost' in record)
    fields.push(field('standardPrice', plainDecimal(record.cost?.standardPrice ?? 0), 'decimal'))
  fields.push(
    {
      ...field('uomId', unit?.uomId ?? '', 'select'),
      control: recordIsland('backend.relation-select', {
        id: `variant-uom:${record.id}`,
        config: { ...unitPicker, value: context.draft('uomId', unit?.uomId ?? '') },
      }),
    },
    field('uomBarcode', unit?.barcode ?? ''),
  )
  return (
    <Section
      title={context.t('product_backend.tabs.general')}
      body={
        <Surface
          body={
            <RecordFieldForm
              id={VARIANT_FORM}
              kind={context.kind}
              command="save"
              fields={[]}
              body={<FormGrid columns={2} items={fields.map((props) => <Field {...props} />)} />}
            />
          }
        />
      }
    />
  )
}
