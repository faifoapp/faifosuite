// What can be done to a batch: stop, resume, undo and tag its records.
import { defineFormSchema, validateForm } from '@faifoapp/ketjs-view'
import type { Row } from '@faifoapp/ketjs'
import { goTo, issuesOf, refused, schemaIssues } from '../../import/command.ts'
import type { Command, CommandHandler } from '../../import/command.ts'
import { batchPath } from '../../import/model.ts'
import type { ImportIssue } from '../../import/model.ts'
import { renderBatch } from './routes.ts'

const tagsSchema = defineFormSchema({
  fields: { tags: { type: 'text', required: true } },
  unknown: 'drop',
})

const again = ({ ctx, req, id, page }: Command, errors: ImportIssue[], params: Record<string, string> = {}) =>
  renderBatch(ctx, page(batchPath(id), params), req, id, { status: 422, errors })

/** A command on the batch itself, sent with the version its page showed. */
const change =
  (grant: string): CommandHandler['run'] =>
  async (command) => {
    const { id, version, call, page } = command
    const result = await call(grant, { id, version })
    return refused(result) ? again(command, issuesOf(result)) : goTo(page(batchPath(id)))
  }

const tagBatch = async (command: Command) => {
  const { id, form, call, page } = command
  const names = (form.tags ?? []).filter(Boolean)
  const checked = validateForm(tagsSchema, { tags: names.join(',') })
  if (!checked.valid) return again(command, schemaIssues(checked.issues), { dialog: 'tags' })
  const result = await call('crm.import.tag', { id, names } as unknown as Row)
  return refused(result)
    ? again(command, issuesOf(result), { dialog: 'tags' })
    : goTo(page(batchPath(id), { notice: 'saved' }))
}

export const batchCommands: Record<string, CommandHandler> = {
  stop: { grant: 'crm.import.stop', run: change('crm.import.stop') },
  resume: { grant: 'crm.import.resume', run: change('crm.import.resume') },
  undo: { grant: 'crm.import.undo', run: change('crm.import.undo') },
  batchTags: { grant: 'crm.import.tag', run: tagBatch },
}
