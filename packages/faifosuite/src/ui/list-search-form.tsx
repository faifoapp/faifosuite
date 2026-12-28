// The search of a list whose address repeats a name. faifo-design's ListChrome sends one hidden value for
// each name, so a reader's second company or branch would be lost; this form takes ordered pairs instead.

import { Button } from 'faifo-design'

/** A GET search that looks like ListChrome's own; pass it to ListChrome as `query`. */
export const ListSearchForm = ({
  id,
  action,
  keep,
  name = 'q',
  value,
  label,
  submitLabel,
}: {
  id: string
  /** The list's path. A GET form drops the query of its action, so `keep` carries it. */
  action: string
  /** The scope and filters to send again, one pair for each value. */
  keep: ReadonlyArray<readonly [name: string, value: string]>
  name?: string
  value: string
  label: string
  submitLabel: string
}) => (
  <form data-ui="list-search" class="fd-list-search" action={action} method="get" role="search">
    {keep.map(([field, kept]) => (
      <input type="hidden" name={field} value={kept} autocomplete="off" />
    ))}
    <label data-ui="list-search-label" class="fd-list-search-label" for={id}>
      {label}
    </label>
    <input
      data-ui="list-search-input"
      class="fd-list-search-input"
      id={id}
      type="search"
      name={name}
      value={value}
      placeholder={label}
      autocomplete="off"
    />
    <span data-ui="list-search-submit" class="fd-list-search-submit">
      <Button type="submit" label={submitLabel} variant="tertiary" />
    </span>
  </form>
)
