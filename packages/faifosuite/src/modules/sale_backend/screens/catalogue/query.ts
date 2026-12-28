import { copyScope } from '../../../../ui/scope.ts'

/** The parameters the catalogue's links carry unchanged: the viewer's language, company and branch. */
export const catalogueScope = (url: URL): [string, string][] => [
  ...copyScope(url, new URL(url.origin)).searchParams,
]
