/**
 * Names the last change of the session's company. The browser keeps it before it opens the page the change
 * leads to, and every tab reads it, so a tab knows of the change without a word from the one that made it.
 * It says that there was a change, never which company: the session alone decides that.
 */
export const WORKING_CONTEXT_COOKIE = 'faifosuite_context'

/** The `set-cookie` of an answer that changed the company. Scripts read it, and it holds no secret. */
export const workingContextCookie = (): string =>
  `${WORKING_CONTEXT_COOKIE}=${crypto.randomUUID()}; Path=/; SameSite=Lax`
