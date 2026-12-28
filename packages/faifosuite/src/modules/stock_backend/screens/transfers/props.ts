import type { Translator } from '@faifoapp/ketjs'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { rowListLabels } from '../../../backend/row-list-islands.ts'
import type { RowListAnswer } from '../../../backend/row-list-read.ts'
import { selectionLabel, stateTone, transferListColumns } from './page.tsx'
import { SCOPE_KEYS } from '../../../../ui/scope.ts'

/** What the transfer list's islands start from: its columns, words and first rows. */
export const transferListProps = (
  _: Translator,
  initial: RowListAnswer,
  read: string,
  path: string,
  bulk: boolean,
): RowListProps => ({
  href: initial.href,
  read,
  initial,
  marker: 'stock-transfer-list',
  lang: _.locale,
  rowLinkReadyAttribute: 'data-stock-transfer-workspace-ready',
  columns: transferListColumns(_).map(({ cell: _cell, key, ...column }) => ({
    ...column,
    key,
    ...(['name', 'scheduledDate', 'state'].includes(key) ? { sortKey: key } : {}),
    format:
      key === 'state'
        ? {
            kind: 'status',
            field: 'state',
            tones: Object.fromEntries(
              ['draft', 'waiting', 'assigned', 'done', 'cancel'].map((state) => [
                state,
                { label: selectionLabel(_, 'state', state), tone: stateTone(state) },
              ]),
            ),
          }
        : key === 'priority'
          ? {
              kind: 'status',
              field: 'priorityLabel',
              tones: { marked: { label: _('stock_backend.transfer.priority'), tone: 'warning' } },
            }
          : { kind: 'text', field: key === 'scheduledDate' ? 'scheduledLabel' : key },
  })),
  labels: rowListLabels(_, {
    empty: _('stock_backend.transfer.list.empty'),
    emptyHint: _('stock_backend.transfer.list.emptyHint'),
    announce: _.locale === 'en' ? '{from}–{to} of {total} records' : '{from}–{to} / {total} chứng từ',
    announceNone: _('stock_backend.transfer.list.empty'),
  }),
  controls: { kind: 'bar', config: initial.search! },
  open: { kind: 'page', path },
  pin: [...SCOPE_KEYS, 'preset'],
  ...(bulk ? { selection: { formId: 'stock-transfer-bulk' } } : {}),
})
