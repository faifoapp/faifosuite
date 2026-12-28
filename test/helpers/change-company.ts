import { contextChanges } from '../../packages/faifosuite/src/ui/client/working-context.ts'

/** What this document counts when another tab changes the company: its `storage` listener, without a browser. */
export const changeCompany = (): void => {
  contextChanges()
  const counted = (document as unknown as Record<symbol, { changes: number }>)[
    Symbol.for('faifosuite.working-context')
  ]!
  counted.changes++
}
