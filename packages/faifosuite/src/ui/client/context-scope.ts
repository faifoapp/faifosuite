// The working company as the scope of a Mirror. A tab learns that another one changed the company only by
// counting; `follow` brings that count into a signal, so the Mirror drops what the company before had
// answered, loads under way included. It is followed when the page reads or the reader moves, never while
// the page sits idle: a visit to the company picker that changed nothing must not redraw a form.
import { signal } from '@faifoapp/ketjs-view'
import { contextChanges, readInContext } from './working-context.ts'

export const createContextScope = () => {
  const first = contextChanges()
  const followed = signal(first)
  const follow = (): void => {
    const now = contextChanges()
    if (now !== followed.peek()) followed.set(now)
  }
  return {
    /** For `createMirror({ scope })`. */
    scope: (): string => String(followed()),
    /** Whether the page has left the company the server drew it for. */
    moved: (): boolean => followed() !== first,
    follow,
    /** `readInContext`, with the scope brought up to date before each read and after a failed one. */
    read: async <T>(load: () => Promise<T>): Promise<T> => {
      try {
        return await readInContext(() => {
          follow()
          return load()
        })
      } catch (error) {
        follow()
        throw error
      }
    },
  }
}
export type ContextScope = ReturnType<typeof createContextScope>
