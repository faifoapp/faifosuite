import type { Translator } from '@faifoapp/ketjs'
import { Link } from 'faifo-design'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { collectionActions, LinkButton, ListPage, shell, type Frame } from '../../../../ui/page-kit.ts'
import { rowListIslands } from '../../../../ui/row-list-islands.ts'
import { guidedFrame, listHelpDrawer } from '../../../user_backend/screens/list-help.tsx'
import { identityGuide } from './help-content.ts'

export type IdentitiesPageData = {
  list: RowListProps
  createHref: string | null
  /** Set when the address shows one provider's or one person's links only. */
  narrowed: { label: string; clearHref: string } | null
}

/** Who signs in with which outside account, on the server and in a warm shell alike. */
export const identitiesPageView = (_: Translator, frame: Frame, data: IdentitiesPageData) => {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const islands = rowListIslands(data.list)
  return shell(
    _,
    _('oauth_backend.identities.title'),
    <>
      <ListPage
        variant="operational"
        frame={frame}
        title={_('oauth_backend.identities.title')}
        description={
          data.narrowed ? (
            <>
              {data.narrowed.label}{' '}
              <Link label={_('oauth_backend.identities.showAll')} href={data.narrowed.clearHref} />
            </>
          ) : undefined
        }
        headerActions={
          data.createHref ? (
            <LinkButton label={_('oauth_backend.identities.link')} href={data.createHref} variant="primary" />
          ) : undefined
        }
        actions={collectionActions(_, frame)}
        controls={islands.controls}
        body={islands.body}
        footer={islands.footer}
      />
      {listHelpDrawer('oauth-identities-help', identityGuide[lang], lang)}
    </>,
    guidedFrame(frame, lang),
  )
}
