import type { Row, Translator } from '@faifoapp/ketjs'
import { badge, dataTable, formatMoney, inline, stack } from '../../../../../ui/page-kit.ts'
import { label, rows, t, type Catalog } from '../fields.ts'

/** The conditions or the rewards of a program; a row opens its dialog. */
export const EntryTable = ({
  _,
  entity,
  program,
  catalog,
  href,
}: {
  _: Translator
  entity: 'rule' | 'reward'
  program: Row
  catalog: Catalog
  href: (id: string) => string
}) =>
  dataTable(_, {
    rows: rows(program[entity === 'rule' ? 'rules' : 'rewards']),
    id: (row) => String(row.id),
    rowHref: (row) => href(String(row.id)),
    rowLink: false,
    columns: [
      {
        key: 'description',
        label: t(_, entity),
        cell: (row) =>
          entity === 'reward'
            ? String(row.description)
            : stack(
                [
                  inline([`${label(_, 'minimumQuantity')}: ${String(row.minimumQuantity)}`]),
                  inline([
                    `${label(_, 'minimumAmount')}: ${formatMoney(_, row.minimumAmount, program.currency)} · ${_(`loyalty_backend.taxMode.${String(row.taxMode)}`)}`,
                  ]),
                ],
                'compact',
              ),
        priority: 'primary',
      },
      {
        key: 'scope',
        label: t(_, 'scope'),
        cell: (row) =>
          catalog.products
            .filter((product) => ((row.productIds as unknown[]) ?? []).includes(product.id))
            .map((product) => product.name)
            .join(', ') || t(_, 'all'),
      },
      {
        key: 'active',
        label: label(_, 'state'),
        cell: (row) => badge(t(_, row.active ? 'enabled' : 'disabled'), row.active ? 'positive' : 'neutral'),
      },
    ],
  })
