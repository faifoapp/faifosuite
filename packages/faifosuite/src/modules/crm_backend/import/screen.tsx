// The frame every CRM import and tag screen stands in: the shell without a second title, the notice an
// unknown command result shows, and the screen's guide.
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { HelpDrawer, MarkdownContent } from 'faifo-design'
import { marked } from 'marked'
import { shell } from '../../../ui/page-kit.ts'
import type { Frame } from '../../../ui/page-kit.ts'
import { HELP } from '../../product_backend/screens/help-words.ts'
import type { Lang } from './model.ts'
import { inPlaceScreen } from './parts.tsx'

export type Guide = Record<Lang, { title: string; source: string }>

const ScreenHelp = ({ lang, guide }: { lang: Lang; guide: Guide }) => {
  const { label, close, trigger: _trigger, ...labels } = HELP[lang]
  return (
    <HelpDrawer
      id="crm-import-help"
      label={label}
      title={guide[lang].title}
      closeLabel={close}
      body={
        <MarkdownContent source={guide[lang].source} lexer={marked.lexer} headingOffset={1} labels={labels} />
      }
    />
  )
}

export const crmScreen = (
  _: Translator,
  frame: Frame,
  { lang, title, guide, page }: { lang: Lang; title: string; guide: Guide; page: TemplateResult },
): TemplateResult =>
  shell(
    _,
    title,
    <>
      {page}
      <ScreenHelp lang={lang} guide={guide} />
    </>,
    {
      ...frame,
      chrome: null,
      topbar: false,
      extras: { ...frame.extras, 'screen.form-notice': inPlaceScreen({ lang }) },
      ...(frame.applications
        ? { applications: { ...frame.applications, helpLabel: HELP[lang].trigger } }
        : {}),
    },
  )
