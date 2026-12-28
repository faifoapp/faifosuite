import { Button, Section, Stack, Surface } from 'faifo-design'
import type { FormSchema } from '@faifoapp/ketjs-view'
import { createRecordPageRuntime } from '../../../ui/client/record-page-runtime.ts'
import { RecordFieldForm } from '../../../ui/client/record-form.tsx'
import type { RecordDefinition } from '../../../ui/client/record-runtime.tsx'
import type { PosCommandName } from '../commands.ts'
import { posFieldGrid, type PosField } from './fields.tsx'
import { posPageActions, type PosRecordData } from './record-actions.tsx'
import { posCommand } from './record-command.ts'

export type PosCreateData = PosRecordData & {
  title: string
  /** The form's groups; a short form is one group without a title. */
  sections: Array<{ title?: string; fields: PosField[] }>
}

/** A page that creates one record of the module and returns to its list. */
export const createDefinition = (options: {
  kind: string
  form: string
  path: string
  command: PosCommandName
  schema: FormSchema
  submit: string
  size?: 'large'
  /** Names the form where its list's address answers for more than one. */
  action?: string
}): RecordDefinition<PosCreateData> => ({
  kind: options.kind,
  size: options.size,
  cache: false,
  pageRuntime: () => createRecordPageRuntime({ kind: options.kind }),
  context: { route: () => `${options.path}/context`, query: ['returnTo'] },
  title: (c) => c.data.title,
  pageActions: (c) =>
    posPageActions(c, [
      <Button
        type="submit"
        form={options.form}
        label={c.t(options.submit)}
        variant="primary"
        disabled={c.busy}
      />,
    ]),
  body: (c) => {
    const columns = options.size === 'large' ? 3 : 2
    const groups = c.data.sections.map(({ title, fields }) => {
      const grid = posFieldGrid(c, options.form, fields, columns)
      return title ? <Section title={title} body={grid} /> : grid
    })
    return (
      <Surface
        body={
          <RecordFieldForm
            id={options.form}
            kind={options.kind}
            command="save"
            hidden={options.action ? { action: options.action } : {}}
            noValidate
            fields={[]}
            body={groups.length > 1 ? <Stack divided items={groups} /> : groups[0]}
          />
        }
      />
    )
  },
  commands: {
    save: posCommand(options.command, options.schema, { navigate: (_, c) => c.data.back }),
  },
})
