// The product page, client side: the entry of the `product-template.mjs` bundle
// (tools/build-backend-client.mjs). The definition below names the record's context
// route, cards, dialogs and commands; the FaifoSuite record runtime renders it as a page.
// Views are in the sibling files: view.tsx composes the cards, sidebar.tsx the rail,
// dialogs.tsx the nested steps, commands.ts what each submit sends.

import { ActionGroup, Badge } from 'faifo-design'
import type { RecordDefinition } from '../../../../ui/client/record-runtime.tsx'
import { createRecordPage } from '../../../../ui/client/record-runtime.tsx'
import { createProductRecordRuntime } from '../cache-record.ts'
import { productCacheChanged } from '../cache.ts'
import { templateProjection } from '../cache-projection.ts'
import type { RecordPageIslandProps } from '../../../../ui/record-islands.tsx'
import { productRecordPageLabels, TEMPLATE_RECORD_LABELS } from './labels.ts'
import { commands, createdTemplate } from './commands.ts'
import {
  addPackagingDialog,
  closeButton,
  confirmDialog,
  guarded,
  levelsDialog,
  packagingBarcodeDialog,
  submitButton,
} from './components/dialogs.tsx'
import { packagingOf } from './components/inventory-card.tsx'
import { PATH, can, pageLang, status, t } from './shared.ts'
import { aside } from './components/sidebar.tsx'
import { warehouseOf } from './stock-levels.ts'
import type { TemplateModalData } from './types.ts'
import { body, pageActions } from './view.tsx'

export const productTemplateDefinition: RecordDefinition<TemplateModalData> = {
  kind: 'product.template',
  labels: () => TEMPLATE_RECORD_LABELS[pageLang()],
  size: 'large',
  // An attribute made or changed in its modal over this page (P27) shows at once, under what was typed.
  refreshOn: ['product.attribute'],
  observeDrafts: ['taxId'],
  context: {
    route: (id, creating) => {
      // A page opening afresh starts a fresh create; a retry keeps the id it minted.
      if (creating) createdTemplate.reset()
      return `${PATH(creating ? 'new' : id)}/context?lang=${pageLang()}`
    },
    query: ['company', 'branch', 'duplicate'],
  },
  title: (c) => (c.creating ? t(c, 'create') : c.data.record.name),
  status: (c) =>
    c.creating ? (
      ''
    ) : (
      <Badge label={t(c, `status.${status(c)}`)} tone={status(c) === 'active' ? 'positive' : 'neutral'} />
    ),
  body,
  pageAside: aside,
  pageAsideLabel: (c) => t(c, 'summary'),
  pageActions,
  actions: pageActions,
  dialogs: {
    archive: confirmDialog('archive', {
      permission: 'archive',
      variant: 'destructive',
      message: 'archiveBody',
    }),
    restore: confirmDialog('restore', { permission: 'archive', variant: 'primary', message: 'restoreBody' }),
    addPackaging: guarded((c) => can(c, 'addPackaging'), {
      title: (c) => t(c, 'addPackaging'),
      size: 'small',
      view: addPackagingDialog,
      actions: (c) => (
        <ActionGroup
          actions={[
            closeButton(c),
            (c.data.packagingChoices ?? []).length
              ? submitButton(c, 'product-add-packaging', 'addPackaging', t(c, 'addPackaging'))
              : '',
          ].filter(Boolean)}
        />
      ),
    }),
    packagingBarcode: guarded((c) => can(c, 'packagingBarcodes') && !c.data.hasVariants, {
      title: (c) => t(c, 'editPackagingBarcodeTitle', { name: packagingOf(c)?.name ?? '' }),
      size: 'small',
      view: packagingBarcodeDialog,
      actions: (c) => (
        <ActionGroup
          actions={[
            closeButton(c),
            submitButton(c, 'product-packaging-barcode', 'packagingBarcode', t(c, 'save'), !packagingOf(c)),
          ]}
        />
      ),
    }),
    removePackaging: confirmDialog('removePackaging', {
      permission: 'removePackaging',
      variant: 'destructive',
      message: 'removePackagingBody',
    }),
    levels: guarded((c) => can(c, 'orderpoints'), {
      title: (c) => t(c, 'levelsTitle', { warehouse: warehouseOf(c)?.name ?? '' }),
      view: levelsDialog,
      actions: (c) => (
        <ActionGroup
          actions={[
            closeButton(c),
            submitButton(c, 'product-levels', 'levels', t(c, 'save'), !warehouseOf(c)),
          ]}
        />
      ),
    }),
  },
  commands,
}

// Fragment navigation mounts the new island before changing location.href. Keep the
// requested source on the island so its first read cannot inherit the previous URL.
export const templatePageDefinition = (
  sourceId?: string,
  props?: Pick<RecordPageIslandProps, 'id'> & { sourceHref?: string },
): RecordDefinition<TemplateModalData> => ({
  ...productTemplateDefinition,
  cache: false,
  labels: () => productRecordPageLabels(pageLang()),
  // The page's view state and context live in a Store and a Mirror of its own. Its save is
  // filtered by permission and extended by other modules, so the command declares no form
  // schema: `product.saveRecord` validates what it is sent.
  pageRuntime: () =>
    createProductRecordRuntime(
      'product.template',
      props?.sourceHref,
      { source: 'template', id: props?.id ?? 'new' },
      templateProjection,
    ),
  headerPreview: true,
  refreshOn: ['product.attribute', 'product.variant', productCacheChanged],
  context: {
    route: (id, creating) => {
      if (creating) createdTemplate.reset()
      const source = creating && sourceId ? `&duplicate=${encodeURIComponent(sourceId)}` : ''
      return `${PATH(creating ? 'new' : id)}/context?lang=${pageLang()}${source}`
    },
    query: ['company', 'branch'],
  },
})

export const templatePage = (props: RecordPageIslandProps & { sourceId?: string; sourceHref?: string }) =>
  createRecordPage(templatePageDefinition(props.sourceId, props), { path: (id) => PATH(id) })(props)
