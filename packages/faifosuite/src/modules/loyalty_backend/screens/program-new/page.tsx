import type { Row } from '@faifoapp/ketjs'
import type { ClientPageView } from '../../../../ui/client-page.ts'
import { inScope, linkButton, RecordForm, stack, Surface } from '../../../../ui/page-kit.ts'
import { PROGRAM_TYPES } from '../../../loyalty/types.ts'
import { programFields, t, type Catalog } from '../program/fields.ts'
import { actionGroup, note, programRecord, PROGRAMS_PATH } from '../program/record-frame.tsx'

/** `program` carries the type, and what was sent when the server refused it. */
export type NewProgramPageData = { action: string; program: Row; catalog: Catalog; errors: string[] }

export const newProgramPageView: ClientPageView<NewProgramPageData> = (
  _,
  frame,
  { action, program, catalog, errors },
) => {
  const here = new URL(action, 'http://ket.local')
  return programRecord(
    _,
    frame,
    _('loyalty_backend.action.createProgram'),
    'programNew',
    stack([
      actionGroup(
        PROGRAM_TYPES.map((type) =>
          linkButton({
            label: _(`loyalty.program.${type}`),
            href: inScope(here, `${PROGRAMS_PATH}/new?type=${type}`),
            variant: type === program.programType ? 'primary' : 'secondary',
          }),
        ),
      ),
      note(_, `purpose.${String(program.programType)}`),
      note(_, 'setup'),
      <Surface
        body={
          <RecordForm
            action={action}
            fields={programFields(_, program, catalog)}
            errors={errors}
            submit={t(_, 'createSetup')}
            submitVariant="primary"
            cancelHref={inScope(here, PROGRAMS_PATH)}
            cancelLabel={t(_, 'back')}
          />
        }
      />,
    ]),
  )
}
