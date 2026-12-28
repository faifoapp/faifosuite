import type { Translator } from '@faifoapp/ketjs'
import { RecordForm, stack, Surface, type FormField } from '../../../../../ui/page-kit.ts'
import { field, label, t } from '../fields.ts'
import type { ProgramPageData } from '../page.tsx'
import { note } from '../record-frame.tsx'
import { PreviewResult } from './preview-result.tsx'

/** Tries the saved program on an order that is never created. */
export const Simulator = ({
  _,
  data,
  hidden,
}: {
  _: Translator
  data: ProgramPageData
  hidden: Record<string, string>
}) => {
  const { catalog, errors, preview, program, submitted } = data
  const fields: FormField[] = [
    ...[0, 1, 2, 3, 4].flatMap((index) => [
      {
        name: `product${index}`,
        label: `${t(_, 'line')} ${index + 1}`,
        type: 'select' as const,
        value: submitted[`product${index}`] ?? '',
        options: [
          { value: '', label: t(_, 'noProduct') },
          ...catalog.products.map((row) => ({ value: String(row.id), label: String(row.name) })),
        ],
      },
      {
        name: `quantity${index}`,
        label: label(_, 'quantity'),
        type: 'decimal' as const,
        numberLocale: 'inherit',
        value: submitted[`quantity${index}`] ?? '1',
      },
      {
        name: `price${index}`,
        label: t(_, 'untaxedPrice'),
        type: 'decimal' as const,
        numberLocale: 'inherit',
        value: submitted[`price${index}`] ?? '',
      },
      {
        name: `total${index}`,
        label: t(_, 'taxedPrice'),
        type: 'decimal' as const,
        numberLocale: 'inherit',
        value: submitted[`total${index}`] ?? '',
      },
    ]),
    {
      name: 'partnerId',
      label: label(_, 'partnerId'),
      type: 'select',
      value: submitted.partnerId ?? '',
      options: [
        { value: '', label: t(_, 'guest') },
        ...catalog.partners.map((row) => ({ value: String(row.id), label: String(row.name) })),
      ],
    },
    ...(program.programType === 'loyalty'
      ? [field(_, submitted, 'availablePoints', '', 'decimal', t(_, 'balancePreview'))]
      : []),
    field(_, submitted, 'shipping', '', 'decimal'),
    field(_, submitted, 'date', new Date().toISOString().slice(0, 10), 'date'),
    {
      name: 'channel',
      label: label(_, 'channel'),
      type: 'select',
      value: submitted.channel ?? 'sale',
      options: ['sale', 'pos'].map((value) => ({ value, label: value === 'sale' ? 'Sales' : 'POS' })),
    },
    {
      name: 'pricelistId',
      label: label(_, 'pricelistIds'),
      type: 'select',
      value: submitted.pricelistId ?? '',
      options: [
        { value: '', label: t(_, 'none') },
        ...catalog.pricelists.map((row) => ({ value: String(row.id), label: String(row.name) })),
      ],
    },
    {
      name: 'warehouseId',
      label: label(_, 'warehouseId'),
      type: 'select',
      value: submitted.warehouseId ?? '',
      options: [
        { value: '', label: t(_, 'allWarehouses') },
        ...catalog.warehouses.map((row) => ({ value: String(row.id), label: String(row.name) })),
      ],
    },
    field(_, submitted, 'code'),
  ]
  return stack([
    note(_, 'preview'),
    <Surface
      body={
        <RecordForm
          action={data.action}
          fields={[
            ...fields.filter(
              (field) =>
                !/^(product|quantity|price|total)[1-4]$/.test(field.name) &&
                !['date', 'channel', 'pricelistId', 'warehouseId', 'code'].includes(field.name),
            ),
            {
              name: 'moreLines',
              label: t(_, 'moreLines'),
              fields: fields.filter((field) => /^(product|quantity|price|total)[1-4]$/.test(field.name)),
              open: [1, 2, 3, 4].some((index) => Boolean(submitted[`product${index}`])),
            },
            {
              name: 'advanced',
              label: t(_, 'advanced'),
              fields: fields.filter((field) =>
                ['date', 'channel', 'pricelistId', 'warehouseId', 'code'].includes(field.name),
              ),
            },
          ]}
          hidden={hidden}
          errors={errors}
          submit={t(_, 'calculate')}
          submitVariant="primary"
        />
      }
    />,
    ...(preview ? [<PreviewResult _={_} program={program} preview={preview} />] : []),
  ])
}
