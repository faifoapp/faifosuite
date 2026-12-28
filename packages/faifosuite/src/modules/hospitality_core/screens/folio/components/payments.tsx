// The money received against the folio.
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { FaifoTable, Stack, Surface } from 'faifo-design'
import { bill, label, money, shown, time, type Context, type Page, type Row } from '../context.ts'
import { pagination, tableLabels } from './table.tsx'

export const paymentList = (c: Context, finance: Row): TemplateResult => (
  <Surface
    title={label(c, 'payments')}
    body={
      <Stack
        items={[
          <FaifoTable
            labels={tableLabels(c, label(c, 'payments'))}
            rows={(finance.payments as Page).rows}
            id={(r) => String(r.id)}
            responsive="stack"
            columns={[
              { key: 'date', label: bill(c, 'date'), cell: (r) => time(c, r.date) },
              { key: 'kind', label: bill(c, 'kind'), cell: (r) => bill(c, String(r.kind)) },
              { key: 'journal', label: bill(c, 'journal'), cell: (r) => shown(r.journal) },
              { key: 'amount', label: bill(c, 'amount'), cell: (r) => money(c, r.amount) },
              { key: 'reference', label: bill(c, 'reference'), cell: (r) => shown(r.reference) },
              {
                key: 'state',
                label: bill(c, 'state'),
                cell: (r) => bill(c, r.active === false ? 'released' : r.posted ? 'posted' : 'notPosted'),
              },
            ]}
          />,
          pagination(c, 'paymentPage', finance.payments as Page),
        ]}
      />
    }
  />
)
