// A client page that stands in its place from the click on. The view needs the server's answer, so what is
// drawn until then is only the page's outline: its title, its toolbar and a loading table or body.
import type { Translator } from '@faifoapp/ketjs'
import type { JSXChild, TemplateResult } from '@faifoapp/ketjs-view'
import type { Messages } from '@faifoapp/ketjs-view/i18n'
import {
  Button,
  createSearchFilterView,
  FaifoTable,
  Inline,
  ListChrome,
  LoadingState,
  RecordPage,
  Stack,
  Text,
} from 'faifo-design'
import { collectionFrameWords } from '../modules/backend/collection-words.ts'
import { clientPageRoute, type ClientPage } from './client/client-pages.ts'
import type { ClientPageView } from './client-page.ts'
import { shell, type Frame } from './layout.tsx'
import { badge } from './primitives.tsx'
import { ListPage } from './list-page.tsx'
import { recordActionSize, recordPageTrail, type RecordPageTrailItem } from './record-islands.tsx'
import { rowListFrameBar } from './row-list-frame.ts'
import { WorkspacePage } from './workspace-page.tsx'

export type PageOutline = {
  /** The heading's message, or what picks it from the address. */
  title: string | ((url: URL) => string)
  /**
   * Whether a page opened from a list's row is headed by what was pressed there, its record's name, and
   * stands at its top from the click on. Its `trail` ends with that name.
   */
  namedByRow?: true
  /** `list` draws a toolbar and a table, `record` a record page and `board` a workspace of panels. */
  shape: 'list' | 'record' | 'board'
  /** The page's islands: each starts loading with the click and takes the place of its part. */
  islands?: { controls?: string; body?: string; footer?: string }
  /** How wide the record page is. */
  width?: 'default' | 'wide'
  /**
   * `none` for a record page without actions beside its title, whose header is as tall as the title;
   * `compact` for one whose actions are as tall as a form's own buttons, and `toolbar` for one whose
   * runtime draws them. `empty` is a board whose actions slot holds only what other modules add.
   */
  actions?: 'none' | 'compact' | 'toolbar' | 'empty'
  /** A record page with `actions` whose name often wraps on a phone: its title keeps two lines there. */
  titleLines?: 2
  /** Whether the record page has a status line under its title. */
  status?: (url: URL) => boolean
  /** The way back a record page draws above its title, each step named by a message. */
  trail?: (url: URL) => readonly RecordPageTrailItem[]
  /** The messages of the filters the address opens the list on: they take a row above the table. */
  chips?: (url: URL) => readonly string[]
  /** The bar over a table whose rows are selected for one command, as it stands with none selected. */
  selection?: { count: string; command: string }
}

/** The islands of a list drawn by `rowListIslands`. */
export const rowListOutline = {
  controls: 'backend.row-list-controls',
  body: 'backend.row-list',
  footer: 'backend.row-list-footer',
}

type Outlined = PageOutline & { outline: true; url: URL; name?: string }

const isOutline = (data: unknown): data is Outlined =>
  typeof data === 'object' && data !== null && (data as Partial<Outlined>).outline === true

const ROWS = 8
const COLUMNS = ['a', 'b', 'c', 'd', 'e', 'f']

/** The words every outline reads, with the page titles of the module that opens them. */
export const outlineWords = (module: string, titles: Record<'vi' | 'en', Record<string, string>>): Messages =>
  Object.fromEntries(
    (['vi', 'en'] as const).map((lang) => [
      lang,
      Object.fromEntries([
        ...Object.entries(collectionFrameWords[lang]).map(([key, value]) => [`backend.${key}`, value]),
        ...Object.entries(titles[lang]).map(([key, value]) => [`${module}.${key}`, value]),
      ]),
    ]),
  )

const place = (island: string | undefined, part: JSXChild): TemplateResult =>
  island ? <div data-island={island}>{part}</div> : <>{part}</>

const outlineView = (
  _: Translator,
  frame: Frame,
  {
    title: named,
    namedByRow,
    name,
    shape,
    islands,
    width,
    actions,
    titleLines,
    status,
    trail,
    chips,
    selection,
    url,
  }: Outlined,
) => {
  const title = (namedByRow && name) || _(typeof named === 'string' ? named : named(url))
  const loading = _('backend.relation.loading')
  const bare = { ...frame, chrome: null, topbar: false }
  if (shape === 'record') {
    // The header of a page still reading keeps room for actions while the loading words are the body itself.
    const words = <LoadingState label={loading} />
    const steps = trail?.(url).map((step) => ({ ...step, label: _(step.label) }))
    return shell(
      _,
      title,
      place(
        islands?.body,
        <RecordPage
          variant="operational"
          width={width ?? 'default'}
          title={title}
          status={status?.(url) ? badge(loading) : undefined}
          actionSize={actions === 'compact' || actions === 'toolbar' ? recordActionSize(actions) : undefined}
          titleLines={titleLines}
          context={recordPageTrail(steps && namedByRow ? [...steps, { label: title }] : steps, title)}
          body={actions === 'none' ? <div>{words}</div> : words}
        />,
      ),
      { ...bare, titled: false },
    )
  }
  if (shape === 'board')
    return shell(
      _,
      title,
      <WorkspacePage
        variant="operational"
        frame={frame}
        title={title}
        actions={actions === 'empty' ? '' : undefined}
        body={place(islands?.body, <LoadingState label={loading} />)}
      />,
      bare,
    )
  const search = createSearchFilterView({
    id: 'page-outline-search',
    config: rowListFrameBar(
      _,
      'page-outline-search',
      title,
      url,
      chips?.(url).map((chip) => _(chip)),
    ),
  })
  const table = (
    <FaifoTable
      columns={COLUMNS.map((key) => ({ key, label: '', cell: () => '' }))}
      rows={[]}
      id={(row: { id: string }) => row.id}
      responsive="stack"
      loading={{ rows: ROWS }}
      labels={{
        region: title,
        selectAll: '',
        selectRow: '',
        sortedAscending: '',
        sortedDescending: '',
        previousPage: '',
        nextPage: '',
        loading,
        loadError: '',
        retry: '',
        empty: '',
        emptyHint: '',
      }}
    />
  )
  return shell(
    _,
    title,
    <ListPage
      variant="operational"
      context={null}
      title={title}
      controls={place(islands?.controls, ListChrome({ query: search.view() }))}
      body={place(
        islands?.body,
        selection ? (
          <Stack
            items={[
              <Inline
                blockAlign="center"
                items={[
                  <Text tone="muted">{_(selection.count, { n: 0 })}</Text>,
                  <Button label={_(selection.command)} variant="primary" disabled />,
                ]}
              />,
              table,
            ]}
          />
        ) : (
          table
        ),
      )}
      footer={islands?.footer ? place(islands.footer, null) : undefined}
    />,
    bare,
  )
}

/**
 * `clientPageRoute` for a page that shows its outline until the server answers. An address that answers several
 * pages picks the outline from its query.
 */
export const framedPageRoute =
  (words: Messages) =>
  <Data,>(
    path: string,
    view: ClientPageView<Data>,
    outline: PageOutline | ((url: URL) => PageOutline),
    options: { except?: readonly string[] } = {},
  ): ClientPage =>
    clientPageRoute<Data | Outlined>(
      path,
      (_, frame, data) => (isOutline(data) ? outlineView(_, frame, data) : view(_, frame, data)),
      {
        ...options,
        frame: {
          words,
          topFromRow: typeof outline === 'object' && outline.namedByRow,
          data: (_, url, _last, name) => ({
            ...(typeof outline === 'function' ? outline(url) : outline),
            outline: true,
            url,
            name,
          }),
        },
      },
    )
