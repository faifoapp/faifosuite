import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import type { Messages } from '@faifoapp/ketjs-view/i18n'
import { Skeleton } from 'faifo-design'
import type { ClientPageView } from '../client-page.ts'
import { shell, type Frame } from '../layout.tsx'
import { WorkspacePage } from '../workspace-page.tsx'
import { clientPageRoute, type ClientPage } from './client-pages.ts'

type Pending = { pendingPage: true }
const PENDING: Pending = { pendingPage: true }
const isPending = (data: unknown): data is Pending =>
  typeof data === 'object' && data !== null && 'pendingPage' in data

/**
 * A client page whose body cannot be drawn without its answer, such as one whose sections depend on what
 * the viewer may do. From the click on it shows the page's own title over a skeleton; no action and no
 * empty state stands there, since the server has confirmed neither. `page` draws a title that sits in
 * another page pattern than `WorkspacePage`.
 */
export const pendingPageRoute = <Data,>(
  path: string,
  view: ClientPageView<Data>,
  {
    title,
    words = { vi: {}, en: {} },
    page = (_, title, body) => (
      <WorkspacePage variant="operational" context={null} title={title} body={body} />
    ),
    except,
  }: {
    title: (translate: Translator) => string
    words?: Messages
    page?: (translate: Translator, title: string, body: TemplateResult) => TemplateResult
    except?: readonly string[]
  },
): ClientPage =>
  clientPageRoute<Data | Pending>(
    path,
    (_: Translator, frame: Frame, data) => {
      if (!isPending(data)) return view(_, frame, data)
      const name = title(_)
      return shell(_, name, page(_, name, <Skeleton label={name} lines={6} decorative />), {
        ...frame,
        chrome: null,
        topbar: false,
      })
    },
    { ...(except ? { except } : {}), frame: { words, data: () => PENDING } },
  )
