import type { Translator } from '@faifoapp/ketjs'
import { html, renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import type { IslandController, IslandProps, TemplateResult } from '@faifoapp/ketjs-view'
import { EmptyState, LinkButton } from 'faifo-design'
import type { ClientPageView } from '../../../ui/client-page.ts'
import { ListPage, shell, emptyState, icon } from '../../../ui/page-kit.ts'
import type { DataTable, Frame, TableGroup } from '../../../ui/page-kit.ts'

export type GuideLang = 'vi' | 'en'
export const guideLang = (_: Translator): GuideLang => (_.locale === 'en' ? 'en' : 'vi')

/** The shell of a page that draws its own title: no top bar, and the rail's Help named after the guide. */
export const guideFrame = (_: Translator, frame: Frame, help: string): Frame => ({
  ...frame,
  chrome: null,
  topbar: false,
  ...(frame.applications ? { applications: { ...frame.applications, helpLabel: _(help) } } : {}),
})

/** `props` is null for a reader who may not read the list: the page is locked rather than empty. */
export type ListPageData<Props> = { props: Props | null; createHref?: string | null }

type Island<Props> = (props: Readonly<Props>) => IslandController

export type ListPageSpec<Props extends IslandProps> = {
  title: string
  /** What the rail's Help is called on this page. */
  help: string
  guide: (lang: GuideLang) => TemplateResult
  /** The island's name; its three parts add `-controls`, `-results` and `-footer`. */
  island: string
  controls: Island<Props>
  results: Island<Props>
  footer: Island<Props>
  createLabel?: string
  /** The page of a reader without the read. A list without one answers 403. */
  lock?: { title: string; message: string }
}

export type StockListPage<Props extends IslandProps> = {
  title: string
  locks: boolean
  view: ClientPageView<ListPageData<Props>>
}

/** A list whose rows its islands read from `<path>/data`; none of them enter the page itself. */
export const stockListPage = <Props extends IslandProps>(
  spec: ListPageSpec<Props>,
): StockListPage<Props> => ({
  title: spec.title,
  locks: spec.lock !== undefined,
  view: (_, frame, { props, createHref }) => {
    const part = (name: string, controller: Island<Props>, props: Props) =>
      html`${trustedMarkup(renderIsland(`${spec.island}-${name}`, controller, props, { tag: 'div', key: ['key'] }))}`
    const page = { variant: 'operational', frame: { ...frame, chrome: {} }, context: null } as const
    return shell(
      _,
      _(spec.title),
      <>
        {props ? (
          <ListPage
            {...page}
            title={_(spec.title)}
            headerActions={
              createHref ? (
                <LinkButton
                  label={_(spec.createLabel ?? 'stock_backend.action.create')}
                  href={createHref}
                  variant="primary"
                />
              ) : undefined
            }
            controls={part('controls', spec.controls, props)}
            body={part('results', spec.results, props)}
            footer={part('footer', spec.footer, props)}
          />
        ) : (
          <ListPage {...page} title={_(spec.title)} body={spec.lock ? lockedNotice(_, spec.lock) : null} />
        )}
        {spec.guide(guideLang(_))}
      </>,
      guideFrame(_, frame, spec.help),
    )
  },
})

const lockedNotice = (_: Translator, lock: { title: string; message: string }) => (
  <EmptyState visual="locked" title={_(lock.title)} message={_(lock.message)} />
)

/** `island` is the markup of the record's `*.page` joint; `after` that of what a module adds below it. */
export type RecordPageData = { title: string; island: string; after?: string } | { locked: true }

/**
 * A record's own page. Its island is the whole page: it renders the RecordPage, the title and the
 * actions, so the shell adds no top bar or title of its own. A guide the island does not carry sits
 * beside it in the content slot, opened from the rail's Help.
 */
export const stockRecordPageView =
  (
    spec: {
      help?: string
      guide?: (lang: GuideLang) => TemplateResult
      locked?: { title: string; message: string; page: string }
    } = {},
  ): ClientPageView<RecordPageData> =>
  (_, frame, data) => {
    const chrome = spec.help ? guideFrame(_, frame, spec.help) : { ...frame, chrome: null, topbar: false }
    if ('locked' in data)
      return shell(
        _,
        _(spec.locked!.page),
        <>
          <ListPage
            variant="operational"
            frame={{ ...frame, chrome: {} }}
            context={null}
            title={_(spec.locked!.page)}
            body={lockedNotice(_, spec.locked!)}
          />
          {spec.guide?.(guideLang(_))}
        </>,
        chrome,
      )
    return shell(
      _,
      data.title,
      <>
        {html`${trustedMarkup(data.island)}`}
        {data.after ? html`${trustedMarkup(data.after)}` : null}
        {spec.guide?.(guideLang(_))}
      </>,
      { ...chrome, titled: false },
    )
  }

/** A list the page itself holds: its rows as the search bar left them, and the bar's own markup. */
export type SearchedList<R> = {
  rows: Array<R & { href: string }>
  groups?: TableGroup<R>[]
  searchBar: string
  createHref: string | null
  /** There are records, and the search or filter leaves none. */
  noMatch?: boolean
}

/** What a list says when its search or filter leaves nothing. */
export const noMatchState = (_: Translator) =>
  emptyState(_('backend.collection.noMatch'), _('backend.collection.noMatchHint'), {
    icon: icon('search'),
  })

/** The frame with the search bar a client answer carries as markup. */
export const searchedFrame = (frame: Frame, searchBar: string): Frame => ({
  ...frame,
  chrome: { ...frame.chrome, search: null, searchContent: html`${trustedMarkup(searchBar)}` },
})

/** Each row opens its record, grouped or not. */
export const searchedTable = <R,>({
  groups,
}: Pick<SearchedList<R>, 'groups'>): Pick<DataTable<R>, 'groups' | 'rowHref'> => ({
  ...(groups ? { groups } : {}),
  rowHref: (row) => (row as R & { href: string }).href,
})
