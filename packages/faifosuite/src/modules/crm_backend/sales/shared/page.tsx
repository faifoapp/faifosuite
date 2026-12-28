// The document around a sales screen: the shell, the screen's island and its guide. The same view draws the
// server's page and the one the client opens.
import type { Translator } from '@faifoapp/ketjs'
import { renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import * as ds from 'faifo-design'
import { marked } from 'marked'
import { shell, type Frame } from '../../../../ui/page-kit.ts'
import { salesTitle } from '../address.mjs'
import { salesHelpDrawer } from '../help.mjs'
import { salesScreenIsland } from '../screens.ts'
import type { SalesPageProps } from './types.ts'

/** A record's page is named after the record; every other screen has its own title. */
export const salesPageTitle = ({ screen, lang, model }: Pick<SalesPageProps, 'screen' | 'lang' | 'model'>) =>
  model.detail?.record.name ?? (salesTitle(screen, lang) as string)

export const salesPageView = (_: Translator, frame: Frame, props: SalesPageProps) => {
  const { screen, lang } = props
  return shell(
    _,
    salesPageTitle(props),
    <>
      {trustedMarkup(
        renderIsland('crm.sales-screen', salesScreenIsland as Parameters<typeof renderIsland>[1], props, {
          tag: 'div',
        }),
      )}
      {salesHelpDrawer({ ds, lexer: marked.lexer, screen, lang })}
    </>,
    {
      ...frame,
      chrome: null,
      topbar: false,
      titled: false,
      ...(frame.applications
        ? {
            applications: {
              ...frame.applications,
              helpLabel: lang === 'en' ? 'Screen help' : 'Hướng dẫn màn hình',
            },
          }
        : {}),
    },
  )
}
