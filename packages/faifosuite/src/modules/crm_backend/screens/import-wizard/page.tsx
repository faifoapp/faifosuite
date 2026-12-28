import type { Row, Translator } from '@faifoapp/ketjs'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { ActionGroup, Button, LinkButton, RecordPage, StagePath, Stack } from 'faifo-design'
import { HiddenValues, ImportForm } from '../../../../ui/crm-import.tsx'
import type { Frame } from '../../../../ui/page-kit.ts'
import { BATCHES_PATH, currentHref, href, say } from '../../import/model.ts'
import type { ScreenModel } from '../../import/model.ts'
import { screenNotice } from '../../import/parts.tsx'
import { crmScreen } from '../../import/screen.tsx'
import { MappingStep } from './components/mapping-step.tsx'
import { ReviewStep } from './components/review-step.tsx'
import { RulesStep } from './components/rules-step.tsx'
import { UploadStep } from './components/upload-step.tsx'
import { wizardHelp } from './help.ts'

const STEPS = ['upload', 'mapping', 'rules', 'review'] as const
export type WizardStep = (typeof STEPS)[number]
export type UploadValues = { name: string; paste: string; header: boolean; filename: string }
export type WizardPage = {
  vm: ScreenModel
  step: WizardStep
  batch: Row | null
  preview: Row | null
  /** A refused upload's values. */
  typed: UploadValues
  /** The tag name a refused rules step was sent with. */
  newTag: string
}

const TITLES: Record<WizardStep, [string, string]> = {
  upload: ['Tải lên', 'Upload'],
  mapping: ['Ghép cột và nhãn', 'Map columns and tags'],
  rules: ['Quy tắc nhập', 'Import rules'],
  review: ['Kiểm tra', 'Review'],
}
const NEXT: Record<WizardStep, [string, string]> = {
  upload: ['Tiếp tục', 'Continue'],
  mapping: ['Tiếp tục', 'Continue'],
  rules: ['Kiểm tra', 'Review'],
  review: ['Bắt đầu nhập', 'Start import'],
}
/** What each step posts, and the fields that show their own refusal. */
const OPERATION: Record<WizardStep, string> = {
  upload: 'upload',
  mapping: 'mapping',
  rules: 'rules',
  review: 'start',
}
const OWN_FIELDS: Record<WizardStep, string[]> = {
  upload: ['file', 'name'],
  mapping: ['sheet'],
  rules: [
    ...['kind', 'source', 'medium', 'campaign', 'assignment', 'teamId', 'assigneeUserId'],
    ...['duplicate', 'tags', 'newTag', 'due'],
  ],
  review: [],
}
const FORM = 'crm-import-wizard'

/** A draft opens at the step the address names, and never before its upload. */
export const stepOf = (batch: Row | null, asked: string | null): WizardStep => {
  if (!batch) return 'upload'
  const step = STEPS.find((known) => known === asked)
  return step && step !== 'upload' ? step : 'mapping'
}

const stepBody = (page: WizardPage): JSXChild => {
  const { vm, step, batch, preview, typed, newTag } = page
  if (step === 'upload' || !batch) return <UploadStep vm={vm} typed={typed} />
  if (step === 'mapping') return <MappingStep vm={vm} batch={batch} />
  if (step === 'rules') return <RulesStep vm={vm} batch={batch} newTag={newTag} />
  return <ReviewStep vm={vm} batch={batch} preview={preview ?? {}} />
}

export const wizardScreen = (_: Translator, frame: Frame, page: WizardPage) => {
  const { vm, step, batch } = page
  const title = say(vm, 'Nhập lead mới', 'New lead import')
  const at = STEPS.indexOf(step)
  const { seeImports } = vm.options.permissions
  const fields = OWN_FIELDS[step]
  return crmScreen(_, frame, {
    lang: vm.lang,
    title,
    guide: wizardHelp,
    page: (
      <RecordPage
        title={title}
        variant="operational"
        width="wide"
        actions={
          <ActionGroup
            actions={[
              at > 1 ? (
                <LinkButton
                  href={currentHref(vm, { step: STEPS[at - 1], offset: '', outcome: '' })}
                  label={say(vm, 'Quay lại', 'Back')}
                />
              ) : seeImports ? (
                <LinkButton href={href(vm, BATCHES_PATH)} label={say(vm, 'Các lô nhập', 'Import batches')} />
              ) : null,
              <Button
                type="submit"
                form={FORM}
                name="intent"
                value="next"
                variant="primary"
                label={say(vm, ...NEXT[step])}
              />,
            ]}
          />
        }
        path={
          <StagePath
            label={say(vm, 'Các bước nhập', 'Import steps')}
            completeLabel={say(vm, 'Đã xong', 'Completed')}
            steps={STEPS.map((id, index) => ({
              id,
              label: say(vm, ...TITLES[id]),
              state: index === at ? 'current' : index < at ? 'complete' : 'upcoming',
              href:
                batch && index > 0 && index < at
                  ? currentHref(vm, { step: id, offset: '', outcome: '' })
                  : undefined,
            }))}
          />
        }
        body={
          <ImportForm id={FORM} action={vm.action} upload={step === 'upload'}>
            <HiddenValues
              values={{
                operation: OPERATION[step],
                id: batch?.id ?? vm.requestId,
                version: batch?.version ?? '',
                lang: vm.lang,
              }}
            />
            <Stack
              items={[screenNotice(vm, (field) => fields.includes(field)), stepBody(page)].filter(Boolean)}
            />
          </ImportForm>
        }
      />
    ),
  })
}
