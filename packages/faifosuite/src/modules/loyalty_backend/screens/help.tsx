import { marked } from 'marked'
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { HelpDrawer, MarkdownContent } from 'faifo-design'
import type { Frame } from '../../../ui/page-kit.ts'
import { loyaltyGuides, type LoyaltyGuide } from './help-content.ts'

export type { LoyaltyGuide } from './help-content.ts'

const WORDS = {
  vi: {
    label: 'Hướng dẫn màn hình',
    close: 'Đóng',
    diagram: 'Sơ đồ',
    table: 'Bảng',
    source: 'Nguồn',
    loading: 'Đang tải',
    error: 'Không tải được',
  },
  en: {
    label: 'Screen help',
    close: 'Close',
    diagram: 'Diagram',
    table: 'Table',
    source: 'Source',
    loading: 'Loading',
    error: 'Failed to load',
  },
}
const langOf = (_: Translator): 'vi' | 'en' => (_.locale === 'en' ? 'en' : 'vi')

/** The guide of one loyalty screen, in the content slot beside it. */
export const loyaltyHelp = (_: Translator, screen: LoyaltyGuide): TemplateResult => {
  const { label, close, ...labels } = WORDS[langOf(_)]
  const guide = loyaltyGuides[langOf(_)][screen]
  return (
    <HelpDrawer
      id="loyalty-help"
      label={label}
      title={guide.title}
      closeLabel={close}
      body={<MarkdownContent source={guide.source} lexer={marked.lexer} headingOffset={1} labels={labels} />}
    />
  )
}

/** The frame whose rail Help is named after the guide. */
export const helpFrame = (_: Translator, frame: Frame): Frame =>
  frame.applications
    ? { ...frame, applications: { ...frame.applications, helpLabel: WORDS[langOf(_)].label } }
    : frame
