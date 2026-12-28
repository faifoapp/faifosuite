import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { linkButton, ModalSheet, RecordForm, stack } from '../../../../../ui/page-kit.ts'
import { isMoneyProgram, rewardFields, ruleFields, t } from '../fields.ts'
import type { ProgramPageData } from '../page.tsx'
import { actionGroup, note } from '../record-frame.tsx'

/** The dialog over a program: one condition, one reward, or the confirmation of a change of state. */
export const programDialog = (
  _: Translator,
  data: ProgramPageData,
  href: (query?: string) => string,
  version: Record<string, string>,
): TemplateResult => {
  const { action, canWrite, catalog, entry, entryId, errors, program, tab } = data
  const modal = data.modal!
  const money = isMoneyProgram(program)
  if (!canWrite && (modal === 'rule' || modal === 'reward')) {
    return (
      <ModalSheet
        title={t(_, modal)}
        closeHref={href(`?tab=${tab}`)}
        closeLabel={t(_, 'cancel')}
        body={
          <RecordForm
            action={action}
            fields={(modal === 'rule'
              ? ruleFields(_, entry, program, catalog)
              : rewardFields(_, entry, program, catalog)
            ).map((field) => ({ ...field, disabled: true }))}
            submit=""
            submitVariant="secondary"
            submitPlacement="external"
          />
        }
      />
    )
  }
  let content: TemplateResult
  if (modal === 'rule' || modal === 'reward')
    content = stack([
      ...(modal === 'reward' && entryId === 'new' && program.programType !== 'buy_x_get_y'
        ? [
            actionGroup(
              ['discount', 'product', 'shipping'].map((type) =>
                linkButton({
                  label: _(`loyalty.reward.${type}`),
                  href: href(`?tab=rewards&modal=reward&rewardType=${type}`),
                  variant: entry.rewardType === type ? 'primary' : 'secondary',
                }),
              ),
            ),
          ]
        : []),
      <RecordForm
        action={action}
        fields={
          modal === 'rule' ? ruleFields(_, entry, program, catalog) : rewardFields(_, entry, program, catalog)
        }
        hidden={version}
        errors={errors}
        submit={t(_, 'save')}
        submitVariant="primary"
      />,
      ...(entryId !== 'new'
        ? [
            note(_, 'toggleHint'),
            <RecordForm
              action={action}
              fields={[]}
              hidden={{ ...version, operation: 'toggle' }}
              submit={t(_, entry.active ? 'disable' : 'enable')}
              submitVariant="secondary"
            />,
          ]
        : []),
    ])
  else
    content = stack([
      note(
        _,
        modal === 'activate'
          ? 'activateConfirm'
          : modal === 'archive'
            ? money
              ? 'stopMoney'
              : 'stopPoints'
            : 'restoreConfirm',
      ),
      <RecordForm
        action={action}
        fields={[]}
        hidden={version}
        errors={errors}
        submit={t(_, modal)}
        submitVariant="primary"
      />,
    ])
  return (
    <ModalSheet
      title={t(_, modal)}
      closeHref={href(`?tab=${tab}`)}
      closeLabel={t(_, 'cancel')}
      presentation="dialog"
      unsavedPrompt={t(_, 'unsaved')}
      body={content}
    />
  )
}
