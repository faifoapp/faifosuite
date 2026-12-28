import type { Translator } from '@faifoapp/ketjs'
import { inline, Metric } from '../../../../../ui/page-kit.ts'
import type { CatalogRow } from '../../types.ts'

/** The catalogue in use: its version, how many divisions it has and whose codes they carry. */
export const catalogFacts = (_: Translator, catalog: CatalogRow) =>
  inline([
    <Metric label={_('address_backend.field.version')} value={catalog.version} />,
    <Metric
      label={_('address_backend.field.records')}
      value={catalog.recordCount == null ? '—' : String(catalog.recordCount)}
    />,
    <Metric label={_('address_backend.field.codeSystem')} value={catalog.codeSystem ?? '—'} />,
  ])
