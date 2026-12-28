import type { Translator } from '@faifoapp/ketjs'
import { html, renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import { WorkspacePage, linkButton, shell, type Frame } from '../../../../ui/page-kit.ts'
import { HELP } from '../../../product_backend/screens/help-words.ts'
import { OverviewHelp } from './components/help.tsx'
import { overviewIsland } from './view.tsx'
import { OVERVIEW_ISLAND, OVERVIEW_READ_PATH } from './paths.ts'
import type { OverviewProps } from './types.ts'
import { copyScope } from '../../../../ui/scope.ts'

/**
 * The server document of the overview: the frame, the title, the create action and the guide. The
 * figures are not here: the island reads them for this address.
 */
export function overviewShell(_: Translator, frame: Frame, url: URL, createHref: string | null) {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const source = new URL(OVERVIEW_READ_PATH, url)
  copyScope(url, source)
  const props: OverviewProps = {
    key: `overview:${url.pathname}${url.search}`,
    lang,
    source: `${source.pathname}${source.search}`,
    href: `${url.pathname}${url.search}`,
    labels: {
      loading: _('backend.relation.loading'),
      loadError: _('backend.collection.failed'),
      offline: _('backend.collection.offline'),
      denied: _('backend.collection.deniedTitle'),
      retry: _('backend.collection.retry'),
    },
  }
  const body = html`${trustedMarkup(renderIsland(OVERVIEW_ISLAND, overviewIsland, props, { tag: 'div', key: ['key'] }))}`
  return shell(
    _,
    _('sale_backend.dashboard.title'),
    <>
      <WorkspacePage
        variant="operational"
        frame={frame}
        title={_('sale_backend.dashboard.title')}
        actions={
          createHref
            ? linkButton({ label: _('sale_backend.action.create'), href: createHref, variant: 'primary' })
            : undefined
        }
        body={body}
      />
      <OverviewHelp lang={lang} />
    </>,
    {
      ...frame,
      topbar: false,
      ...(frame.applications
        ? { applications: { ...frame.applications, helpLabel: HELP[lang].trigger } }
        : {}),
    },
  )
}

export const overviewPageView = (
  _: Translator,
  frame: Frame,
  { href, createHref }: { href: string; createHref: string | null },
) => overviewShell(_, frame, new URL(href), createHref)
