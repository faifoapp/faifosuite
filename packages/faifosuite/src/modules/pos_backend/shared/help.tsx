import { marked } from 'marked'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { HelpDrawer, MarkdownContent } from 'faifo-design'
import { HELP } from '../../product_backend/screens/help-words.ts'

import { POS_GUIDES, type PosGuide } from './help-content.ts'

export type { PosGuide } from './help-content.ts'

/** The guide's drawer, rendered beside the page so it follows navigation. */
export const PosHelp = ({ guide: name, lang }: { guide: PosGuide; lang: 'vi' | 'en' }): TemplateResult => {
  const words = HELP[lang]
  const guide = POS_GUIDES[name][lang]
  return (
    <HelpDrawer
      id="pos-help"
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
