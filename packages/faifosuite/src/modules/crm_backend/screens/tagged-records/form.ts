// Putting a tag on the checked records, or taking one off. The bulk bar opens the dialog that asks which
// tag; the dialog posts the same command with it.
import { defineFormSchema, validateForm } from '@faifoapp/ketjs-view'
import { text } from '@faifoapp/ketjs'
import { goTo, issuesOf, refused, schemaIssues, fieldValue } from '../../import/command.ts'
import type { Command, CommandHandler } from '../../import/command.ts'
import { TAGGED_PATH, readObject, say } from '../../import/model.ts'
import { renderTagged } from './routes.ts'

const recordTagSchema = defineFormSchema({
  fields: { tagId: { type: 'text', trim: true, required: true } },
  unknown: 'drop',
})
/** What the list's address may hold; a posted `query` names nothing else. */
const LIST_PARAMS = ['search', 'offset', 'tagId', 'untagged', 'batchId']

const run = async (command: Command) => {
  const { ctx, req, form, intent, call, page, lang } = command
  if (!['add', 'remove', 'removeConfirmed'].includes(intent)) return text('Invalid action', { status: 400 })
  const posted = new URLSearchParams(fieldValue(form, 'query'))
  const query = Object.fromEntries(LIST_PARAMS.map((name) => [name, posted.get(name) ?? '']))
  const list = page(TAGGED_PATH, query)
  const ids = form.ids ?? []
  if (!ids.length)
    return renderTagged(ctx, list, req, {
      status: 422,
      errors: [{ field: 'selection', code: 'crm.import.selection' }],
    })

  const operation = intent === 'add' ? ('add' as const) : ('remove' as const)
  const tagId = fieldValue(form, 'tagId')
  const ask = { operation, ids, tagId: tagId || query.tagId! }
  // The bar's own buttons bring no tag, and a removal is confirmed first.
  if (intent === 'remove' || !form.tagId) return renderTagged(ctx, list, req, { ask })
  const checked = validateForm(recordTagSchema, { tagId })
  if (!checked.valid)
    return renderTagged(ctx, list, req, { status: 422, ask, errors: schemaIssues(checked.issues) })

  const result = await call('crm.case.tags', { ids, tagIds: [tagId], operation })
  if (!refused(result)) return goTo(page(TAGGED_PATH, { ...query, notice: 'saved' }))
  const errors = issuesOf(result)
  if (result.ok === true) {
    const changed = readObject<string[]>(result.changed, []).length
    return renderTagged(ctx, list, req, {
      status: 422,
      checked: ids,
      errors,
      notice: say(
        { lang },
        `${changed} hồ sơ đã được cập nhật; các hồ sơ còn lại chưa thay đổi.`,
        `${changed} records updated; the remaining records were not changed.`,
      ),
    })
  }
  return renderTagged(ctx, list, req, {
    status: 422,
    ask,
    errors: errors.map((error) => (error.field === 'tagIds' ? { ...error, field: 'tagId' } : error)),
  })
}

export const taggedCommands: Record<string, CommandHandler> = {
  recordTags: { grant: 'crm.case.tags', run },
}
