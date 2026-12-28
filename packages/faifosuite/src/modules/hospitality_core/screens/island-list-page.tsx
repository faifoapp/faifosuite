import { renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import type { IslandController, IslandProps } from '@faifoapp/ketjs-view'
import { ActionGroup, LinkButton } from 'faifo-design'
import type { ClientPageView } from '../../../ui/client-page.ts'
import { ListScreenFrame } from '../../../ui/list-screen.tsx'

/** A link of the page's header, resolved by the server for this reader. */
export type HeaderLink = { id?: string; label: string; href: string; variant?: 'primary' | 'secondary' }

/** The islands read their own rows; the page brings only their frame. */
export type IslandListData<Props> = {
  title: string
  props: Props
  actions: HeaderLink[]
  /** The header's links as one action group. */
  grouped?: boolean
}

type Island<Props> = (props: Readonly<Props>) => IslandController

/** A list page whose toolbar, rows and pager are the islands `<name>-controls`, `-results` and `-footer`. */
export const islandListView =
  <Props extends IslandProps>(
    name: string,
    islands: { controls: Island<Props>; results: Island<Props>; footer?: Island<Props> },
  ): ClientPageView<IslandListData<Props>> =>
  (_, frame, { title, props, actions, grouped }) => {
    const island = (part: string, controller: Island<Props>) =>
      trustedMarkup(renderIsland(`${name}-${part}`, controller, props, { tag: 'div' }))
    const links = actions.map((action) => <LinkButton {...action} />)
    return (
      <ListScreenFrame
        translator={_}
        title={title}
        frame={{ ...frame, chrome: null }}
        controlsMode="islands"
        headerActions={links.length ? grouped ? <ActionGroup actions={links} /> : <>{links}</> : undefined}
        controls={island('controls', islands.controls)}
        body={island('results', islands.results)}
        footer={islands.footer ? island('footer', islands.footer) : undefined}
      />
    )
  }
