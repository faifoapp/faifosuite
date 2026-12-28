import type { Translator } from '@faifoapp/ketjs'
import { html, trustedMarkup } from '@faifoapp/ketjs-view'
import { shell, type Frame } from '../../../../ui/page-kit.ts'
import { HELP } from '../../../product_backend/screens/help-words.ts'

/** `island` renders the whole settings RecordPage, so the shell adds no title of its own. */
export const purchaseConfigurationPageView = (_: Translator, frame: Frame, data: { island: string }) =>
  shell(_, _('purchase_backend.configuration.title'), html`${trustedMarkup(data.island)}`, {
    ...frame,
    topbar: false,
    titled: false,
    ...(frame.applications
      ? {
          applications: {
            ...frame.applications,
            helpLabel: HELP[_.locale === 'en' ? 'en' : 'vi'].trigger,
          },
        }
      : {}),
  })
