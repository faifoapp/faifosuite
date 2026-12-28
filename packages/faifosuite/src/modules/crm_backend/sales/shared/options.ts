// The people and teams a reader may filter by.
import type { SalesModel } from './types.ts'

type Say = (vi: string, en: string) => string
type Choice = { id: string; label: string }

export const ownerOptions = (model: SalesModel, t: Say, unassigned = false): Choice[] => [
  { id: 'me', label: t('Của tôi', 'Mine') },
  ...(unassigned ? [{ id: 'none', label: t('Chưa phân công', 'Unassigned') }] : []),
  ...model.people.map((person) => ({ id: person.id, label: person.name })),
]
export const teamOptions = (model: SalesModel): Choice[] =>
  model.teams.map((team) => ({ id: team.id, label: team.name }))
