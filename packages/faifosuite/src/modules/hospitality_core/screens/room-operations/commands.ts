// The room commands both the room board and the room's page post.
import { addCalendarDays } from '../../calendar.ts'

const COMMANDS: Record<string, { fn: string; dialog: string }> = {
  'block-room': { fn: 'blockRoom', dialog: 'block' },
  'reopen-room': { fn: 'reopenRoom', dialog: 'reopen' },
  'inspect-room': { fn: 'inspectRoom', dialog: 'fail' },
  'complete-room-cleaning': { fn: 'completeRoomCleaning', dialog: 'cleaned' },
}

const isDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value

type RoomCommand = {
  fn: string
  /** The dialog a refusal reopens. */
  dialog: string
  /** Nothing when the form's last day is not a date. */
  input: Record<string, unknown> | null
}

/** The command a posted form asks for, or nothing when it names none of them. */
export const roomCommand = (roomId: string, form: Record<string, string>): RoomCommand | undefined => {
  const command = COMMANDS[form.operation ?? '']
  if (!command) return undefined
  const { fn } = command
  const dialog = fn === 'inspectRoom' && form.passed === '1' ? 'pass' : command.dialog
  const outOfOrder = form.kind === 'ooo'
  const until = form.until ?? ''
  if (fn === 'blockRoom' && outOfOrder && !isDate(until)) return { fn, dialog, input: null }
  return {
    fn,
    dialog,
    input: {
      roomId,
      expectedVersion: Number(form.expectedVersion),
      requestKey: form.requestKey,
      ...(fn === 'blockRoom'
        ? {
            kind: form.kind,
            dateFrom: form.dateFrom,
            // The form names the last day the room is out; the block ends the morning after.
            dateTo: outOfOrder ? addCalendarDays(until, 1) : form.dateTo,
            backLocal: form.backLocal || undefined,
            reason: form.reason,
          }
        : {}),
      ...(fn === 'reopenRoom' ? { id: form.id } : {}),
      ...(fn === 'inspectRoom' ? { passed: form.passed === '1', reason: form.reason || undefined } : {}),
    },
  }
}
