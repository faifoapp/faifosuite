import type { Translator } from '@faifoapp/ketjs'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { rowListLabels } from '../../../../ui/row-list-labels.ts'
import { identityColumns } from './components/columns.ts'
import { IDENTITIES_MARKER, IDENTITIES_PIN, IDENTITY_KIND } from './paths.ts'

export const IDENTITY_BAR = 'oauth-identity-filter'

/** The outside identities list, for the page and for the frame shown before it answers. */
export const identityListProps = (
  _: Translator,
  options: Pick<RowListProps, 'href' | 'read' | 'controls' | 'createHref'>,
): RowListProps => ({
  ...options,
  marker: IDENTITIES_MARKER,
  lang: _.locale === 'en' ? 'en' : 'vi',
  columns: identityColumns(_),
  labels: rowListLabels(_, {
    empty: _('oauth_backend.identities.empty'),
    emptyHint: _('oauth_backend.identities.emptyHint'),
    announce: _('oauth_backend.identities.announce'),
    announceNone: _('oauth_backend.identities.empty'),
    ...(options.createHref ? { create: _('oauth_backend.identities.link') } : {}),
  }),
  open: { kind: 'record', record: IDENTITY_KIND },
  chooseColumns: true,
  pin: IDENTITIES_PIN,
})
