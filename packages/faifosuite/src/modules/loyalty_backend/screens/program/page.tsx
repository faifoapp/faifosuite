import type { Row } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import type { ClientPageView } from '../../../../ui/client-page.ts'
import {
  badge,
  inScope,
  modalWorkspace,
  Notice,
  RecordForm,
  stack,
  Surface,
  Tabs,
} from '../../../../ui/page-kit.ts'
import { programDialog } from './components/dialog.tsx'
import { EntryTable } from './components/entry-table.tsx'
import { Simulator } from './components/simulator.tsx'
import { isMoneyProgram, programFields, t, type Catalog } from './fields.ts'
import { actionGroup, navigate, note, programRecord, PROGRAMS_PATH } from './record-frame.tsx'

export type ProgramModal = 'rule' | 'reward' | 'activate' | 'archive' | 'restore'

export type ProgramPageData = {
  /** The address the page was read from, which its forms post back to. */
  action: string
  program: Row
  /** The program's own form values: the saved ones, or what was sent when the server refused them. */
  held: Row
  /** What a draft still misses, in the reader's language. */
  readiness: string
  catalog: Catalog
  canWrite: boolean
  canTransition: boolean
  tab: string
  modal: ProgramModal | null
  entry: Row
  entryId: string
  errors: string[]
  submitted: Record<string, string>
  preview: Row | null
}

export const programPageView: ClientPageView<ProgramPageData> = (_, frame, data) => {
  const { canTransition, canWrite, catalog, errors, modal, program, readiness, tab } = data
  const here = new URL(data.action, 'http://ket.local')
  const href = (query = '') =>
    inScope(here, `${PROGRAMS_PATH}/${encodeURIComponent(String(program.id))}${query}`)
  const version = { version: String(program.configVersion ?? 0) }
  const money = isMoneyProgram(program)
  const tabs = ['overview', ...(money ? [] : ['rules', 'rewards', 'simulator'])]
  let body: TemplateResult
  if (tab === 'rules' || tab === 'rewards') {
    const entity = tab === 'rules' ? 'rule' : 'reward'
    body = stack([
      note(_, tab === 'rules' ? (program.earnSource === 'groups' ? 'groups' : 'rulesAdd') : 'oneReward'),
      ...(canWrite
        ? [actionGroup([navigate(_, href(`?tab=${tab}&modal=${entity}`), `add.${entity}`, true)])]
        : []),
      <EntryTable
        _={_}
        entity={entity}
        program={program}
        catalog={catalog}
        href={(id) => href(`?tab=${tab}&modal=${entity}&entry=${encodeURIComponent(id)}`)}
      />,
    ])
  } else if (tab === 'simulator') {
    body = <Simulator _={_} data={data} hidden={version} />
  } else
    body = stack([
      note(_, 'companyScope'),
      ...(program.active ? [note(_, 'saveActive')] : []),
      <Surface
        body={
          <RecordForm
            saveBeforeNavigation={t(_, 'saveBeforeLeave')}
            action={href()}
            submitPlacement={canWrite ? 'inside' : 'external'}
            fields={programFields(_, data.held, catalog).map((field) => ({ ...field, disabled: !canWrite }))}
            hidden={version}
            errors={!modal ? errors : []}
            submit={t(_, 'save')}
            submitVariant="primary"
          />
        }
      />,
    ])
  const workspace = programRecord(
    _,
    frame,
    String(program.name),
    'program',
    stack([
      ...(program.phase === 'draft'
        ? [
            <Notice
              title={t(_, readiness ? 'notReady' : 'ready')}
              message={readiness || t(_, 'readyHint')}
              tone={readiness ? 'warning' : 'info'}
            />,
          ]
        : []),
      <Tabs
        label={String(program.name)}
        items={tabs.map((id) => ({
          id,
          label: t(_, `tab.${id}`),
          href: href(`?tab=${id}`),
          active: tab === id,
        }))}
      />,
      body,
    ]),
    {
      status: badge(
        _(`loyalty_backend.state.${String(program.state)}`),
        program.state === 'running' ? 'positive' : 'neutral',
      ),
      actions: actionGroup([
        navigate(_, inScope(here, PROGRAMS_PATH), 'back'),
        ...(canTransition
          ? [
              navigate(
                _,
                href(
                  `?modal=${program.phase === 'draft' ? 'activate' : program.active ? 'archive' : 'restore'}`,
                ),
                program.phase === 'draft' ? 'activate' : program.active ? 'archive' : 'restore',
              ),
            ]
          : []),
      ]),
    },
  )
  return data.modal ? modalWorkspace(workspace, programDialog(_, data, href, version)) : workspace
}
