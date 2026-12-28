// The room board: every room of a property by floor, with the selected one beside them.
import { Inline, LinkButton, ListChrome, Notice, PeekLayout, RecordForm, Stack, Text } from 'faifo-design'
import type { ClientPageView } from '../../../../ui/client-page.ts'
import { fromMarkup, WorkspaceScreen } from '../../../../ui/page-kit.ts'
import { ROOM_STATUSES } from '../../types.ts'
import { roomDialog } from '../room-operations/dialogs.tsx'
import { pageUrl } from '../room-operations/work.ts'
import type { RoomBoardPageData } from './board.ts'
import { boardHref } from './board-href.ts'
import { roomFloors } from './components/room-floors.tsx'
import { roomPeek } from './components/room-peek.tsx'
import { roomSearch } from './components/room-search.tsx'

export const roomBoardView: ClientPageView<RoomBoardPageData> = (_, frame, data) => {
  const { board, address, pickers, scope, work, errors } = data
  const { query, priority, page, pages, total } = board
  const t = (key: string) => _(`hospitality_core.board.${key}`)
  const at = boardHref(address)
  const url = pageUrl(address)
  const state = query.state ?? 'all'
  const dialog = work ? roomDialog(_, work) : null
  return (
    <WorkspaceScreen
      translator={_}
      title={_('hospitality_core.screen.housekeepingRooms.title')}
      frame={frame}
      body={
        <Stack
          items={[
            // An open dialog says why itself; the room may no longer allow the one that was refused.
            errors.length && !dialog ? (
              <Notice
                tone="danger"
                title={_('hospitality_core.roomOperations.failed')}
                message={errors.join(' ')}
              />
            ) : null,
            <RecordForm
              action={url.pathname}
              method="get"
              columns={2}
              hidden={{ ...scope, q: query.q ?? '', state }}
              submitLabel={_('hospitality_core.action.apply')}
              submitVariant="secondary"
              fields={[
                {
                  id: 'board-property',
                  name: 'property',
                  label: _('hospitality_core.menu.properties'),
                  control: fromMarkup(pickers.property),
                },
                {
                  id: 'board-floor',
                  name: 'floor',
                  label: t('floor'),
                  control: fromMarkup(pickers.floor),
                },
              ]}
            />,
            <ListChrome
              query={roomSearch(_, address, query.q ?? '')}
              filtersLabel={t('filters')}
              filtersToggle={{ label: t('filters'), count: state === 'all' ? 0 : 1 }}
              facets={['all', 'priority', ...ROOM_STATUSES].map((facet) => ({
                id: facet,
                label: facet === 'priority' ? t('priority') : _(`hospitality_core.roomStatus.${facet}`),
                count: board.counts.state?.[facet] ?? 0,
                active: state === facet,
                href: at({ state: facet === 'all' ? null : facet, page: null, peek: null }),
              }))}
            />,
            priority?.count && priority.first && state !== 'priority' ? (
              <Notice
                tone="warning"
                title={_('hospitality_core.board.priorityTitle', { count: priority.count })}
                message={`${t('earliest')} ${priority.first.code} · ${priority.first.time}`}
                actions={
                  <LinkButton
                    label={t('showPriority')}
                    href={at({ state: 'priority', page: null, peek: null })}
                  />
                }
              />
            ) : null,
            <PeekLayout
              peekId="hospitality-room-peek"
              main={roomFloors(_, board, at)}
              peek={roomPeek(_, data, at)}
            />,
            <Inline
              items={[
                page > 1 ? (
                  <LinkButton label={t('previousPage')} href={at({ page: String(page - 1), peek: null })} />
                ) : null,
                <Text variant="bodySm">{`${page} / ${pages} · ${total} ${t(total === 1 ? 'room' : 'rooms')}`}</Text>,
                page < pages ? (
                  <LinkButton label={t('nextPage')} href={at({ page: String(page + 1), peek: null })} />
                ) : null,
              ]}
            />,
            dialog,
          ]}
        />
      }
    />
  )
}
