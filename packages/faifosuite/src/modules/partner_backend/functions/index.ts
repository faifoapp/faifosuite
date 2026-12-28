import type { FnSpec } from '@faifoapp/ketjs'
import { filterFunctions } from './filter.ts'

/** Put the groups of functions together; two groups naming one function is a mistake, not a choice. */
const assemble = (...groups: ReadonlyArray<Record<string, FnSpec>>): Record<string, FnSpec> => {
  const all: Record<string, FnSpec> = {}
  for (const group of groups)
    for (const [name, spec] of Object.entries(group)) {
      if (name in all) throw new Error(`partner_backend declares the function "${name}" twice`)
      all[name] = spec
    }
  return all
}

export const functions = assemble(filterFunctions)
