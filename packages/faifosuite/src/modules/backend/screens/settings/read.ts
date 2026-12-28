// The page the rail's gear opens. Every module hangs its configuration under the
// `admin` menu root: a heading with the module's icon and label, and one entry per
// configuration screen. The menu is already filtered by permission, so the page
// shows exactly what the viewer may open and nothing is decided here twice.
import type { MenuNode, ServeContext } from '@faifoapp/ketjs'
import type { Req } from '../../screen.ts'
import { viewerMenu } from '../../viewer-menu.ts'
import { inScope } from '../../../../ui/scope.ts'

export type SettingsLink = { id: string; label: string; href: string }
/** One module's block; `icon` is the glyph's name, drawn where the page is. */
export type SettingsModule = { id: string; label: string; icon: string; links: readonly SettingsLink[] }
export type SettingsPageData = { business: SettingsModule[]; system: SettingsModule[] }

/** Organisation-wide headings; every other heading is a business module's own configuration. */
const SYSTEM = new Set(['admin.access', 'admin.config'])

const links = (url: URL, nodes: readonly MenuNode[]): SettingsLink[] =>
  nodes.flatMap((node) => [
    ...(node.path ? [{ id: node.id, label: node.label, href: inScope(url, node.path) }] : []),
    ...links(url, node.children),
  ])

const moduleOf = (url: URL, node: MenuNode): SettingsModule => ({
  id: node.id,
  label: node.label,
  icon: node.icon ?? 'settings',
  // A leaf hung straight on `admin` is a module of one screen.
  links: node.path ? links(url, [node]) : links(url, node.children),
})

/**
 * Shared configuration a business block is where people look for it (#1677): pricelists are set up while
 * selling, so they sit in Sales when the deployment has it. A shared module cannot hang its entry under a
 * module it does not depend on, so the page moves the link; without that block it stays under System.
 */
const HOMES: Record<string, string> = {
  'pricing.lists': 'admin.sale',
  'website_retail.selling': 'admin.sale',
}

export const rehome = (modules: SettingsModule[]): SettingsModule[] => {
  const present = new Set(modules.map((module) => module.id))
  const moving = (link: SettingsLink) => {
    const home = HOMES[link.id]
    return home && present.has(home) ? home : null
  }
  const moved = modules.flatMap((module) =>
    module.links.filter((link) => moving(link) && moving(link) !== module.id),
  )
  return modules
    .map((module) => ({
      ...module,
      links: [
        ...module.links.filter((link) => !moving(link) || moving(link) === module.id),
        ...moved.filter((link) => moving(link) === module.id),
      ],
    }))
    .filter((module) => module.links.length)
}

export const readSettings = async (ctx: ServeContext, url: URL, req: Req): Promise<SettingsPageData> => {
  const admin = (await viewerMenu(ctx, url, req)).find((node) => node.id === 'admin')
  const modules = rehome(
    (admin?.children ?? []).map((node) => moduleOf(url, node)).filter((module) => module.links.length),
  )
  return {
    business: modules.filter((module) => !SYSTEM.has(module.id)),
    system: modules.filter((module) => SYSTEM.has(module.id)),
  }
}
