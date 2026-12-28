/**
 * Three peer fields read as one row. A form that did not choose its columns puts a group of
 * exactly three fields across once the design system says there is room; a field that takes a
 * whole row is not one of the three. Dialogs keep the columns they had, and they are drawn
 * synchronously, so whoever draws one says so around the call.
 */
let dialogs = 0

export const inDialog = <T>(render: () => T): T => {
  dialogs++
  try {
    return render()
  } finally {
    dialogs--
  }
}

export const threeAcross = (fields: ReadonlyArray<{ span?: string; fields?: unknown }>): boolean =>
  dialogs === 0 && fields.filter((field) => field.span !== 'full' && !field.fields).length === 3
