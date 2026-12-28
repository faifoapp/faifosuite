import type { Translator } from '@faifoapp/ketjs'

export const labelFor = (_: Translator) => (key: string) => _(`sale_backend.invoice.${key}`)
