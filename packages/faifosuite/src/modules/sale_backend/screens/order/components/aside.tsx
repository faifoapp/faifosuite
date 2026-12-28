// The page's rail: the delivery plan (P51), the production orders it opened, then its
// conversation and activities. A new order has no rail.

import { DescriptionList, Stack, Surface } from 'faifo-design'
import { recordIsland } from '../../../../../ui/client/record-runtime.tsx'
import { textLines } from '../../../../../ui/text-lines.tsx'
import { productionsCard } from './productions-card.tsx'
import { t } from '../shared.tsx'
import type { Context } from '../shared.tsx'
import type { Row } from '../types.ts'

const DELIVERY_KEYS = ['commitmentDate', 'expectedDate', 'shippingPolicy', 'cardMessage', 'ribbonText']

export const aside = (c: Context) =>
  c.creating ? undefined : (
    <Stack
      items={[
        <Surface
          title={t(c, 'delivery.dates')}
          body={
            <DescriptionList
              items={DELIVERY_KEYS.map((key) => ({
                id: key,
                label: t(c, `field.${key}`),
                value: textLines(
                  (c.data.record.display as Row | undefined)?.[key] ?? c.data.record[key] ?? '—',
                ),
              }))}
            />
          }
        />,
        ...(c.data.productions?.length || c.data.productionGaps?.length ? [productionsCard(c)] : []),
        ...(c.data.collaboration?.length
          ? [
              <Surface
                title={t(c, 'order.collaboration.label')}
                body={
                  <Stack
                    items={c.data.collaboration.map((entry) =>
                      recordIsland(entry.island, {
                        resModel: 'sale.Order',
                        resId: c.id,
                        lang: c.data.lang,
                      }),
                    )}
                  />
                }
              />,
            ]
          : []),
      ]}
    />
  )
