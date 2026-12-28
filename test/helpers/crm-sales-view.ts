import type { Row } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { salesScreenIsland } from '../../packages/faifosuite/src/modules/crm_backend/sales/screens.ts'
import { createFormHost } from '../../packages/faifosuite/src/modules/crm_backend/sales/shared/form-host.ts'
import { createKit } from '../../packages/faifosuite/src/modules/crm_backend/sales/shared/kit.tsx'
import type {
  Lang,
  SalesModel,
  SalesScreenId,
} from '../../packages/faifosuite/src/modules/crm_backend/sales/shared/types.ts'

const screenOf = (query: string) => new URLSearchParams(query).get('screen') as SalesScreenId

/** A sales screen as its route first draws it, from a model the read answered. */
export const drawSales = (model: Row, query: string, lang: Lang = 'vi'): string => {
  const island = salesScreenIsland({
    key: 'test',
    screen: screenOf(query),
    query,
    lang,
    model: model as unknown as SalesModel,
    labels: {} as Parameters<typeof salesScreenIsland>[0]['labels'],
  })
  try {
    return renderToString(island.view())
  } finally {
    island.dispose?.()
  }
}

/** What a sales screen draws its parts with. */
export const salesKit = (model: Row, query: string, lang: Lang = 'vi') =>
  createKit(model as unknown as SalesModel, {
    screen: screenOf(query),
    query,
    lang,
    forms: createFormHost({
      action: '/admin/crm/sales/command',
      lang,
      landed: () => {},
      refresh: async () => {},
    }),
    notice: null,
    refusal: null,
    requestId: 'test',
    failure: null,
  })
