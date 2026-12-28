import type { Translator } from '@faifoapp/ketjs'
import { EmptyState } from 'faifo-design'
import {
  CardGrid,
  LinkButton,
  ListPage,
  Metric,
  Section,
  WorkspacePage,
  collectionTable,
  shell,
  stack,
} from '../../../../ui/page-kit.ts'
import type { Frame } from '../../../../ui/page-kit.ts'
import { DeliveryHelp } from '../delivery/components/help.tsx'
import { deliveryLock } from '../delivery/shared.ts'
import { guideFrame, guideLang } from '../page-view.tsx'

const COUNTS = ['toHandOver', 'shipping', 'failed', 'toSettle'] as const
const CASH = ['codShipping', 'codHeld'] as const

export type DeliveryOverviewCarrier = Record<(typeof COUNTS)[number] | (typeof CASH)[number], string> & {
  id: string
  name: string
}
export type DeliveryOverviewData = {
  tiles: Array<{ id: string; value: string; href: string }>
  carriers: DeliveryOverviewCarrier[]
  dispatchHref: string
  shipmentsHref: string
  /** Null for a reader who may not list carrier statements. */
  statementsHref: string | null
}

/**
 * K48: the delivery overview, by carrier — what waits to be handed over, is on its way, failed or is not
 * on a statement, the cash on parcels under way and the cash each carrier holds. `null` is the page of a
 * reader who may not read it.
 */
export const deliveryOverviewPageView = (
  _: Translator,
  frame: Frame,
  { overview }: { overview: DeliveryOverviewData | null },
) => {
  const w = (key: string) => _(`stock_backend.overview.delivery.${key}`)
  const lock = deliveryLock('shipment')
  return shell(
    _,
    w('title'),
    <>
      {overview ? (
        <WorkspacePage
          variant="operational"
          frame={frame}
          title={w('title')}
          actions={
            <>
              <LinkButton label={w('openDispatch')} href={overview.dispatchHref} variant="secondary" />
              <LinkButton label={w('openShipments')} href={overview.shipmentsHref} variant="secondary" />
              {overview.statementsHref ? (
                <LinkButton label={w('openStatements')} href={overview.statementsHref} variant="secondary" />
              ) : null}
            </>
          }
          body={stack([
            <CardGrid
              items={overview.tiles}
              id={(item) => item.id}
              card={(item) => (
                <Metric
                  label={w(item.id)}
                  value={item.value}
                  href={item.href}
                  {...(item.id.startsWith('cod') ? { tone: 'money' } : {})}
                />
              )}
            />,
            <Section
              title={w('carriers')}
              body={
                overview.carriers.length ? (
                  collectionTable(_, {
                    rows: overview.carriers,
                    id: (row) => row.id,
                    rowHref: () => overview.shipmentsHref,
                    columns: [
                      {
                        key: 'name',
                        label: _('stock_backend.delivery.carrier'),
                        priority: 'primary',
                        cell: (row) => row.name,
                      },
                      ...COUNTS.map((key) => ({
                        key,
                        label: w(key),
                        kind: 'number' as const,
                        align: 'end' as const,
                        cell: (row: DeliveryOverviewCarrier) => row[key],
                      })),
                      ...CASH.map((key) => ({
                        key,
                        label: w(key),
                        kind: 'currency' as const,
                        align: 'end' as const,
                        cell: (row: DeliveryOverviewCarrier) => row[key],
                      })),
                    ],
                  })
                ) : (
                  <EmptyState title={w('empty')} message={w('emptyHint')} />
                )
              }
            />,
          ])}
        />
      ) : (
        <ListPage
          variant="operational"
          frame={{ ...frame, chrome: {} }}
          context={null}
          title={w('title')}
          body={<EmptyState visual="locked" title={_(lock.title)} message={_(lock.message)} />}
        />
      )}
      <DeliveryHelp lang={guideLang(_)} screen="overview" />
    </>,
    guideFrame(_, frame, 'stock_backend.delivery.help'),
  )
}
