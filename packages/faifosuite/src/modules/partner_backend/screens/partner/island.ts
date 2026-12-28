import { defineRecordPageIsland } from '../../../../ui/record-islands.tsx'
import { PARTNER_KIND } from '../../paths.ts'

export const partnerPageIsland = defineRecordPageIsland({
  kind: PARTNER_KIND,
  client: 'partner-page.mjs',
  export: 'partnerPage',
})
