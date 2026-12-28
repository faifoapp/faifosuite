import type { Translator } from '@faifoapp/ketjs'
import { Text } from 'faifo-design'
import type { ClientPageView } from '../../../../ui/client-page.ts'
import { linkButton, Notice, RecordScreen, Section, stack } from '../../../../ui/page-kit.ts'
import { hospitalityScopedHref } from '../scoped-href.ts'
import { setupForm } from '../setup-form.tsx'
import { LocationContents } from './components/contents.tsx'
import { LocationInformation } from './components/information.tsx'
import { LocationLifecycle } from './components/lifecycle.tsx'
import type { LocationPage } from './data.ts'

/** The module's words the browser needs to draw the page. */
export const LOCATION_WORDS = [
  'hospitality_core.building.',
  'hospitality_core.floor.',
  'hospitality_core.col.',
  'hospitality_core.value.',
  'hospitality_core.metric.rooms',
  'hospitality_core.room.metric.floors',
  'hospitality_core.room.field.',
  'hospitality_core.roomStatus.',
  'hospitality_core.action.cancel',
  'hospitality_core.feedback.invalid',
  'hospitality_core.propertyWorkbench.restoreHint',
]

/** What every part of the page draws with. */
export type LocationParts = {
  _: Translator
  /** The words of this kind of location. */
  t: (key: string) => string
  /** The page's own address. */
  url: URL
  /** A link that keeps the company, the branches and the language on screen. */
  href: (path: string, query: Record<string, string>) => string
  page: LocationPage
}

const locationNotice = ({ _, t, url, page }: LocationParts) => {
  if (page.errors.length)
    return (
      <Notice title={_('hospitality_core.feedback.invalid')} message={page.errors.join(' ')} tone="danger" />
    )
  const status = url.searchParams.get('status')
  return status === 'saved' || status === 'archived' || status === 'restored' ? (
    <Notice title={t(`feedback.${status}`)} message={t(`feedback.${status}Hint`)} tone="positive" />
  ) : null
}

/** A building or a floor: where it stands, its settings, what it holds and whether it is in use. */
export const locationPageView: ClientPageView<LocationPage> = (_, frame, page) => {
  const url = new URL(page.address, 'http://hospitality.local')
  const parts: LocationParts = {
    _,
    t: (key) => _(`hospitality_core.${page.kind}.${key}`),
    url,
    href: (path, query) =>
      hospitalityScopedHref(url, `${path}?${new URLSearchParams({ ...query, lang: page.locale })}`),
    page,
  }
  const { t, href } = parts
  return (
    <RecordScreen
      translator={_}
      title={page.name}
      frame={{ ...frame, chrome: null }}
      meta={<Text variant="bodySm">{`${page.code} · ${page.property.name}`}</Text>}
      actions={linkButton({
        label: t('action.back'),
        href: href(`/admin/hospitality/properties/${encodeURIComponent(page.property.id)}`, {
          section: 'structure',
        }),
        variant: 'tertiary',
        icon: 'chevron-left',
      })}
      body={stack([
        locationNotice(parts),
        <Section title={t('section.information')} body={<LocationInformation {...parts} />} />,
        <Section
          title={t('section.settings')}
          description={t('section.settingsHint')}
          body={setupForm(page.form)}
        />,
        <LocationContents {...parts} />,
        page.lifecycleKey ? <LocationLifecycle {...parts} requestKey={page.lifecycleKey} /> : null,
      ])}
    />
  )
}
