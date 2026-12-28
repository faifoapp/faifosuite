import { formatMoney } from '../../../../ui/index.ts'
import { viewerOf, type AnyRow } from '../../../backend/screen.ts'
import type { PosList } from '../../shared/list.ts'
import { listOf, namesOf } from '../../shared/read.ts'
import { configurationCreate } from '../configuration-create/routes.ts'
import { configurationListView } from './columns.ts'
import { posConfigurationListSearch } from './spec.ts'

export const configurationsList: PosList = {
  ...configurationListView,
  spec: posConfigurationListSearch,
  permission: 'pos.listConfigs',
  creates: [{ step: 'new', permission: 'pos.saveConfig', label: 'pos_backend.action.newConfig' }],
  post: configurationCreate.page,
  view: (_, row) => ({
    id: String(row.id),
    name: String(row.name),
    warehouse: String(row.warehouseName ?? row.warehouseId),
    difference: formatMoney(_, row.maximumDifference, row.currency),
  }),
  rows: async (ctx, url, req) => {
    const [configs, warehouses, pricelists, companies, viewer] = await Promise.all([
      ctx.call('pos.listConfigs', {}, url, req) as Promise<AnyRow[]>,
      listOf(ctx, url, req, 'stock.listWarehouses'),
      listOf(ctx, url, req, 'pricing.listPricelists'),
      listOf(ctx, url, req, 'company.listCompanies'),
      viewerOf(ctx, url, req),
    ])
    const names = namesOf(warehouses)
    const currencies = new Map(pricelists.map((row) => [String(row.id), row.currency]))
    const own = companies.find((company) => company.id === viewer?.company)?.currency
    return configs.map((row) => ({
      ...row,
      warehouseName: names.get(String(row.warehouseId)),
      currency: currencies.get(String(row.pricelistId)) ?? own,
    }))
  },
}
