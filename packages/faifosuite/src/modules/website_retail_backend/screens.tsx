import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { Badge } from 'faifo-design'
import {
  actionGroup,
  button,
  dataTable,
  emptyState,
  linkButton,
  ListPage,
  Notice,
  RecordForm,
  RecordPage,
  shell,
  stack,
  Surface,
} from '../../ui/index.ts'
import type { Frame } from '../../ui/index.ts'
import { ListHelp, RecordHelp } from './help.tsx'

type Named = { id: string; name: string; active: boolean }
export type SellingForm = {
  pricelistId: string
  warehouseId: string
  defaultUomId: string
  orderPolicy: string
  active: boolean
  chatPrices: boolean
}
export type SellingSite = {
  siteId: string
  name: string
  version: string
  missing: Array<'warehouse' | 'unit'>
  settings: (Omit<SellingForm, 'pricelistId'> & { id: string; pricelistId: string | null }) | null
}
export type SellingData = {
  sites: SellingSite[]
  pricelists: Named[]
  warehouses: Named[]
  units: Named[]
  chat: { state: 'none' | 'one' | 'unmarked'; pricelistId: string | null }
}

const t = (_: Translator, key: string, params?: Record<string, string>) =>
  _(`website_retail_backend.${key}`, params)

const lang = (_: Translator): 'vi' | 'en' => (_.locale === 'en' ? 'en' : 'vi')

const stateOf = (_: Translator, site: SellingSite): TemplateResult => {
  const state = site.missing.length ? 'unset' : site.settings?.active ? 'open' : 'paused'
  return (
    <Badge
      label={t(_, `state.${state}`)}
      tone={state === 'open' ? 'positive' : state === 'unset' ? 'danger' : 'warning'}
      value={state}
    />
  )
}

const listName = (_: Translator, rows: Named[], id: string | null | undefined): string => {
  const found = rows.find((row) => row.id === id)
  if (!found) return '—'
  return found.active ? found.name : t(_, 'pricelist.archived', { name: found.name })
}

/** What stops a website from selling, or from selling by the price staff mean it to. */
const warnings = (_: Translator, data: SellingData, sites: SellingSite[]): TemplateResult[] => [
  ...(data.chat.state === 'unmarked'
    ? [Notice({ tone: 'warning', title: t(_, 'unmarked.title'), message: t(_, 'unmarked.message') })]
    : []),
  ...sites
    .filter((site) => data.pricelists.find((row) => row.id === site.settings?.pricelistId)?.active === false)
    .map((site) =>
      Notice({
        tone: 'warning',
        title: t(_, 'archived.title'),
        message: t(_, 'archived.message', { site: site.name }),
      }),
    ),
]

export const listScreen = (
  _: Translator,
  frame: Frame,
  data: SellingData,
  href: (siteId: string) => string,
): TemplateResult =>
  shell(
    _,
    t(_, 'title'),
    <ListPage
      variant="operational"
      frame={frame}
      title={t(_, 'title')}
      body={stack([
        <ListHelp lang={lang(_)} />,
        ...warnings(_, data, data.sites),
        data.sites.length === 0
          ? emptyState(t(_, 'list.empty'), t(_, 'list.emptyHint'))
          : dataTable(_, {
              rows: data.sites,
              id: (site) => site.siteId,
              rowHref: (site) => href(site.siteId),
              columns: [
                { key: 'site', label: t(_, 'col.site'), priority: 'primary', cell: (site) => site.name },
                {
                  key: 'state',
                  label: t(_, 'col.state'),
                  priority: 'primary',
                  kind: 'status',
                  cell: (site) => stateOf(_, site),
                },
                {
                  key: 'pricelist',
                  label: t(_, 'col.pricelist'),
                  priority: 'primary',
                  cell: (site) =>
                    !site.settings
                      ? '—'
                      : site.settings.pricelistId
                        ? listName(_, data.pricelists, site.settings.pricelistId)
                        : t(_, 'pricelist.none'),
                },
                {
                  key: 'warehouse',
                  label: t(_, 'col.warehouse'),
                  priority: 'tertiary',
                  cell: (site) => listName(_, data.warehouses, site.settings?.warehouseId),
                },
                {
                  key: 'policy',
                  label: t(_, 'col.policy'),
                  priority: 'tertiary',
                  cell: (site) => (site.settings ? t(_, `policy.${site.settings.orderPolicy}`) : '—'),
                },
                {
                  key: 'chat',
                  label: t(_, 'col.chat'),
                  cell: (site) => (site.settings?.chatPrices ? t(_, 'chat.follows') : '—'),
                },
              ],
            }),
      ])}
    />,
    { ...frame, chrome: null, topbar: false },
  )

export const recordScreen = (
  _: Translator,
  frame: Frame,
  o: {
    data: SellingData
    site: SellingSite
    typed: SellingForm | null
    errors: string[]
    saved: boolean
    action: string
    back: string
  },
): TemplateResult => {
  const { data, site } = o
  const form = 'website-selling-form'
  const value: Partial<Omit<SellingForm, 'pricelistId'>> & { pricelistId?: string | null } = o.typed ??
    site.settings ?? { orderPolicy: 'quotation', active: true }
  const choices = (rows: Named[], chosen: string | null | undefined) =>
    rows
      .filter((row) => row.active || row.id === chosen)
      .map((row) => ({ value: row.id, label: listName(_, rows, row.id) }))
  return shell(
    _,
    site.name,
    <RecordPage
      variant="operational"
      frame={frame}
      scope="website-selling-record-page"
      title={site.name}
      status={stateOf(_, site)}
      actions={actionGroup({
        label: t(_, 'section.title'),
        actions: [
          linkButton({ label: t(_, 'action.back'), href: o.back, variant: 'secondary' }),
          button({ label: t(_, 'action.save'), type: 'submit', form, variant: 'primary' }),
        ],
      })}
      body={stack([
        <RecordHelp lang={lang(_)} />,
        ...(o.saved
          ? [Notice({ tone: 'positive', title: t(_, 'saved.title'), message: t(_, 'saved.message') })]
          : []),
        ...(site.missing.length
          ? [
              Notice({
                tone: 'warning',
                title: t(_, 'missing.title'),
                message: t(_, 'missing.message', {
                  items: site.missing
                    .map((item) => t(_, `missing.${item === 'unit' ? 'uom' : item}`))
                    .join(', '),
                }),
              }),
            ]
          : site.settings?.active === false
            ? [Notice({ tone: 'warning', title: t(_, 'paused.title'), message: t(_, 'paused.message') })]
            : []),
        ...warnings(_, data, [site]),
        <Surface
          body={
            <RecordForm
              id={form}
              scope={form}
              action={o.action}
              submit={t(_, 'action.save')}
              submitVariant="primary"
              submitPlacement="external"
              errors={o.errors.length ? o.errors : undefined}
              hidden={{ expectedVersion: site.version }}
              fields={[
                {
                  name: 'pricelistId',
                  label: t(_, 'field.pricelist'),
                  help: t(_, 'field.pricelistHelp'),
                  type: 'select',
                  value: value.pricelistId ?? '',
                  options: [
                    { value: '', label: t(_, 'pricelist.none') },
                    ...choices(data.pricelists, value.pricelistId),
                  ],
                },
                {
                  name: 'warehouseId',
                  label: t(_, 'field.warehouse'),
                  type: 'select',
                  required: true,
                  value: value.warehouseId ?? '',
                  options: [{ value: '', label: '—' }, ...choices(data.warehouses, value.warehouseId)],
                },
                {
                  name: 'defaultUomId',
                  label: t(_, 'field.uom'),
                  help: t(_, 'field.uomHelp'),
                  type: 'select',
                  required: true,
                  value: value.defaultUomId ?? '',
                  options: [{ value: '', label: '—' }, ...choices(data.units, value.defaultUomId)],
                },
                {
                  name: 'orderPolicy',
                  label: t(_, 'field.policy'),
                  type: 'select',
                  value: value.orderPolicy ?? 'quotation',
                  options: ['quotation', 'confirm'].map((policy) => ({
                    value: policy,
                    label: t(_, `policy.${policy}`),
                  })),
                },
                {
                  name: 'active',
                  label: t(_, 'field.active'),
                  help: t(_, 'field.activeHelp'),
                  type: 'checkbox',
                  value: value.active === true,
                },
                {
                  name: 'chatPrices',
                  label: t(_, 'field.chat'),
                  help: t(_, 'field.chatHelp'),
                  type: 'checkbox',
                  value: value.chatPrices === true,
                },
              ]}
            />
          }
        />,
      ])}
    />,
    { ...frame, topbar: false, titled: false },
  )
}
