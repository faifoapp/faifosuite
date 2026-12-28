// The charges posted to the folio, voided and adjusted ones included.
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { ActionGroup, Badge, FaifoTable, LinkButton, Stack, Surface, Text } from 'faifo-design'
import { MANUAL_CHARGE_TYPES } from '../../../types.ts'
import { chargeReason } from '../../../records/charge-description.ts'
import {
  allowed,
  chargeName,
  label,
  money,
  shown,
  time,
  tr,
  url,
  type Context,
  type Page,
  type Row,
} from '../context.ts'
import { pagination, tableLabels } from './table.tsx'

export const chargeList = (c: Context, charges: Page): TemplateResult => (
  <Surface
    title={tr(c, 'folio.section.charges')}
    body={
      <Stack
        items={[
          <FaifoTable
            labels={tableLabels(c, tr(c, 'folio.section.charges'))}
            rows={charges.rows}
            id={(r) => String(r.id)}
            responsive="stack"
            columns={[
              {
                key: 'date',
                label: tr(c, 'folio.charge.occurredAt'),
                cell: (r) => time(c, r.occurredAt),
              },
              {
                key: 'description',
                label: tr(c, 'folio.charge.description'),
                cell: (r) => (
                  <Stack
                    gap="tight"
                    items={[
                      <Text>{chargeName(c, r)}</Text>,
                      (MANUAL_CHARGE_TYPES as readonly string[]).includes(String(r.type)) ? (
                        <Text variant="bodySm">{tr(c, `charge.${r.type}`)}</Text>
                      ) : null,
                      r.voidReason || r.adjustmentReason ? (
                        <Text variant="bodySm">
                          {label(c, 'reason')}: {chargeReason(c.t, shown(r.voidReason || r.adjustmentReason))}
                        </Text>
                      ) : null,
                    ]}
                  />
                ),
              },
              {
                key: 'quantity',
                label: tr(c, 'folio.charge.quantity'),
                cell: (r) => shown(r.quantity),
              },
              {
                key: 'unitPrice',
                label: tr(c, 'folio.charge.unitPrice'),
                cell: (r) => money(c, r.unitPrice),
              },
              { key: 'amount', label: label(c, 'amount'), cell: (r) => money(c, r.amount) },
              {
                key: 'state',
                label: label(c, 'state'),
                cell: (r) => <Badge label={tr(c, `chargeState.${r.state}`)} />,
              },
              ...(charges.rows.some(
                (r) =>
                  (allowed(c, 'void') && r.canVoid === true) ||
                  (allowed(c, 'adjust') && r.canAdjust === true),
              )
                ? [
                    {
                      key: 'actions',
                      label: label(c, 'actions'),
                      cell: (r: Row) => (
                        <ActionGroup
                          actions={['void', 'adjust'].map((action) =>
                            allowed(c, action) && r[action === 'void' ? 'canVoid' : 'canAdjust'] === true ? (
                              <LinkButton
                                label={label(c, action)}
                                href={url(c, { dialog: action, chargeId: String(r.id) })}
                              />
                            ) : null,
                          )}
                        />
                      ),
                    },
                  ]
                : []),
            ]}
          />,
          pagination(c, 'chargePage', charges),
        ]}
      />
    }
  />
)
