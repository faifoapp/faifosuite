import { Notice, RecordPage, Stack, Surface } from 'faifo-design'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import {
  resolveRecordLabel,
  type RecordContext,
  type RecordContextEnvelope,
  type RecordDefinition,
} from '../../../ui/client/record-runtime.tsx'
import { recordPanelFrame, type RecordPageIslandProps } from '../../../ui/record-islands.tsx'
import type { PosRefusal } from './refusal.ts'

/** What a native POST left behind when the server refused it. */
export type PosRefused = { form: Record<string, string | undefined>; refusal: PosRefusal }

/**
 * The page that answers a refused native form: the definition the browser runs, over a context without a
 * runtime. It keeps what was typed and puts each refusal beside the field that caused it. A page that was
 * not refused is drawn by the runtime's own controller instead (`record-pages.ts`).
 */
export const staticRecord = <Data,>(
  definition: RecordDefinition<Data>,
  props: RecordPageIslandProps,
  envelope: RecordContextEnvelope<Data>,
  { form, refusal }: PosRefused,
  panel: boolean,
): TemplateResult => {
  const words = (key: string, params: Record<string, unknown> = {}) =>
    resolveRecordLabel(key, { messages: envelope.messages }).replace(
      /\{([a-zA-Z0-9_]+)\}/gu,
      (whole, name: string) => (name in params ? String(params[name] ?? '') : whole),
    )
  const c: RecordContext<Data> = {
    kind: definition.kind,
    id: props.id,
    creating: false,
    tab: '',
    data: envelope.data,
    t: words,
    fieldError: (name) => refusal.error(name) ?? null,
    draft: (name, fallback = '') => form[name] ?? fallback,
    draftChecked: (name, value = '1') => form[name] === value,
    outcome: () => null,
    busy: false,
    dialog: null,
    href: () => '',
    state: (_, fallback = '') => fallback,
  }
  const errors = refusal.sentences()
  const body = (
    <Stack
      items={[
        errors.length ? (
          <Surface
            body={
              <Notice title={words('recordModal.errorTitle')} message={errors.join(' · ')} tone="danger" />
            }
          />
        ) : null,
        definition.body?.(c) ?? null,
      ]}
    />
  )
  if (panel) return recordPanelFrame({ body })
  return (
    <RecordPage
      variant="operational"
      width={definition.size === 'large' ? 'wide' : 'default'}
      title={definition.title(c)}
      status={definition.status?.(c)}
      actions={definition.pageActions?.(c)}
      body={body}
    />
  )
}
