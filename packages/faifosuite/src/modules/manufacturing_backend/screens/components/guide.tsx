import type { TemplateResult } from '@faifoapp/ketjs-view'
import { HelpDrawer, MarkdownContent } from 'faifo-design'
import { marked } from 'marked'
import { HELP } from '../../../product_backend/screens/help-words.ts'

export type Guide = Record<'vi' | 'en', { readonly title: string; readonly source: string }>

/** A screen's Help drawer over its Markdown guide. */
export const guideDrawer =
  (id: string, guide: Guide) =>
  ({ lang }: { lang: string }): TemplateResult => {
    const reader = lang === 'en' ? 'en' : 'vi'
    const words = HELP[reader]
    return (
      <HelpDrawer
        id={id}
        label={words.label}
        title={guide[reader].title}
        closeLabel={words.close}
        body={
          <MarkdownContent
            source={guide[reader].source}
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
