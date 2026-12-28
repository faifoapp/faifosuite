import type { TemplateResult } from '@faifoapp/ketjs-view'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { FAIFO_GRID_NO_CHANGES, type FaifoGridIslandConfig } from 'faifo-design'
import {
  RECORD_COMMAND_FIELD,
  recordIsland,
  type RecordContext,
} from '../../../../ui/client/record-runtime.tsx'
import { recordActions as RecordActions, type RecordFormOptions } from '../../../../ui/form.tsx'
import { RecordForm } from '../../../../ui/page-kit.ts'
import { gridIsland } from './grid.tsx'

/** What the record runtime knows of a form being filled in; null in the document the server renders. */
export type PageFormState = Pick<RecordContext<unknown>, 'draft' | 'draftChecked' | 'fieldError' | 'busy'>

/** The parts of a record page its document and its runtime both draw. */
export type PageParts = {
  title: string
  status?: TemplateResult
  actions?: JSXChild
  body: () => TemplateResult
}

/** A page's forms: native in the document, commands of the record runtime once it has taken over. */
export const pageForms = (state: PageFormState | null, version?: unknown) => {
  // The runtime sends the revision itself, from the record it last read.
  const native: Record<string, string> = version == null ? {} : { version: String(version) }
  return {
    Form: ({ command, ...form }: RecordFormOptions & { command: string }) =>
      state ? (
        <RecordForm
          {...form}
          errors={undefined}
          hidden={{ ...form.hidden, [RECORD_COMMAND_FIELD]: command }}
          fields={form.fields.map((field) => ({
            ...field,
            value:
              field.type === 'checkbox'
                ? state.draftChecked(field.name, '1', field.value === true)
                : state.draft(field.name, String(field.value ?? '')),
            error: state.fieldError(field.name),
          }))}
        />
      ) : (
        <RecordForm {...form} hidden={{ ...native, ...form.hidden }} />
      ),
    Actions: (props: Parameters<typeof RecordActions>[0]) => (
      <RecordActions
        {...props}
        hidden={{ ...(state ? { [RECORD_COMMAND_FIELD]: 'apply' } : native), ...props.hidden }}
      />
    ),
    /** `posted` is what a refused native submit sent, so its rows show again. */
    Grid: ({ id, config, posted }: { id: string; config: FaifoGridIslandConfig; posted?: string }) =>
      state
        ? recordIsland('backend.ket-grid', {
            id,
            config:
              config.name && !config.readOnly
                ? { ...config, carry: state.draft(config.name, FAIFO_GRID_NO_CHANGES) }
                : config,
          })
        : gridIsland(id, posted ? { ...config, carry: posted } : config),
  }
}
