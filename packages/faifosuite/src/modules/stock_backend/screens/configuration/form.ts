import { defineFormSchema } from '@faifoapp/ketjs-view'
import type { ConfigurationField } from './fields.ts'

/**
 * What a configuration form must hold, read from its own fields: those marked required. A field fixed on
 * create is not sent again, so only the function judges it. The other values keep the shape they were
 * posted in, which the function reads.
 */
export const configurationForm = (fields: readonly ConfigurationField[]) =>
  defineFormSchema({
    fields: Object.fromEntries(
      fields
        .filter((field) => field.required && !field.fixed && !field.multiple)
        // A picked id is compared as it is; typed text that is only spaces counts as empty.
        .map((field) => [
          field.name,
          { type: 'text', required: true, trim: !(field.lookup || field.choices) } as const,
        ]),
    ),
  })
