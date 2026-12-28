// The tag commands: save, archive, and a merge that is reviewed before it runs.
import type { Row } from '@faifoapp/ketjs'
import { defineFormSchema, validateForm } from '@faifoapp/ketjs-view'
import { goTo, issuesOf, refused, schemaIssues, fieldValue } from '../../import/command.ts'
import type { Command, CommandHandler } from '../../import/command.ts'
import { TAGS_PATH } from '../../import/model.ts'
import { renderTags } from './routes.ts'

export const tagSchema = defineFormSchema({
  fields: {
    name: { type: 'text', trim: true, required: true, maxLength: 80 },
    color: { type: 'text', trim: true, pattern: /^#[0-9a-f]{6}$/iu },
  },
  unknown: 'drop',
})
const mergeSchema = defineFormSchema({
  fields: { targetId: { type: 'text', trim: true, required: true } },
  unknown: 'drop',
})

const saved = (command: Command) => goTo(command.page(TAGS_PATH, { notice: 'saved' }))

const save = async (command: Command) => {
  const { ctx, req, form, id, call, page } = command
  const typed = { name: fieldValue(form, 'name'), color: fieldValue(form, 'color') }
  const again = (errors: ReturnType<typeof issuesOf>) =>
    // A new tag has no record to read back: it keeps the id its form was drawn with.
    renderTags(ctx, page(TAGS_PATH, fieldValue(form, 'isNew') ? { dialog: 'new' } : { tagId: id }), req, {
      status: 422,
      errors,
      typed: { id, ...typed },
    })
  const checked = validateForm(tagSchema, typed)
  if (!checked.valid) return again(schemaIssues(checked.issues))
  const result = await call('crm.tag.save', { id, ...checked.values } as Row)
  return refused(result) ? again(issuesOf(result)) : saved(command)
}

const archive = async (command: Command) => {
  const { ctx, req, id, call, page } = command
  const result = await call('crm.tag.archive', { id })
  if (!refused(result)) return saved(command)
  return renderTags(ctx, page(TAGS_PATH, { tagId: id }), req, { status: 422, errors: issuesOf(result) })
}

/** The target chosen for a merge, or the merge dialog again with what is wrong with it. */
const mergeTarget = async ({ ctx, req, form, id, page }: Command) => {
  const checked = validateForm(mergeSchema, { targetId: fieldValue(form, 'targetId') })
  if (checked.valid) return { targetId: fieldValue(form, 'targetId').trim() }
  return {
    answer: await renderTags(ctx, page(TAGS_PATH, { tagId: id, dialog: 'merge' }), req, {
      status: 422,
      errors: schemaIssues(checked.issues),
    }),
  }
}

const reviewMerge = async (command: Command) => {
  const { targetId, answer } = await mergeTarget(command)
  return answer ?? goTo(command.page(TAGS_PATH, { tagId: command.id, dialog: 'merge', targetId }))
}

const merge = async (command: Command) => {
  const { ctx, req, id, call, page } = command
  const { targetId, answer } = await mergeTarget(command)
  if (answer) return answer
  const result = await call('crm.tag.merge', { sourceId: id, targetId })
  if (!refused(result)) return saved(command)
  // Back at the choice of the target, which is what a refused merge names.
  return renderTags(ctx, page(TAGS_PATH, { tagId: id, dialog: 'merge' }), req, {
    status: 422,
    errors: issuesOf(result),
  })
}

export const tagCommands: Record<string, CommandHandler> = {
  saveTag: { grant: 'crm.tag.save', run: save },
  archiveTag: { grant: 'crm.tag.archive', run: archive },
  reviewMergeTag: { grant: 'crm.tag.merge', run: reviewMerge },
  mergeTag: { grant: 'crm.tag.merge', run: merge },
}
