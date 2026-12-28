import type { Translator } from '@faifoapp/ketjs'
import { Notice, Stack } from 'faifo-design'
import { contentDialog } from './components/dialogs.tsx'
import { contentGallery } from './components/gallery.tsx'
import { contentLocales } from './components/locales.tsx'
import type { PropertyContentData } from './types.ts'

/**
 * The Content tab of a property: what is still missing for the website and the channels, the text in each
 * language, then the images. It reads only the data `preparePropertyContent` made, so it draws the same in
 * the server's document and in a client page.
 */
export function propertyContentView(_: Translator, data: PropertyContentData) {
  const t = (key: string) => _(`hospitality_core.propertyWorkbench.${key}`)
  return (
    <Stack
      items={[
        data.missing.length ? (
          <Notice
            tone="warning"
            title={t('contentMissing')}
            message={data.missing
              .map((item) => `${t(`missing.${item.code}`)}${item.name ? `: ${item.name}` : ''}`)
              .join(' · ')}
          />
        ) : (
          <Notice tone="positive" title={t('contentReady')} message={t('contentReadyHint')} />
        ),
        ...contentLocales(_, data, contentGallery(_, data)),
        contentDialog(_, data),
      ]}
    />
  )
}
