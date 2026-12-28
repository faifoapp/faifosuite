import type { Translator } from '@faifoapp/ketjs'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { rowListLabels } from '../../../../ui/row-list-labels.ts'
import { providerColumns } from './components/columns.ts'
import { PROVIDERS_MARKER, PROVIDER_KIND } from './paths.ts'

export const PROVIDER_BAR = 'oauth-provider-filter'

/** The sign-in providers list, for the page and for the frame shown before it answers. */
export const providerListProps = (
  _: Translator,
  options: Pick<RowListProps, 'href' | 'read' | 'controls' | 'createHref'>,
): RowListProps => ({
  ...options,
  marker: PROVIDERS_MARKER,
  lang: _.locale === 'en' ? 'en' : 'vi',
  columns: providerColumns(_),
  labels: rowListLabels(_, {
    empty: _('oauth_backend.providers.empty'),
    emptyHint: _('oauth_backend.providers.emptyHint'),
    announce: _('oauth_backend.providers.announce'),
    announceNone: _('oauth_backend.providers.empty'),
    ...(options.createHref ? { create: _('oauth_backend.providers.create') } : {}),
  }),
  open: { kind: 'record', record: PROVIDER_KIND },
  chooseColumns: true,
})
