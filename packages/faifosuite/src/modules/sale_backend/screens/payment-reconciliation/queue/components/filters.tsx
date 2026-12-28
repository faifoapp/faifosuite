import type { Translator } from '@faifoapp/ketjs'
import { ListChrome } from 'faifo-design'
import { filterChips, filterDates, filterMenu } from '../../../../../../ui/link-filters.tsx'
import { PAYMENT_METHODS } from '../../../payment-methods/paths.ts'
import { paymentDay } from '../../../order-payments/display.ts'
import { labelOf, methodOf } from '../../labels.ts'
import type { Filters } from '../../types.ts'

/** The queue has no text search: it filters by payment method and payment date, all in the address. */
export function queueFilters(_: Translator, url: URL, filters: Filters) {
  const label = labelOf(_)
  const day = (value: string | undefined) => (value ? paymentDay(_.locale, value) : '…')
  return (
    <ListChrome
      filtersLabel={label('filter')}
      filterMenus={[
        filterMenu({
          id: 'payment-queue-method',
          url,
          name: 'method',
          label: label('method'),
          allLabel: label('all'),
          choices: PAYMENT_METHODS.map((value) => ({ value, label: methodOf(_, value) })),
        }),
        filterDates({
          id: 'payment-queue-dates',
          url,
          label: label('date'),
          startLabel: label('from'),
          endLabel: label('to'),
          start: filters.from,
          end: filters.to,
          carried: ['method'],
          locale: _.locale === 'en' ? 'en' : 'vi',
        }),
      ]}
      status={filterChips({
        url,
        label: label('filter'),
        clearLabel: _('backend.search.clearFilters'),
        filters: [
          ...(filters.method
            ? [{ names: ['method'], label: label('method'), value: methodOf(_, filters.method) }]
            : []),
          ...(filters.from || filters.to
            ? [
                {
                  names: ['from', 'to'],
                  label: label('date'),
                  value: `${day(filters.from)} – ${day(filters.to)}`,
                },
              ]
            : []),
        ],
      })}
    />
  )
}
