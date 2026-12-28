import type { Translator } from '@faifoapp/ketjs'
import { EmptyState, NavList, Notice, Stack, Surface, Text } from 'faifo-design'
import { shell, WorkspacePage, type Frame } from '../../../../ui/page-kit.ts'
import { guidedFrame, listHelpDrawer } from '../../../user_backend/screens/list-help.tsx'
import { searchGuide } from './help-content.ts'
import type { SearchPageData, SearchSection } from './read.ts'

const result = (_: Translator, { id, items, failed }: SearchSection) => {
  const title = _(`backend.globalSearch.${id}`)
  return (
    <Surface
      title={title}
      body={
        items.length ? (
          <NavList label={title} items={items} />
        ) : failed ? (
          <Notice tone="danger" title={_('backend.globalSearch.failed')} message="" />
        ) : (
          <Text tone="muted">{_('backend.globalSearch.empty')}</Text>
        )
      }
    />
  )
}

/** Menus, products and partners that match, on the server and in a warm shell alike. */
export const searchPageView = (_: Translator, frame: Frame, { query, sections }: SearchPageData) => {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const title = _('backend.globalSearch.label')
  const found = sections.some(({ items, failed }) => items.length || failed)
  return shell(
    _,
    title,
    <>
      <WorkspacePage
        variant="operational"
        layout="flow"
        context={null}
        title={title}
        meta={query ? _('backend.globalSearch.for', { query }) : undefined}
        body={
          found ? (
            <Stack items={sections.map((section) => result(_, section))} />
          ) : (
            <EmptyState
              title={query ? _('backend.globalSearch.empty') : title}
              message={_(query ? 'backend.globalSearch.emptyHint' : 'backend.globalSearch.hint')}
            />
          )
        }
      />
      {listHelpDrawer('backend-search-help', searchGuide[lang], lang)}
    </>,
    { ...guidedFrame(frame, lang), globalSearchQuery: query },
  )
}
