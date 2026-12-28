import type { PageContextFrame } from './navigation.tsx'
import { copyScope, sameScope } from './scope.ts'

/**
 * The list a record was opened from, as it was searched and at the record's row, or the plain list when
 * the address names no other. A `returnTo` of another page or another scope is not followed.
 */
export const listBack = (source: URL, list: string): string => {
  const plain = copyScope(source, new URL(list, source))
  const asked = source.searchParams.get('returnTo')
  // The list as it first opens has no query: its address goes on with the row, or ends there.
  const back =
    asked?.startsWith(list) && /^(?:[?#]|$)/u.test(asked.slice(list.length)) ? new URL(asked, source) : plain
  const { pathname, search, hash } = back.pathname === list && sameScope(back, source) ? back : plain
  return `${pathname}${search}${hash.startsWith('#row=') ? hash : ''}`
}

/** The frame for a record's trail: its step to `list` leads to `href`. The sidebar keeps its own frame. */
export const trailBack = <Frame extends PageContextFrame>(
  frame: Frame,
  list: string,
  href: string,
): Frame => {
  const steps = (nodes: NonNullable<PageContextFrame['menu']>): typeof nodes =>
    nodes.map((node) => ({
      ...node,
      ...(node.path && node.path.split('?')[0] === list ? { path: href } : {}),
      children: steps(node.children),
    }))
  return frame.menu ? { ...frame, menu: steps(frame.menu) } : frame
}
