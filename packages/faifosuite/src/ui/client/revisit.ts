import type { Mirror, MirrorKey } from '@faifoapp/ketjs-view'

/**
 * A list that returns to an address it has already read shows that answer at once and reads it again
 * behind it, for what others have changed since. Call before the address moves from `from` to `to`.
 */
export const rereadOnReturn = (mirror: Mirror, from: MirrorKey, to: MirrorKey) => {
  const asked = JSON.stringify(to)
  if (asked === JSON.stringify(from) || mirror.peek(to) === undefined) return
  void mirror.invalidate((_tags, key) => JSON.stringify(key) === asked)
}
