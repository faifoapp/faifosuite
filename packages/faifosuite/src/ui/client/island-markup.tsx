import type { JSXChild } from '@faifoapp/ketjs-view'

// The few elements a client island draws around its design-system patterns:
// the region its runtime and tests find it by, the polite announcement of
// what a change showed, links the browser follows itself, and the native form
// a bulk action posts. They live in the kit so a module island composes them instead of writing markup.

/** The element an island's controller is found by, `data-<marker>="true"`. */
export const IslandRegion = (props: { marker: string; busy?: boolean; children?: JSXChild }) => {
  const attributes: Record<string, string> = { [`data-${props.marker}`]: 'true' }
  if (props.busy !== undefined) attributes['aria-busy'] = props.busy ? 'true' : 'false'
  return <div {...attributes}>{props.children}</div>
}

/** Read out when it changes, without moving focus. */
export const PoliteStatus = (props: { children?: JSXChild }) => (
  <div role="status" aria-live="polite">
    {props.children}
  </div>
)

/** Links to a file rather than a page: the browser follows them itself, without the shell's navigation. */
export const NativeLinks = (props: { children?: JSXChild }) => <span data-ket-reload>{props.children}</span>

/** A form whose answer is a file: the browser posts it itself, and the page stays as it is. */
export const NativeForm = (props: { children?: JSXChild }) => <div data-ket-reload>{props.children}</div>

/** One of several links of which one is open: it says so, and names the place it opens into. */
export const CurrentLink = (props: {
  href: string
  label: string
  current: boolean
  controls?: string
  marker?: string
}) => (
  <a
    href={props.href}
    aria-current={props.current ? 'true' : 'false'}
    aria-controls={props.controls}
    {...(props.marker ? { [`data-${props.marker}`]: 'true' } : {})}
  >
    {props.label}
  </a>
)

/** A form controls elsewhere on the page submit through `form={id}`; it posts its hidden fields. */
export const HiddenPostForm = (props: {
  id: string
  action: string
  fields: Record<string, string>
  /** Visible controls posted with the hidden fields, such as a confirmation's reason. */
  children?: JSXChild
}) => (
  <form id={props.id} method="post" action={props.action}>
    {Object.entries(props.fields).map(([name, value]) => (
      <input type="hidden" name={name} value={value} autocomplete="off" />
    ))}
    {props.children}
  </form>
)

/** The box a `SessionForm` ticks while it holds a draft, inside the form with this id. */
export const sessionDraftId = (formId: string): string => `${formId}-draft`

/**
 * The form of an island whose fields live in a KetJS form session, shown in a record's dialog.
 *
 * A record dialog asks before it drops what was typed, and finds that by comparing each named control
 * with its first value. A session draws a control's value back as it is typed, so the two never
 * differ: give the fields an empty name and tick the box `sessionDraftId` names while the session is dirty.
 */
export const SessionForm = (props: {
  id: string
  action: string
  dirty: boolean
  onSubmit: (event: Event) => void
  children?: JSXChild
}) => (
  <form
    id={props.id}
    method="post"
    action={props.action}
    novalidate
    data-record-dirty={props.dirty ? 'true' : null}
    onSubmit={props.onSubmit}
  >
    <input
      type="checkbox"
      id={sessionDraftId(props.id)}
      name={sessionDraftId(props.id)}
      autocomplete="off"
      hidden
    />
    {props.children}
  </form>
)
