// The browser side of a Hospitality page. Its server side is `hospitalityClientPage`.
import type { ClientPageView } from '../../../ui/client-page.ts'
import { fromMarkup } from '../../../ui/page-kit.ts'

/** A page's own data, with the markup of the help and the form notice its screen owns. */
export type HospitalityPageData<Data> = { page: Data; help?: string; notice?: string }

/** The view of a Hospitality page: the screen's own view, with its help and form notice in the content slot. */
export const hospitalityPageView =
  <Data,>(view: ClientPageView<Data>): ClientPageView<HospitalityPageData<Data>> =>
  (_, frame, { page, help, notice }) =>
    view(
      _,
      {
        ...frame,
        extras: {
          ...frame.extras,
          'screen.form-notice': fromMarkup(notice),
          'screen.help': fromMarkup(help),
        },
      },
      page,
    )
