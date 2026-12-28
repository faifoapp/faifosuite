import { Surface } from 'faifo-design'
import { Notice, stack } from '../../../../ui/page-kit.ts'
import type { ClientPageView } from '../../../../ui/client-page.ts'
import { RecordScreenFrame } from '../page-frame.tsx'
import { setupForm, type SetupForm } from '../setup-form.tsx'

/** A page that creates one record: a property, a room type or a room. Its words are the server's. */
export type CreatePage = {
  title: string
  section: { title: string; hint: string }
  /** Why the submit was refused; the form still holds what was typed. */
  refused?: { title: string; message: string }
  form: SetupForm
}

export const createPageView: ClientPageView<CreatePage> = (_, frame, { title, section, refused, form }) => (
  <RecordScreenFrame
    translator={_}
    title={title}
    frame={frame}
    body={stack([
      <Surface
        title={section.title}
        description={section.hint}
        body={stack([refused ? <Notice {...refused} tone="danger" /> : null, setupForm(form)])}
      />,
    ])}
  />
)
