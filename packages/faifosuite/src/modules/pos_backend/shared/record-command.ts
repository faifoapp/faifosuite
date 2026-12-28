import type { FormSchema } from '@faifoapp/ketjs-view'
import type { RecordCommand } from '../../../ui/client/record-runtime.tsx'
import type { PosCommandName } from '../commands.ts'
import { COMMAND_PATH } from '../navigation.ts'

/**
 * A record command answered by `commands.ts`. It carries the revision the reader saw, so a change
 * made elsewhere is refused and the page is read again instead of being overwritten.
 */
export const posCommand = <Data extends { revision?: number }>(
  command: PosCommandName,
  form: FormSchema | null,
  options: Partial<Omit<RecordCommand<Data>, 'fn' | 'route' | 'form' | 'input'>> = {},
): RecordCommand<Data> => {
  const names = Object.keys(form?.fields ?? {})
  return {
    route: COMMAND_PATH,
    ...(form ? { form } : {}),
    input: (submitted, c) => ({
      command,
      id: c.id,
      ...(c.data.revision === undefined ? {} : { revision: String(c.data.revision) }),
      ...Object.fromEntries(names.map((name) => [name, submitted.get(name) || undefined])),
    }),
    clearRecordDrafts: names,
    ...options,
  } as RecordCommand<Data>
}
