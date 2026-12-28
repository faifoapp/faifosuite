import { defineCommandForm, requiredText, text } from '../shared/command.ts'

export const importColumns = ['name', 'phone', 'email', 'contactName', 'source', 'externalId'] as const

export const importPreviewForm = defineCommandForm('import-preview', {
  data: requiredText(),
  format: requiredText({ oneOf: ['csv', 'json'] }),
  ...Object.fromEntries(importColumns.map((column) => [`map-${column}`, text()])),
})
/** The checked data is on the server; confirming names it. */
export const importForm = defineCommandForm('import', {})
export const bulkAssignForm = defineCommandForm('bulk-assign', { assigneeUserId: requiredText() })
