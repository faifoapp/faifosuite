import type { Translator } from '@faifoapp/ketjs'
import { badge, dataTable, linkButton } from '../../../../../ui/page-kit.ts'
import type { DivisionRow } from '../../types.ts'

/** The divisions of one level; each name opens the level below it. */
export const divisionsTable = (_: Translator, rows: DivisionRow[]) =>
  dataTable(_, {
    rows,
    id: (row) => row.id,
    columns: [
      {
        key: 'name',
        label: _('address_backend.field.name'),
        priority: 'primary',
        cell: (row) => linkButton({ label: row.officialName, href: row.href, variant: 'tertiary' }),
      },
      {
        key: 'code',
        label: _('address_backend.field.code'),
        priority: 'tertiary',
        cell: (row) => row.code,
      },
      {
        key: 'kind',
        label: _('address_backend.field.kind'),
        kind: 'status',
        priority: 'tertiary',
        cell: (row) => badge(_(`address.kind.${row.kind}`), 'neutral'),
      },
    ],
  })
