import type { Translator } from '@faifoapp/ketjs'
import type { JSXChild, TemplateResult } from '@faifoapp/ketjs-view'
import { Skeleton } from 'faifo-design'
import { FormPage } from '../../../../ui/form-page.tsx'
import { type Frame, shell, stack, Surface } from '../../../../ui/page-kit.ts'
import { RecordPage } from '../../../../ui/record-page.tsx'
import { section as Section } from '../../../../ui/surfaces.tsx'

/** A document page between the click and the answer: what it will be, and nothing of what it holds. */
export type PendingDocument = {
  pending: { kind: 'form' | 'record'; scope: string; title: string; sections: string[] }
}

export const isPending = (data: object): data is PendingDocument => 'pending' in data

const lines = (count: number): JSXChild => <Skeleton label="" lines={count} decorative />

export const pendingDocumentView = (
  _: Translator,
  frame: Frame,
  { pending: { kind, scope, title, sections } }: PendingDocument,
): TemplateResult =>
  shell(
    _,
    title,
    kind === 'form' ? (
      <FormPage
        variant="operational"
        context={null}
        scope={scope}
        title={title}
        body={
          <Surface
            body={stack(
              sections.map((section) => <Section title={section} body={lines(4)} />),
              'loose',
            )}
          />
        }
      />
    ) : (
      <RecordPage
        variant="operational"
        context={null}
        scope={scope}
        title={title}
        body={<Surface body={lines(8)} />}
        aside={lines(4)}
        asideLabel={_('account_backend.move.collaboration')}
      />
    ),
    { ...frame, topbar: false, titled: false },
  )
