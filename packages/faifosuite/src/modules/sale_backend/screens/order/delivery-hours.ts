// The hours an order is promised for, as the form's two clocks and as the one value an order keeps.

export const deliveryHours = (window: unknown) => {
  const [commitmentFrom = '', commitmentTo = ''] = String(window ?? '').split('-')
  return { commitmentFrom, commitmentTo }
}

/** An end without a start is sent as typed, so the server refuses it instead of dropping it. */
export const deliveryWindow = (from: string, to: string): string | null =>
  to ? `${from}-${to}` : from || null

/** A refused window shows on the clock that starts it: the form has no field of that name. */
export const deliveryIssueField = (field: string) => (field === 'commitmentWindow' ? 'commitmentFrom' : field)

const text = (form: FormData, name: string) => String(form.get(name) ?? '')

/** The window the form holds; a form without the clocks says nothing about the hours. */
export const postedWindow = (form: FormData): { commitmentWindow?: string | null } =>
  form.has('commitmentFrom') || form.has('commitmentTo')
    ? { commitmentWindow: deliveryWindow(text(form, 'commitmentFrom'), text(form, 'commitmentTo')) }
    : {}

/** The words for the card and the ribbon, where the form has them. */
export const postedWords = (form: FormData) =>
  Object.fromEntries(
    ['cardMessage', 'ribbonText'].flatMap((name) =>
      form.has(name) ? [[name, text(form, name).trim() || null]] : [],
    ),
  )
