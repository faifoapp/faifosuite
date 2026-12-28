// biome-ignore-all lint/plugin/no-raw-jsx-tag: pending kit work — a command button or ConfirmDialog submits this hidden form — needs a kit command form
import type { ContentCommand } from '../types.ts'

/** The hidden fields of a command, inside whichever form sends it. */
export const commandFields = ({ fields }: ContentCommand) =>
  Object.entries(fields).map(([name, value]) => (
    <input type="hidden" name={name} value={value} autocomplete="off" />
  ))

/** A form without a face: a menu item or a confirmation submits it by id. */
export const commandForm = (id: string, command: ContentCommand) => (
  <form id={id} action={command.action} method="post" hidden>
    {commandFields(command)}
  </form>
)
