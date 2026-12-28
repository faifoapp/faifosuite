// The company a page was drawn for travels with what the page writes (T-73). Every tab shares one session,
// so another tab may have changed its company since. The server only compares the two: what is named here
// never chooses a company and never grants anything.

/** The company of the page, percent-encoded. Empty on a request that has to pass whatever the page shows. */
export const DRAWN_COMPANY_HEADER = 'x-faifosuite-company'

/** The same for a form the browser posts by itself, which cannot carry a header. Lives for one submit. */
export const DRAWN_COMPANY_COOKIE = 'faifosuite_drawn_company'

/** Names the refusal, as the error's module or as the code of a channel's envelope. */
export const COMPANY_CHANGED = 'user.workingCompanyChanged'

/** Answers a page that asks whether it still shows the company of the session. */
export const DRAWN_COMPANY_CHECK = '/admin/context/check'

/**
 * The headers of a request that reads by POST at a route of its own. Nothing tells the server that it writes
 * nothing, so its sender says that it names no company: a page of the company before may go on reading.
 */
export const READS_ONLY: Readonly<Record<string, string>> = { [DRAWN_COMPANY_HEADER]: '' }

/** Whether an answer is the server's refusal of a write from a page of another company. */
export const isCompanyRefusal = (status: number, payload: unknown): boolean => {
  if (status !== 409 || !payload || typeof payload !== 'object') return false
  const { module, error } = payload as {
    module?: unknown
    error?: { module?: unknown; code?: unknown } | null
  }
  return module === COMPANY_CHANGED || error?.module === COMPANY_CHANGED || error?.code === COMPANY_CHANGED
}
