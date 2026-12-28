// The page of one action: what the reader should know, the record it is about, and the form.

import type { Translator } from '@faifoapp/ketjs'
import { html, renderToString, trustedMarkup } from '@faifoapp/ketjs-view'
import { Notice, Stack, Text } from 'faifo-design'
import { RecordForm, RecordScreen, Surface } from '../../../../../ui/page-kit.ts'
import type { FormField, Frame } from '../../../../../ui/page-kit.ts'
import { threeAcross } from '../../../../../ui/field-columns.ts'
import { inScope } from '../../../../../ui/scope.ts'
import { COLLECTION_PATH } from '../paths.ts'
import type { ActionField, ActionPageProps } from './types.ts'
import { guidanceNotice } from './components/guidance-notice.tsx'
import { qrBlock } from './components/qr-block.tsx'
import { str } from './text.ts'

export const actionFieldData = ({ control, fields: _nested, ...field }: FormField): ActionField => ({
  ...field,
  ...(control ? { controlMarkup: renderToString(html`${control}`) } : {}),
})

/** The page of the action. */
export function actionPage(_: Translator, frame: Frame, input: ActionPageProps) {
  const { action, errors, hidden, current } = input
  const url = new URL(input.href)
  const fields = input.fields.map(({ controlMarkup, ...field }) =>
    controlMarkup ? { ...field, control: html`${trustedMarkup(controlMarkup)}` } : field,
  )
  const label = (key: string) => _(`sale_backend.collection.${key}`)
  return (
    <RecordScreen
      translator={_}
      title={label(action)}
      frame={frame}
      width={fields.length > 6 || threeAcross(fields) ? 'wide' : 'default'}
      body={
        <Stack
          items={[
            guidanceNotice(_, input, label),
            qrBlock(input.qr, label),
            current ? (
              <Text variant="bodyMd">
                {str(current.name ?? current.reference ?? current.id)} ·{' '}
                {str(current.amount ?? current.cod ?? '')}
              </Text>
            ) : null,
            action === 'reverse' || action === 'cod' ? (
              <Notice tone="warning" title={label(action)} message={label('dangerHelp')} />
            ) : null,
            <Surface
              body={
                <RecordForm
                  inPlace={{ unknownResult: label('unknownResult') }}
                  errorTitle={label('saveFailed')}
                  id="collection-action"
                  action={`${url.pathname}${url.search}`}
                  submit={label('save')}
                  submitVariant="primary"
                  columns={fields.length > 6 ? 3 : undefined}
                  fields={fields}
                  hidden={hidden}
                  errors={errors}
                  cancelHref={inScope(url, COLLECTION_PATH)}
                  cancelLabel={label('back')}
                />
              }
            />,
          ]}
        />
      }
    />
  )
}
