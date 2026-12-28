/** Sent by a form that runs its session; the route then answers with a reply instead of a page. */
export const DOCUMENT_FORM_HEADER = 'x-account-document-form'

/** Where the recorded document sends the reader, or why it was refused, in the reader's language. */
export type DocumentFormReply = { location: string } | { issues: DocumentIssue[] }
export type DocumentIssue = { field: string | null; message: string }
