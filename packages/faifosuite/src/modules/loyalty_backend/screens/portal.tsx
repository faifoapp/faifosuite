import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import {
  CardGrid,
  code,
  ContentCard,
  dataTable,
  Metric,
  Section,
  stack,
  WorkspaceScreen,
  type Frame,
} from '../../../ui/page-kit.ts'
import { empty, ledgerTable, type AnyRow } from './shared.tsx'

/** The signed-in customer's own points. It is a self-service page, so the server alone draws it. */
export const portalScreen = (_: Translator, frame: Frame, summary: AnyRow): TemplateResult => {
  const membership = (summary.membership as AnyRow | null) ?? null
  const wallets = (summary.wallets as AnyRow[] | undefined) ?? []
  const ledger = (summary.ledger as AnyRow[] | undefined) ?? []
  return (
    <WorkspaceScreen
      translator={_}
      title={_('loyalty_backend.portal.title')}
      frame={frame}
      body={stack([
        ...(membership
          ? [
              <CardGrid
                items={[
                  {
                    id: 'tier',
                    title: _('loyalty_backend.field.tier'),
                    value: String(membership.tierName ?? '—'),
                  },
                  {
                    id: 'points',
                    title: _('loyalty_backend.field.points'),
                    value: String(membership.points),
                  },
                  {
                    id: 'spend',
                    title: _('loyalty_backend.field.rollingSpend'),
                    value: String(membership.rollingSpend),
                  },
                ]}
                id={(item) => item.id}
                card={(item) => (
                  <ContentCard title={item.title} body={<Metric label={item.title} value={item.value} />} />
                )}
              />,
            ]
          : []),
        <Section
          title={_('loyalty_backend.portal.wallets')}
          body={
            wallets.length
              ? dataTable(_, {
                  rows: wallets,
                  id: (row) => String(row.id),
                  columns: [
                    {
                      key: 'program',
                      label: _('loyalty_backend.field.program'),
                      cell: (row) => String(row.programName),
                      priority: 'primary',
                    },
                    {
                      key: 'code',
                      label: _('loyalty_backend.field.code'),
                      cell: (row) => code(String(row.code)),
                    },
                    {
                      key: 'balance',
                      label: _('loyalty_backend.field.balance'),
                      cell: (row) => String(row.balance),
                      align: 'end',
                    },
                    {
                      key: 'available',
                      label: _('loyalty_backend.field.available'),
                      cell: (row) => String(row.available),
                      align: 'end',
                    },
                    {
                      key: 'expiry',
                      label: _('loyalty_backend.field.expiresAt'),
                      cell: (row) => String(row.expiresAt ?? '—'),
                      kind: 'date',
                    },
                  ],
                })
              : empty(_)
          }
        />,
        <Section
          title={_('loyalty_backend.portal.history')}
          body={ledger.length ? ledgerTable(_, ledger, { admin: false }) : empty(_)}
        />,
      ])}
    />
  )
}
