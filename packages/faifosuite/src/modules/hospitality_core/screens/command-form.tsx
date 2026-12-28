// biome-ignore-all lint/plugin/no-raw-jsx-tag: pending kit work — a form whose submit button stands in a dialog's footer — needs a kit command form
import type { JSXChild } from '@faifoapp/ketjs-view'

/** A POST form named by `id`, whose submit button stands elsewhere, as in the footer of its dialog. */
export const CommandForm = ({
  id,
  action,
  values,
  body,
}: {
  id: string
  action: string
  values: Record<string, string>
  body: JSXChild
}) => (
  <form id={id} method="post" action={action}>
    {Object.entries(values).map(([name, value]) => (
      <input type="hidden" name={name} value={value} autocomplete="off" />
    ))}
    {body}
  </form>
)
