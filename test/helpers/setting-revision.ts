import type { Row } from '@faifoapp/ketjs'

type Call = (name: string, input: Record<string, unknown>) => Promise<unknown>

const LISTS: Record<string, string> = {
  'account.saveTax': 'account.listTaxes',
  'account.saveAccount': 'account.listAccounts',
  'account.saveJournal': 'account.listJournals',
}

/**
 * The version input of someone who read an accounting setting just before editing it. The commands
 * refuse an edit that names no version; a case about concurrent editors names its own.
 */
export async function asRead(call: Call, save: string, id?: string): Promise<{ expectedRevision: number }> {
  const held = LISTS[save]
    ? ((await call(LISTS[save], { includeArchived: true })) as Row[]).find((row) => row.id === id)
    : ((await call(
        save === 'account.saveDefaults' ? 'account.getDefaults' : 'account.getPeriodPolicy',
        {},
      )) as Row)
  if (!held) throw new Error(`${save}: nothing is held to edit`)
  return { expectedRevision: Number(held.revision ?? 0) }
}
