import type { JSXChild } from '@faifoapp/ketjs-view'

// The elements the CRM sales screens draw around their design-system patterns: the native command
// form and the marks its runtime finds it by, the drag-and-drop board and its lanes, a card's one
// line, and the host of an island another module draws. They live in the kit so the module composes
// them instead of writing markup.

/** The hidden values a command form posts. */
export const HiddenFields = (props: { fields: Record<string, string> }) => (
  <>
    {Object.entries(props.fields).map(([name, value]) => (
      <input autocomplete="off" type="hidden" name={name} value={value} />
    ))}
  </>
)

/** A command form of a sales screen; `formKey` is how the page's script finds it. */
export const CommandPostForm = (props: {
  id: string
  formKey: string
  action: string
  hidden?: boolean
  novalidate?: boolean
  children?: JSXChild
}) => (
  <form
    id={props.id}
    data-crm-form={props.formKey}
    action={props.action}
    method="post"
    hidden={props.hidden}
    novalidate={props.novalidate}
  >
    {props.children}
  </form>
)

/** A form that only carries the ticked rows: the controls name it through `form={id}`. */
export const SelectionForm = (props: { id: string; action: string }) => (
  <form hidden id={props.id} action={props.action} method="get" />
)

/** Around the button that moves a refused draft onto the latest version. */
export const AdoptDraft = (props: { formKey: string; children?: JSXChild }) => (
  <span data-crm-adopt={props.formKey}>{props.children}</span>
)

/** A card's line: who it is for, and the figure that matters. */
export const CardLine = (props: { label: JSXChild; value: JSXChild }) => (
  <span data-crm-card-line="">
    <span>{props.label}</span>
    <strong>{props.value}</strong>
  </span>
)

/** The lanes side by side; it takes focus so it can be scrolled with the keyboard. */
export const StageBoard = (props: { label: string; children?: JSXChild }) => (
  <div data-crm-board="" role="region" aria-label={props.label} tabindex="0">
    {props.children}
  </div>
)

/** One stage's lane, which the drag-and-drop finds by its stage. */
export const StageLane = (props: { stage: string; folded: boolean; children?: JSXChild }) => (
  <div data-crm-lane="" data-crm-stage={props.stage} data-folded={props.folded ? 'true' : 'false'}>
    {props.children}
  </div>
)

/** The host of an island that reads and draws its own part of a record. */
export const RelatedIsland = (props: { island: string; data: Record<string, unknown> }) => (
  <ket-island
    data-island={props.island}
    data-props={JSON.stringify(props.data)}
    data-crm-related=""
  ></ket-island>
)
