import type { TemplateResult } from '@faifoapp/ketjs-view'
import { HelpDrawer, MarkdownContent } from 'faifo-design'
import { marked } from 'marked'
import type { Frame } from '../../../../ui/page-kit.ts'
import { HELP } from '../../../product_backend/screens/help-words.ts'

export type HrGuide = Record<'vi' | 'en', { title: string; source: string }>

/** One HR screen's guide in the shell's Help drawer. */
export const HrHelp = (props: { id: string; guide: HrGuide; lang: 'vi' | 'en' }): TemplateResult => {
  const words = HELP[props.lang]
  const { title, source } = props.guide[props.lang]
  return (
    <HelpDrawer
      id={props.id}
      label={words.label}
      title={title}
      closeLabel={words.close}
      body={
        <MarkdownContent
          source={source}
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

/** The frame of an HR page: its own header, and the shell's Help button naming this page's guide. */
export const hrFrame = (frame: Frame, lang: 'vi' | 'en'): Frame => ({
  ...frame,
  chrome: null,
  topbar: false,
  ...(frame.applications ? { applications: { ...frame.applications, helpLabel: HELP[lang].trigger } } : {}),
})
