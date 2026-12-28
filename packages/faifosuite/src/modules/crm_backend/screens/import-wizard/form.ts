// The wizard's commands: upload, column mapping, rules and start. Each step saves the draft; a refusal
// draws the same step again with what was typed.
import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { Row } from '@faifoapp/ketjs'
import { defineFormSchema, validateForm } from '@faifoapp/ketjs-view'
import { defaultImportRules, importNameKey } from '../../../crm/import-contract.ts'
import type { ImportRules } from '../../../crm/import-contract.ts'
import { goTo, isOn, issuesOf, refused, schemaIssues, fieldValue } from '../../import/command.ts'
import type { Command, CommandHandler } from '../../import/command.ts'
import { WIZARD_PATH, batchPath, readObject, records } from '../../import/model.ts'
import type { ImportIssue } from '../../import/model.ts'
import { renderWizard } from './routes.ts'

const uploadSchema = defineFormSchema({
  fields: { name: { type: 'text', trim: true, maxLength: 240 } },
  unknown: 'drop',
})
const rulesSchema = defineFormSchema({
  fields: {
    kind: { type: 'text', required: true, oneOf: ['lead', 'opportunity'] },
    assignment: { type: 'text', required: true, oneOf: ['rules', 'team', 'person', 'unassigned'] },
    duplicate: { type: 'text', required: true, oneOf: ['merge', 'skip', 'create'] },
    due: { type: 'text', oneOf: ['two-hours', 'today', 'tomorrow'] },
    source: { type: 'text', trim: true, maxLength: 240 },
    medium: { type: 'text', trim: true, maxLength: 240 },
    campaign: { type: 'text', trim: true, maxLength: 240 },
    newTag: { type: 'text', trim: true, maxLength: 80 },
  },
  unknown: 'drop',
})
const required = (field: string): ImportIssue => ({ field, code: 'validation.required' })

const upload = async ({ ctx, req, form, id, call, page }: Command) => {
  const typed = {
    name: fieldValue(form, 'name'),
    paste: fieldValue(form, 'paste'),
    header: isOn(fieldValue(form, 'header')),
    filename: fieldValue(form, 'filename'),
  }
  const again = (errors: ImportIssue[]) =>
    renderWizard(ctx, page(WIZARD_PATH), req, { status: 422, errors, typed })
  const checked = validateForm(uploadSchema, { name: typed.name })
  const errors = schemaIssues(checked.issues)
  const content = fieldValue(form, 'content') || Buffer.from(typed.paste).toString('base64')
  if (!content) errors.unshift({ field: 'file', code: 'crm.import.empty' })
  if (errors.length) return again(errors)
  const result = await call('crm.import.upload', {
    id: id || randomUUID(),
    name: typed.name,
    filename: typed.filename || 'clipboard.csv',
    content,
    header: typed.header,
  })
  return refused(result)
    ? again(issuesOf(result))
    : goTo(page(WIZARD_PATH, { id: result.id, step: 'mapping' }))
}

/** The draft a step belongs to, with its rules. */
const draftOf = async ({ call, id }: Command) => {
  const batch = (await call('crm.import.get', { id })).batch as Row | undefined
  return batch ? { batch, rules: readObject<ImportRules>(batch.rules, defaultImportRules()) } : null
}

const mapping = async (command: Command) => {
  const { ctx, req, form, id, version, intent, call, page } = command
  const draft = await draftOf(command)
  if (!draft) return text('Not found', { status: 404 })
  const { batch, rules } = draft
  const columns = readObject<string[]>(batch.headers, []).map((_, index) => fieldValue(form, `map.${index}`))
  for (const [kind, field] of [
    ['recordTags', 'tagValues'],
    ['customerLabels', 'customerLabelValues'],
  ] as const)
    rules[field] = {
      ...rules[field],
      ...Object.fromEntries(
        readObject<string[]>(batch[field], []).map((name, index) => [
          name,
          fieldValue(form, `${kind}.${index}`),
        ]),
      ),
    }
  const result = await call('crm.import.configure', {
    id,
    version,
    mapping: columns,
    rules,
    ...(intent === 'sheet' ? { sheet: fieldValue(form, 'sheet') } : {}),
  })
  if (refused(result))
    return renderWizard(ctx, page(WIZARD_PATH, { id, step: 'mapping' }), req, {
      status: 422,
      errors: issuesOf(result),
      attempted: { mapping: columns, rules },
    })
  const step = ['mapping', 'sheet'].includes(intent) ? 'mapping' : 'rules'
  return goTo(page(WIZARD_PATH, { id, step }))
}

const rules = async (command: Command) => {
  const { ctx, req, form, id, version, intent, call, allows, page } = command
  const draft = await draftOf(command)
  if (!draft) return text('Not found', { status: 404 })
  const stored = draft.rules
  // A choice hidden by another one is not posted; it keeps what the draft holds.
  const attempted: ImportRules = {
    ...stored,
    kind: fieldValue(form, 'kind') as ImportRules['kind'],
    source: fieldValue(form, 'source').trim(),
    medium: fieldValue(form, 'medium').trim(),
    campaign: fieldValue(form, 'campaign').trim(),
    assignment: fieldValue(form, 'assignment') as ImportRules['assignment'],
    teamId: form.teamId ? fieldValue(form, 'teamId') : stored.teamId,
    assigneeUserId: form.assigneeUserId ? fieldValue(form, 'assigneeUserId') : stored.assigneeUserId,
    duplicate: fieldValue(form, 'duplicate') as ImportRules['duplicate'],
    tags: [...(form.tags ?? [])],
    firstTask: isOn(fieldValue(form, 'firstTask')),
    due: (fieldValue(form, 'due') || stored.due) as ImportRules['due'],
  }
  const newTag = fieldValue(form, 'newTag').trim().replace(/\s+/gu, ' ')
  const checked = validateForm(rulesSchema, { ...attempted, newTag })
  const errors = schemaIssues(checked.issues)
  if (intent === 'addTag') {
    if (!(await allows('crm.tag.save'))) return text('Forbidden', { status: 403 })
    if (!newTag) errors.push(required('newTag'))
    else if (!errors.length) {
      const known = records((await call('crm.import.options', {})).tags).find(
        (tag) => importNameKey(tag.name) === importNameKey(newTag),
      )
      if (!attempted.tags.some((tag) => importNameKey(tag) === importNameKey(newTag)))
        attempted.tags.push(String(known?.name || newTag))
    }
  }
  if (intent === 'next') {
    if (attempted.assignment === 'team' && !attempted.teamId) errors.push(required('teamId'))
    if (attempted.assignment === 'person' && !attempted.assigneeUserId)
      errors.push(required('assigneeUserId'))
  }
  const again = (issues: ImportIssue[]) =>
    renderWizard(ctx, page(WIZARD_PATH, { id, step: 'rules' }), req, {
      status: 422,
      errors: issues,
      attempted: { rules: attempted, newTag },
    })
  if (errors.length) return again(errors)
  const result = await call('crm.import.configure', {
    id,
    version,
    rules: attempted as unknown as Row,
    review: intent === 'next',
  })
  return refused(result)
    ? again(issuesOf(result))
    : goTo(page(WIZARD_PATH, { id, step: intent === 'next' ? 'review' : 'rules' }))
}

const start = async ({ ctx, req, id, version, call, page }: Command) => {
  const result = await call('crm.import.start', { id, version })
  return refused(result)
    ? renderWizard(ctx, page(WIZARD_PATH, { id, step: 'review' }), req, {
        status: 422,
        errors: issuesOf(result),
      })
    : goTo(page(batchPath(id)))
}

export const wizardCommands: Record<string, CommandHandler> = {
  upload: { grant: 'crm.import.upload', run: upload },
  mapping: { grant: 'crm.import.configure', run: mapping },
  rules: { grant: 'crm.import.configure', run: rules },
  start: { grant: 'crm.import.start', run: start },
}
