import { defineRecordPageIsland } from '../../../ui/record-islands.tsx'

const client = 'pos-record-pages.mjs'

/** The record pages of the module. One bundle holds them all (`record-pages.ts`). */
export const posRecordIslands = {
  'pos.order': defineRecordPageIsland({ kind: 'pos.order', client, export: 'posOrderPage' }),
  'pos.session': defineRecordPageIsland({ kind: 'pos.session', client, export: 'posSessionPage' }),
  'pos.register': defineRecordPageIsland({ kind: 'pos.register', client, export: 'posRegisterPanel' }),
  'pos.configuration': defineRecordPageIsland({
    kind: 'pos.configuration',
    client,
    export: 'posConfigurationPage',
  }),
  'pos.session-create': defineRecordPageIsland({
    kind: 'pos.sessionCreate',
    client,
    export: 'posSessionCreatePage',
  }),
  'pos.method-create': defineRecordPageIsland({
    kind: 'pos.methodCreate',
    client,
    export: 'posMethodCreatePage',
  }),
  'pos.method-link': defineRecordPageIsland({
    kind: 'pos.methodLink',
    client,
    export: 'posMethodLinkPage',
  }),
}

export type PosRecordIsland = keyof typeof posRecordIslands
