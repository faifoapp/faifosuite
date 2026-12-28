import { renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import type { Translator } from '@faifoapp/ketjs'
import { LinkButton, ListPage, shell } from '../../../../../ui/page-kit.ts'
import type { Frame } from '../../../../../ui/page-kit.ts'
import { CustomerHelp } from '../help.tsx'
import { customerIslands } from '../islands.ts'
import type { CustomerProps } from '../types.ts'
import { withHelp } from '../help-frame.ts'

export function customersScreen(
  _: Translator,
  frame: Frame,
  options: { props: CustomerProps; createHref: string | null },
) {
  const island = (name: keyof typeof customerIslands) =>
    trustedMarkup(
      renderIsland(name, (props) => customerIslands[name].view!(props as CustomerProps), options.props),
    )
  return shell(
    _,
    _('sale_backend.customers.title'),
    <>
      <ListPage
        variant="operational"
        frame={frame}
        title={_('sale_backend.customers.title')}
        headerActions={
          options.createHref ? (
            <LinkButton
              label={_('sale_backend.customers.create')}
              href={options.createHref}
              variant="primary"
            />
          ) : null
        }
        controls={island('sale.customer-list-controls')}
        body={island('sale.customer-list-results')}
        footer={island('sale.customer-list-footer')}
      />
      {<CustomerHelp lang={_.locale === 'en' ? 'en' : 'vi'} />}
    </>,
    { ...frame, chrome: null, topbar: false, ...withHelp(_, frame) },
  )
}
