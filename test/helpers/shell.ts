/** Record-route assertions inspect the page, excluding the shell's inert search dialog.
 * Search dialog opening, closing and focus are covered by global-search-launcher.test.ts.
 * Keep every record modal (including an accidentally open SSR modal) in the assertion input.
 */
export const withoutGlobalSearchDialog = (html: string): string =>
  html.replace(
    /<dialog data-ui="global-search-dialog"([^>]*)>[\s\S]*?<\/dialog>/gu,
    (markup, attributes: string) => (/\sopen(?:\s|=|$)/u.test(attributes) ? markup : ''),
  )

/** What the page draws, without the props its islands hydrate from: those carry every word a
 * client view may need, shown or not. */
export const withoutIslandProps = (html: string): string => html.replace(/ data-props="[^"]*"/gu, '')
