import type { Translator } from '@faifoapp/ketjs'
import { formRefusal } from '../../backend/forms.ts'
import { posRefusalWords } from '../refusals.ts'

type WriteResult = { ok?: boolean; errors?: readonly { field?: string; message: string }[] }

/** POS domain commands return addressed refusals as well as form-schema issues. */
export const posFormRefusal = (t: Translator) => {
  const refusal = formRefusal(t)
  const fieldErrors = new Map<string, string>()
  return {
    ...refusal,
    /** `alias` names the form's field for a refusal the domain addresses to another name. */
    accept(
      result: unknown,
      fields: Record<string, unknown>,
      alias: Readonly<Record<string, string>> = {},
    ): boolean {
      const answer = result as WriteResult | null
      if (answer?.ok) return true
      for (const { field: named, message } of answer?.errors ?? []) {
        const field = named === undefined ? undefined : (alias[named] ?? named)
        const words = posRefusalWords(t, message)
        if (field && Object.hasOwn(fields, field)) fieldErrors.set(field, words)
        else refusal.add([words])
      }
      if (!fieldErrors.size && !refusal.refused()) refusal.add([t('pos_backend.form.refused')])
      return false
    },
    refused: () => fieldErrors.size > 0 || refusal.refused(),
    error: (field: string) => refusal.error(field) ?? fieldErrors.get(field) ?? null,
  }
}

export type PosRefusal = ReturnType<typeof posFormRefusal>
