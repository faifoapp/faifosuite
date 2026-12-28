import { marked } from 'marked'
import { HelpDrawer, MarkdownContent } from 'faifo-design'
import type { Translator } from '@faifoapp/ketjs'
import { html, trustedMarkup, type JSXChild } from '@faifoapp/ketjs-view'
import { shell } from '../../../../ui/page-kit.ts'
import type { Frame } from '../../../../ui/page-kit.ts'
import { HELP } from '../../../product_backend/screens/help-words.ts'
import { pricelistHelp } from './components/help-content.ts'

export function pricelistHelpDrawer(lang: 'vi' | 'en') {
  const words = HELP[lang]
  const guide = pricelistHelp[lang]
  return (
    <HelpDrawer
      id="pricing-pricelist-help"
      label={words.label}
      title={guide.title}
      closeLabel={words.close}
      body={<MarkdownContent source={guide.source} lexer={marked.lexer} headingOffset={1} labels={words} />}
    />
  )
}

export function pricelistPageScreen(_: Translator, frame: Frame, island: JSXChild) {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  return shell(
    _,
    _('pricing_backend.title'),
    <>
      {island}
      {pricelistHelpDrawer(lang)}
    </>,
    {
      ...frame,
      topbar: false,
      titled: false,
      ...(frame.applications
        ? { applications: { ...frame.applications, helpLabel: HELP[lang].trigger } }
        : {}),
    },
  )
}

export const pricelistPageView = (_: Translator, frame: Frame, data: { island: string }) =>
  pricelistPageScreen(_, frame, html`${trustedMarkup(data.island)}`)
