import { ActionGroup, LinkButton, RecordForm, Stack } from 'faifo-design'
import { fromMarkup } from '../../../../../ui/page-kit.ts'
import { addCalendarDays } from '../../../calendar.ts'
import { hospitalityExecutionFields } from '../../scoped-href.ts'
import type { InventoryParts } from '../page.tsx'

/** Which property and which week, and the steps to the weeks beside it. */
export const InventoryToolbar = ({ t, lang, url, href, page }: InventoryParts) => {
  const { record } = page
  return (
    <Stack
      items={[
        <RecordForm
          id="inventory-navigation"
          action={url.pathname}
          method="get"
          hidden={hospitalityExecutionFields(url)}
          submitLabel={t('show')}
          fields={[
            {
              id: 'inventory-property',
              layout: 'inline',
              name: 'property',
              type: 'select',
              label: t('property'),
              value: record?.property.id,
              options: record ? [{ value: record.property.id, label: record.property.name }] : [],
              control: fromMarkup(page.propertyControl),
              required: true,
            },
            {
              id: 'inventory-start',
              layout: 'inline',
              name: 'from',
              type: 'date',
              label: t('weekFrom'),
              value: record?.from,
              min: record?.today,
              max: record ? addCalendarDays(record.today, 358) : undefined,
              locale: lang,
            },
          ]}
        />,
        record ? (
          <ActionGroup
            label={t('weekNavigation')}
            actions={[
              record.from > record.today ? (
                <LinkButton
                  href={href({ from: addCalendarDays(record.from, -7) })}
                  label={t('previousWeek')}
                />
              ) : null,
              <LinkButton href={href({ from: record.today })} label={t('today')} />,
              record.to < addCalendarDays(record.today, 364) ? (
                <LinkButton href={href({ from: addCalendarDays(record.from, 7) })} label={t('nextWeek')} />
              ) : null,
            ]}
          />
        ) : null,
      ]}
    />
  )
}
