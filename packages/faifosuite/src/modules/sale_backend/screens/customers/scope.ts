// An address of the group with the viewer's language, company and branch carried over.

import { copyScope } from '../../../../ui/scope.ts'
export const scoped = (url: URL, path: string) => {
  const next = new URL(path, url)
  copyScope(url, next)
  return next.pathname + next.search
}
