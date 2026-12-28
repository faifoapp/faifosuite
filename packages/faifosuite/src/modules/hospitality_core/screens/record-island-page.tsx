// A page that is one record island, such as a reservation: the island draws its own heading and actions.
import type { ClientPageView } from '../../../ui/client-page.ts'
import { fromMarkup, shell } from '../../../ui/page-kit.ts'

/** The record's title, and the markup of the joint that draws it. */
export type RecordIslandData = { title: string; island: string }

export const recordIslandView: ClientPageView<RecordIslandData> = (_, frame, { title, island }) =>
  shell(_, title, <>{fromMarkup(island)}</>, { ...frame, topbar: false, titled: false })
