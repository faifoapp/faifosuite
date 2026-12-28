import { DescriptionList, Stack, Surface } from 'faifo-design'
import type { Option, Context } from '../shared.ts'
import { t, money } from '../shared.ts'

const label = (options: Option[], id: unknown) => options.find((row) => row.value === id)?.label ?? ''

export function summary(c: Context) {
  const r = c.data.record
  const item = (id: string, value: unknown) =>
    value == null || value === '' ? null : { id, label: t(c, id), value: String(value) }
  const document =
    r.document === 'none' && r.noInvoice
      ? t(c, `noInvoice_${String(r.noInvoice)}`)
      : t(c, `document_${String(r.document)}`)
  return (
    <Stack
      items={[
        <Surface
          title={t(c, 'details')}
          body={
            <DescriptionList
              items={[
                item(
                  'date',
                  String(r.date ?? '')
                    .split('-')
                    .reverse()
                    .join('/'),
                ),
                item('branchId', r.branch),
                item('categoryId', r.category),
                item('ref', r.ref),
                item('amount', money(c, r.amount)),
                Number(r.vatAmount ?? 0) ? item('vatAmount', money(c, r.vatAmount)) : null,
                item('total', money(c, r.total)),
                item('note', r.note),
              ].filter((entry): entry is { id: string; label: string; value: string } => entry !== null)}
            />
          }
        />,
        <Surface
          title={t(c, 'payment')}
          body={
            <DescriptionList
              items={[
                item('source', t(c, `source_${String(r.source)}`)),
                r.source === 'bank'
                  ? item('bankAccountId', label(c.data.choices.bankAccounts, r.bankAccountId))
                  : null,
                r.employeePartnerId
                  ? item('employeePartnerId', label(c.data.choices.employees, r.employeePartnerId))
                  : null,
                item('document', document),
                item('invoiceNumber', r.invoiceNumber),
                item('sellerName', r.sellerName),
                item('sellerIdNumber', r.sellerIdNumber),
                item('sellerAddress', r.sellerAddress),
                item('sellerTaxCode', r.sellerTaxCode),
              ].filter((entry): entry is { id: string; label: string; value: string } => entry !== null)}
            />
          }
        />,
        <Surface
          title={t(c, 'history')}
          body={
            <DescriptionList
              items={[
                item('createdBy', r.createdByName),
                item('approvedBy', r.approvedByName),
                item('postedBy', r.postedByName),
                item('reason', r.reason),
              ].filter((entry): entry is { id: string; label: string; value: string } => entry !== null)}
            />
          }
        />,
      ]}
    />
  )
}
