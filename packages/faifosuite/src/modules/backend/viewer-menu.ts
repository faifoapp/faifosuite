import type { MenuNode, ServeContext } from '@faifoapp/ketjs'
import type { Req } from './screen.ts'

/** What a deployment may declare as its `navigation` when FaifoSuite draws its menu. */
export type SuiteNavigation = NonNullable<ServeContext['navigation']> & {
  /** Leave out the entries whose page would refuse the viewer. Off unless a deployment asks for it. */
  hideRefused?: boolean
}

/**
 * A configuration entry that belongs, on screen, to an app its own module does not depend on. A module
 * cannot hang an entry under a heading it does not depend on, so the entry is moved here, once, for
 * everything that reads the menu (the shell, the Settings page and search).
 */
const MOVES = [
  // Payment methods bind a method to a journal: accounting's setup, listed right after the journals.
  { id: 'sale.paymentMethods', from: 'admin.sale', to: 'admin.accounting', after: 'accounting.journals' },
] as const

/** Without the destination in this viewer's menu (no accounting app, or no access) the entry stays put. */
export const moveEntries = (tree: MenuNode[]): MenuNode[] => {
  const rearrange = (headings: MenuNode[], move: (typeof MOVES)[number]): MenuNode[] => {
    const home = headings.find((node) => node.id === move.to)
    const entry = headings.find((node) => node.id === move.from)?.children.find((node) => node.id === move.id)
    if (!home || !entry) return headings
    const anchor = home.children.findIndex((node) => node.id === move.after)
    const at = anchor < 0 ? home.children.length : anchor + 1
    const holding = (node: MenuNode, children: MenuNode[]): MenuNode => ({
      ...node,
      children,
      active: children.some((child) => child.active),
      secondary: children.every((child) => child.secondary),
    })
    return headings.flatMap((node) => {
      if (node.id === move.to) return [holding(node, node.children.toSpliced(at, 0, entry))]
      if (node.id !== move.from) return [node]
      const left = node.children.filter((child) => child.id !== move.id)
      return left.length ? [holding(node, left)] : []
    })
  }
  return tree.map((root) =>
    root.id === 'admin' ? { ...root, children: MOVES.reduce(rearrange, root.children) } : root,
  )
}

/**
 * The menu this viewer is shown: the framework's, and in a deployment whose navigation says `hideRefused`,
 * without the entries whose page would refuse them.
 *
 * The framework shows an entry to whoever may call its `needs`. `requires` names what the page calls before
 * it can draw anything, so a viewer without one of those would be led to a refusal. Leaving the entry out
 * grants nothing: the page and its functions still decide for whoever types the address.
 */
export const viewerMenu = async (ctx: ServeContext, url: URL, req: Req): Promise<MenuNode[]> => {
  const tree = await ctx.menu(url, req)
  if (!(ctx.navigation as SuiteNavigation | null)?.hideRefused) return moveEntries(tree)
  const { menus = {}, functions } = await ctx.live(req)
  const answers = new Map<string, Promise<boolean>>()
  const may = (fn: string): Promise<boolean> => {
    let answer = answers.get(fn)
    if (!answer) answers.set(fn, (answer = functions[fn] ? ctx.allows(fn, url, req) : Promise.resolve(false)))
    return answer
  }
  const usable = async (nodes: MenuNode[]): Promise<MenuNode[]> => {
    const kept = await Promise.all(
      nodes.map(async (node): Promise<MenuNode | null> => {
        const required = await Promise.all((menus[node.id]?.requires ?? []).map(may))
        if (required.includes(false)) return null
        if (!node.children.length) return node
        const children = await usable(node.children)
        // A heading is only worth showing if something is under it.
        if (!children.length) return node.path ? { ...node, children } : null
        return { ...node, children, secondary: children.every((child) => child.secondary) }
      }),
    )
    return kept.filter((node) => node !== null)
  }
  return moveEntries(await usable(tree))
}
