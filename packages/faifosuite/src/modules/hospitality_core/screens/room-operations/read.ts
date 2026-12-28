import { randomUUID } from 'node:crypto'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { dateKeyIn } from '../../calendar.ts'
import type { OperationResult } from '../request/common.tsx'
import { operationErrors } from '../request/common.tsx'
import { roomCommand } from './commands.ts'
import type { RoomCapabilities, RoomOperationsRecord, RoomWork } from './work.ts'

type Req = Parameters<Route>[1]

const COMMANDS = ['blockRoom', 'reopenRoom', 'inspectRoom', 'completeRoomCleaning'] as const

/** The room's operations, or nothing for a reader who may not see them or a room outside their scope. */
export const readRoomWork = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  id: string,
  refused: { errors: readonly string[]; attempted?: Record<string, string> },
  address = url.pathname + url.search,
): Promise<RoomWork | undefined> => {
  if (!(await ctx.allows('hospitality_core.getRoomOperationsRecord', url, req))) return undefined
  const [record, can] = await Promise.all([
    ctx.call('hospitality_core.getRoomOperationsRecord', { id }, url, req) as Promise<RoomOperationsRecord>,
    Promise.all(
      COMMANDS.map(async (name) => [name, await ctx.allows(`hospitality_core.${name}`, url, req)] as const),
    ),
  ])
  if (!record.room || !record.property) return undefined
  return {
    room: record.room,
    property: record.property,
    blocks: record.blocks,
    history: record.history,
    can: Object.fromEntries(can) as RoomCapabilities,
    address,
    today: dateKeyIn(new Date(), record.property.timezone),
    requestKey: randomUUID(),
    ...refused,
  }
}

type RoomCommandOutcome = { ok: true } | { ok: false; dialog: string; errors: string[] }

/** Run the command a form asks for, or nothing when it names none of the room's commands. */
export const runRoomCommand = async (
  ctx: ServeContext,
  url: URL,
  req: Req,
  roomId: string,
  form: Record<string, string>,
): Promise<RoomCommandOutcome | undefined> => {
  const command = roomCommand(roomId, form)
  if (!command) return undefined
  const { fn, dialog, input } = command
  if (!input)
    return {
      ok: false,
      dialog,
      errors: [ctx.translate(ctx.localeOf(url, req))('hospitality_core.validation.date')],
    }
  const result = (await ctx.call(`hospitality_core.${fn}`, input, url, req)) as OperationResult
  return result.ok ? { ok: true } : { ok: false, dialog, errors: operationErrors(ctx, url, req, result) }
}
