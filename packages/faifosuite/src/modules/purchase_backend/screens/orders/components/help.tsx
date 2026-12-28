import { marked } from 'marked'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { HelpDrawer, MarkdownContent } from 'faifo-design'
import { HELP } from '../../../../product_backend/screens/help-words.ts'
import type { PurchaseOrderList } from '../../../order-navigation.ts'
import { purchaseListHelp } from './help-content.ts'

/** The list's guide, rendered in the content slot beside the page. */
export const PurchaseListHelp = ({
  list,
  lang,
}: {
  list: PurchaseOrderList
  lang: 'vi' | 'en'
}): TemplateResult => {
  const words = HELP[lang]
  const guide = purchaseListHelp[list][lang]
  return (
    <HelpDrawer
      id={`purchase-${list}-help`}
      label={words.label}
      title={guide.title}
      closeLabel={words.close}
      body={
        <MarkdownContent
          source={guide.source}
          lexer={marked.lexer}
          headingOffset={1}
          labels={{
            diagram: words.diagram,
            table: words.table,
            source: words.source,
            loading: words.loading,
            error: words.error,
          }}
        />
      }
    />
  )
}
