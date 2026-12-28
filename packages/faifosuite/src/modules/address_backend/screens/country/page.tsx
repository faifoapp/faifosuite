import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import {
  emptyState,
  linkButton,
  ListPage,
  Notice,
  RecordActions,
  Section,
  shell,
  stack,
  type Frame,
} from '../../../../ui/page-kit.ts'
import { guidedFrame, listHelpDrawer } from '../../../user_backend/screens/list-help.tsx'
import { countryTitle } from '../../page-titles.ts'
import { countryGuide } from '../help-content.ts'
import type { CatalogRow, DivisionRow } from '../types.ts'
import { catalogFacts } from './components/catalog-facts.tsx'
import { divisionsTable } from './components/divisions-table.tsx'

export type CountryPageData = {
  catalog: CatalogRow
  /** The level shown: the children of `parentName`, or the first level without it. */
  divisions: DivisionRow[]
  parentName: string | null
  backHref: string
  installAction: string
  /** The message of an install that was refused. */
  error?: string
}

/** One country's administrative divisions, a level at a time. */
export const countryPageView = (_: Translator, frame: Frame, data: CountryPageData): TemplateResult => {
  const { catalog, divisions, parentName } = data
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const named = countryTitle(catalog.countryCode)
  const title = named ? _(named) : catalog.countryCode
  return shell(
    _,
    title,
    <>
      <ListPage
        variant="operational"
        frame={frame}
        title={title}
        headerActions={
          catalog.installed ? null : (
            <RecordActions
              action={data.installAction}
              actions={[
                { value: catalog.version, label: _('address_backend.action.install'), variant: 'primary' },
              ]}
            />
          )
        }
        actions={linkButton({
          label: _('address_backend.action.back'),
          href: data.backHref,
          variant: 'tertiary',
        })}
        body={stack([
          ...(data.error
            ? [<Notice title={_('address_backend.error.title')} message={_(data.error)} tone="danger" />]
            : []),
          <Section
            title={parentName ?? title}
            description={_(`address_backend.divisions.${parentName ? 'childrenHint' : 'rootHint'}`)}
            body={stack([
              catalogFacts(_, catalog),
              !catalog.installed
                ? emptyState(_('address_backend.notInstalled'), _('address_backend.notInstalledHint'))
                : divisions.length
                  ? divisionsTable(_, divisions)
                  : emptyState(
                      _('address_backend.divisions.empty'),
                      _('address_backend.divisions.emptyHint'),
                    ),
            ])}
          />,
        ])}
      />
      {listHelpDrawer('address-country-help', countryGuide[lang], lang)}
    </>,
    guidedFrame(frame, lang),
  )
}
