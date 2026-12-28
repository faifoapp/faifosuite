import type { Translator } from '@faifoapp/ketjs'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { rowListLabels } from '../../../../ui/row-list-labels.ts'
import { leaveColumns } from './components/columns.ts'
import { LEAVE_KIND, LEAVES_MARKER } from './paths.ts'

export const LEAVE_BAR = 'hr-leave-filter'

/** The leave approvals list, for the page and for the frame shown before it answers. */
export const leaveListProps = (
  _: Translator,
  options: Pick<RowListProps, 'href' | 'read' | 'controls'>,
): RowListProps => ({
  ...options,
  marker: LEAVES_MARKER,
  lang: _.locale === 'en' ? 'en' : 'vi',
  columns: leaveColumns(_),
  labels: rowListLabels(_, {
    empty: _('hr_backend.empty.leaves'),
    emptyHint: _('hr_backend.empty.leavesHint'),
    announce: _('hr_backend.leaves.announce'),
    announceNone: _('hr_backend.empty.leaves'),
  }),
  open: { kind: 'record', record: LEAVE_KIND },
  chooseColumns: true,
})
