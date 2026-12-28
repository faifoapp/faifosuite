import type { Translator } from '@faifoapp/ketjs'
import type { JSXChild, TemplateResult } from '@faifoapp/ketjs-view'
import { collectionActions, LinkButton, ListPage, shell, type Frame } from '../../../ui/page-kit.ts'
import { rowListIslands } from '../../../ui/row-list-islands.ts'
import type { RowListProps } from '../../../ui/client/row-list-island.tsx'
import { guidedFrame, listHelpDrawer } from './list-help.tsx'

export type CollectionScreenOptions = {
  /** The list's three islands (`rowListIslands(...)`). */
  islands: { controls: JSXChild; body: JSXChild; footer: JSXChild }
  /** Null when this viewer may not create here: the header then offers no create action. */
  createHref: string | null
  lang: 'vi' | 'en'
}

/** What a list page is drawn from, on the server and in a warm shell alike. */
export type CollectionPageData = { list: RowListProps; createHref: string | null }

type Collection = {
  title: string
  /** The create action's words, for a list a person adds to. */
  create?: string
  help: { id: string; guide: Record<'vi' | 'en', { title: string; source: string }> }
}

/**
 * A list of who may do what: the title and its create action, everything the query changes in the
 * three islands, and the page's guide beside it.
 */
export const collectionScreen =
  (own: Collection) =>
  (_: Translator, frame: Frame, options: CollectionScreenOptions): TemplateResult =>
    shell(
      _,
      _(own.title),
      <>
        <ListPage
          variant="operational"
          frame={frame}
          title={_(own.title)}
          headerActions={
            own.create && options.createHref ? (
              <LinkButton label={_(own.create)} href={options.createHref} variant="primary" />
            ) : undefined
          }
          actions={collectionActions(_, frame)}
          controls={options.islands.controls}
          body={options.islands.body}
          footer={options.islands.footer}
        />
        {listHelpDrawer(own.help.id, own.help.guide[options.lang], options.lang)}
      </>,
      guidedFrame(frame, options.lang),
    )

/** The same screen as a client page, from data that travels as JSON. */
export const collectionPageView =
  (screen: ReturnType<typeof collectionScreen>) =>
  (_: Translator, frame: Frame, data: CollectionPageData): TemplateResult =>
    screen(_, frame, {
      islands: rowListIslands(data.list),
      createHref: data.createHref,
      lang: _.locale === 'en' ? 'en' : 'vi',
    })
