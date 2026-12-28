import type { Translator } from '@faifoapp/ketjs'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import type { TableSelection } from '../../../../ui/index.ts'
import {
  collectionActions,
  collectionSelection,
  LinkButton,
  ListPage,
  shell,
  type Frame,
} from '../../../../ui/page-kit.ts'
import { rowListIslands } from '../../../../ui/row-list-islands.ts'
import { withHelp } from '../../help-frame.ts'
import { PartnerListHelp } from './help.tsx'

export type PartnersPageData = {
  list: RowListProps
  /** Where a new partner is made; null when the reader may not. */
  createHref: string | null
  selection: TableSelection | null
}

/** The directory's document: the title and Create, then the islands that read the rest. */
export const partnersScreen = (_: Translator, frame: Frame, data: PartnersPageData) => {
  const islands = rowListIslands(data.list)
  return shell(
    _,
    _('partner_backend.screen.title'),
    <>
      <ListPage
        variant="operational"
        frame={frame}
        title={_('partner_backend.screen.title')}
        actions={collectionActions(_, frame)}
        headerActions={
          data.createHref ? (
            <LinkButton label={_('partner_backend.action.create')} href={data.createHref} variant="primary" />
          ) : null
        }
        controls={islands.controls}
        selection={collectionSelection(_, frame, data.selection)}
        body={islands.body}
        footer={islands.footer}
      />
      <PartnerListHelp lang={_.locale === 'en' ? 'en' : 'vi'} />
    </>,
    { ...frame, chrome: null, topbar: false, ...withHelp(_, frame) },
  )
}
