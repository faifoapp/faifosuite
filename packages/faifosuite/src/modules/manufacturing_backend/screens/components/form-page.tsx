import type { Translator } from '@faifoapp/ketjs'
import type { IslandController } from '@faifoapp/ketjs-view'
import { createRecordPageRuntime } from '../../../../ui/client/record-page-runtime.ts'
import { createRecordPage, createRecordPanel } from '../../../../ui/client/record-runtime.tsx'
import type {
  RecordCommand,
  RecordContext,
  RecordDefinition,
  RecordInitialDrafts,
} from '../../../../ui/client/record-runtime.tsx'
import type { RecordPageIslandProps } from '../../../../ui/record-islands.tsx'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import type { PageFormState, PageParts } from './page-forms.tsx'

/** What a form page's context route answers: the props its document was drawn with. */
export type FormPageData<View> = { view: View; lang: 'vi' | 'en' }

type FormCommand<View> = Partial<Omit<RecordCommand<FormPageData<View>>, 'fn' | 'route' | 'input'>> & {
  /** Values the command sends besides its own fields. */
  extra?: (view: View) => Record<string, unknown>
}

/** A Manufacturing form page on the record runtime, drawn by the same parts as its document. */
export const formPage = <View,>(options: {
  kind: string
  path: (id: string) => string
  /** The JSON route of the page's commands, which shares its write with the native POST. */
  command: string
  parts: (_: Translator, state: PageFormState, view: View) => PageParts
  commands: Record<string, FormCommand<View>>
  /** Grids whose edits must survive a redraw. */
  grids?: readonly string[]
  /** A form inside a page that keeps its own title. */
  panel?: boolean
}) => {
  const parts = (context: RecordContext<FormPageData<View>>) =>
    options.parts(
      Object.assign(context.t, {
        locale: context.data.lang,
        resolves: (key: string) => context.t(key) !== key,
      }) as Translator,
      context,
      context.data.view,
    )
  const definition: RecordDefinition<FormPageData<View>> = {
    kind: options.kind,
    size: 'large',
    labels: () => USER_RECORD_LABELS[document.documentElement.lang === 'en' ? 'en' : 'vi'],
    pageRuntime: () => createRecordPageRuntime<FormPageData<View>>({ kind: options.kind }),
    context: { route: (id) => `${options.path(id)}/context`, query: ['returnTo'] },
    title: (context) => parts(context).title,
    status: (context) => parts(context).status,
    pageActions: (context) => parts(context).actions,
    body: (context) => parts(context).body(),
    observeDrafts: options.grids,
    commands: Object.fromEntries(
      Object.entries(options.commands).map(([name, { extra, ...command }]) => [
        name,
        {
          after: 'refresh',
          refreshOnRefusal: true,
          ...command,
          route: options.command,
          input: (form, context) => ({
            ...Object.fromEntries(form),
            ...extra?.(context.data.view),
            id: context.id === 'new' ? '' : context.id,
          }),
        } satisfies RecordCommand<FormPageData<View>>,
      ]),
    ),
  }
  return (props: RecordPageIslandProps, initialDrafts: RecordInitialDrafts): IslandController =>
    options.panel
      ? createRecordPanel(definition, { initialDrafts })(props)
      : createRecordPage(definition, { path: options.path, pageTabQuery: false, initialDrafts })(props)
}
