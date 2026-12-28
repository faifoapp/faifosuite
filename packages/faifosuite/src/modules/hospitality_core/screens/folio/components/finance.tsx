// The invoice, what was received and what is still owed, as the ledger has it.
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { DescriptionList, Notice, Stack, Surface, Text } from 'faifo-design'
import { bill, money, row, shown, type Context, type Row } from '../context.ts'
import { invoiceBlockers } from './blockers.tsx'

export const financeSummary = (c: Context, finance: Row): TemplateResult => (
  <Surface
    title={bill(c, 'title')}
    body={
      <Stack
        items={[
          <DescriptionList
            items={[
              {
                id: 'invoice',
                label: bill(c, 'invoice'),
                value: finance.moveName ? shown(finance.moveName) : bill(c, 'notInvoiced'),
              },
              {
                id: 'received',
                label: bill(c, 'received'),
                value: finance.balanceKnown === false ? '—' : money(c, finance.paid),
              },
              {
                id: 'balance',
                label: bill(c, 'balance'),
                value: finance.balanceKnown === false ? '—' : money(c, finance.balance),
              },
              { id: 'buyer', label: bill(c, 'buyer'), value: shown(row(finance.buyer).name) },
            ]}
          />,
          finance.balanceKnown === false ? (
            <Notice
              tone="warning"
              title={bill(c, 'unknownBalance')}
              message={bill(c, 'unknownBalanceHint')}
            />
          ) : null,
          !finance.moveId ? <Text>{bill(c, 'ledgerHint')}</Text> : null,
          invoiceBlockers(c),
        ]}
      />
    }
  />
)
