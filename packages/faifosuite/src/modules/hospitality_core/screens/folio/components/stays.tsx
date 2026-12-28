// The stays the folio pays for.
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { DescriptionList, LinkButton, Stack, Surface } from 'faifo-design'
import { shown, time, tr, type Context, type Page } from '../context.ts'
import { pagination } from './table.tsx'

export const stayList = (c: Context, stays: Page): TemplateResult => (
  <Surface
    title={tr(c, 'folio.section.stays')}
    body={
      <Stack
        items={[
          <DescriptionList
            items={stays.rows.map((stay) => ({
              id: String(stay.id),
              label: shown(stay.code),
              value: (
                <LinkButton
                  label={`${time(c, stay.checkIn)} – ${time(c, stay.checkOut)}`}
                  href={`/admin/hospitality/stays/${encodeURIComponent(String(stay.id))}?${c.data.scope}`}
                />
              ),
            }))}
          />,
          pagination(c, 'stayPage', stays),
        ]}
      />
    }
  />
)
