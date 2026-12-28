import type { Translator } from '@faifoapp/ketjs'
import { html, renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import { collectionActions, ListPage, shell, type Frame } from '../../../../ui/page-kit.ts'
import { rowListIslands } from '../../../../ui/row-list-islands.ts'
import { guidedFrame, listHelpDrawer } from '../../../user_backend/screens/list-help.tsx'
import { inboxGuide } from './help-content.ts'
import { markAllRead } from './mark-all.tsx'
import type { InboxPageData } from './types.ts'

/** The notification inbox, on the server and in a warm shell alike. */
export const inboxPageView = (_: Translator, frame: Frame, data: InboxPageData) => {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const islands = rowListIslands(data.list)
  return shell(
    _,
    _('mail_backend.inbox.title'),
    <>
      <ListPage
        variant="operational"
        frame={frame}
        title={_('mail_backend.inbox.title')}
        headerActions={
          data.markAll
            ? html`${trustedMarkup(renderIsland('mail.mark-all', markAllRead, data.markAll, { tag: 'div', key: [] }))}`
            : undefined
        }
        actions={collectionActions(_, frame)}
        controls={islands.controls}
        body={islands.body}
        footer={islands.footer}
      />
      {listHelpDrawer('mail-inbox-help', inboxGuide[lang], lang)}
    </>,
    guidedFrame(frame, lang),
  )
}
