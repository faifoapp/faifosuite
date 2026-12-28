import type { Translator } from '@faifoapp/ketjs'
import {
  ActionGroup,
  Badge,
  Inline,
  LinkButton,
  Notice,
  Stack,
  Surface,
  TabbedView,
  Text,
} from 'faifo-design'
import type { ClientPageView } from '../../../../ui/client-page.ts'
import { RecordScreen } from '../../../../ui/page-kit.ts'
import { recordModalHref } from '../../../../ui/record-islands.tsx'
import { propertyContentView } from '../property-content/view.tsx'
import { hospitalityRecordBack, hospitalityScopedHref } from '../scoped-href.ts'
import { PropertyFeesSection } from './components/fees.tsx'
import { PropertyInformation } from './components/information.tsx'
import { propertyReadiness } from './components/readiness.tsx'
import { PropertyStructure } from './components/structure.tsx'
import { PROPERTY_SECTIONS, type PropertyPage } from './data.ts'
import { propertyHref } from './paths.ts'

/** The module's words the browser needs to draw the page. */
export const PROPERTY_WORDS = [
  'hospitality_core.propertyWorkbench.',
  'hospitality_core.gallery.',
  'hospitality_core.accommodation.',
  'hospitality_core.property.feedback.',
  'hospitality_core.property.field.timezone',
  'hospitality_core.catalogue.return',
  'hospitality_core.feedback.invalid',
  'hospitality_core.form.discardDraft',
  'hospitality_core.menu.',
  'hospitality_core.metric.rooms',
]

/** What every section of the page draws with. */
export type PropertyParts = {
  _: Translator
  /** The page's own words. */
  t: (key: string, params?: Record<string, string | number>) => string
  /** The page's own address. */
  url: URL
  /** The page with some of its address changed and no dialog open. */
  href: (changes?: Record<string, string>) => string
  /** A building, a floor or a fee in the record dialog over the page. */
  record: (kind: string, id?: string, extra?: Record<string, string>) => string
  /** Another page, in the company, branches and language on screen. */
  destination: (path: string) => string
  page: PropertyPage
}

const LIFECYCLE_TONE = { active: 'positive', setup: 'info', stopped: 'neutral' } as const

const propertyNotice = ({ _, url, page }: PropertyParts) => {
  if (page.errors.length)
    return (
      <Notice title={_('hospitality_core.feedback.invalid')} message={page.errors.join(' ')} tone="danger" />
    )
  const status = url.searchParams.get('status')
  return status === 'created' || status === 'saved' ? (
    <Notice
      title={_(`hospitality_core.property.feedback.${status}`)}
      message={_('hospitality_core.property.feedback.savedHint')}
      tone="positive"
    />
  ) : null
}

const propertySectionView = (parts: PropertyParts) => {
  const { section } = parts.page
  switch (section.kind) {
    case 'information':
      return <PropertyInformation {...parts} section={section} />
    case 'structure':
      return <PropertyStructure {...parts} section={section} />
    case 'fees':
      return <PropertyFeesSection {...parts} section={section} />
    case 'content':
      return propertyContentView(parts._, section.content)
  }
}

/** A property: its profile, buildings and floors, fees and content, beside what it still needs to sell. */
export const propertyPageView: ClientPageView<PropertyPage> = (_, frame, page) => {
  const { property } = page
  const url = new URL(page.address, 'http://hospitality.local')
  const href: PropertyParts['href'] = (changes) => propertyHref(url, changes)
  const parts: PropertyParts = {
    _,
    t: (key, params) => _(`hospitality_core.propertyWorkbench.${key}`, params),
    url,
    href,
    record: (kind, id = 'new', extra = {}) =>
      recordModalHref(href({ property: property.id, ...extra }), { kind: `hospitality.${kind}`, id }),
    destination: (path) => hospitalityScopedHref(url, path),
    page,
  }
  const { t } = parts
  const notice = propertyNotice(parts)
  return (
    <RecordScreen
      translator={_}
      title={property.name}
      meta={
        <Inline
          items={[
            <Badge label={t(`lifecycle.${property.lifecycle}`)} tone={LIFECYCLE_TONE[property.lifecycle]} />,
            <Text variant="bodySm" tone="muted">
              {[property.code, _(`hospitality_core.accommodation.${property.accommodationType}`), page.branch]
                .filter(Boolean)
                .join(' · ')}
            </Text>,
          ]}
        />
      }
      actions={
        <ActionGroup
          actions={[
            <LinkButton
              label={_('hospitality_core.catalogue.return')}
              href={hospitalityRecordBack(url.href, parts.destination('/admin/hospitality/properties'))}
            />,
          ]}
        />
      }
      frame={frame}
      aside={propertyReadiness(_, page)}
      asideLabel={t('overview')}
      body={
        <Stack
          items={[
            notice ? <Surface body={notice} /> : null,
            <Surface
              body={
                <TabbedView
                  id="property-workbench"
                  label={t('sections')}
                  scroll="page"
                  items={PROPERTY_SECTIONS.map((id) => ({
                    id,
                    label: t(id),
                    href: href({ section: id }),
                    active: id === page.section.kind,
                  }))}
                  body={propertySectionView(parts)}
                />
              }
            />,
            page.history.length ? (
              <Surface
                title={t('history')}
                body={
                  <Stack
                    divided
                    items={page.history.map((change) => <Text variant="bodySm">{change}</Text>)}
                  />
                }
              />
            ) : null,
          ]}
        />
      }
    />
  )
}
