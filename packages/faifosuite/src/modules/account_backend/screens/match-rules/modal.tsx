import { configurationModal, formChecked, formText } from '../../components/configuration-modal.tsx'
import { MATCH_WEIGHTS, matchRuleForm } from './form.ts'
import { MATCH_RULE_KIND, MATCH_RULES_PATH } from './paths.ts'

export const matchRuleModal = configurationModal({
  kind: MATCH_RULE_KIND,
  path: MATCH_RULES_PATH,
  words: { create: 'matchRule.create.title', edit: 'matchRule.edit.title' },
  fields: [
    { name: 'name', label: 'matchRule.name', required: true, full: true },
    ...MATCH_WEIGHTS.map((key) => ({
      name: `weights.${key}`,
      label: `matchRule.weight.${key}`,
      type: 'number' as const,
      required: true,
    })),
    { name: 'minimumScore', label: 'matchRule.minimumScore', type: 'number', required: true },
    {
      name: 'autoApproveScore',
      label: 'matchRule.autoApproveScore',
      type: 'number',
      help: 'matchRule.autoApproveHint',
    },
    { name: 'active', type: 'checkbox', help: 'matchRule.activeHint', full: true },
  ],
  form: matchRuleForm,
  save: 'account.saveMatchRule',
  versionField: 'version',
  input: (form, c) => ({
    name: formText(form, 'name'),
    // Each save is the next version of the rule that was opened.
    version: Number(c.data.record.version) + 1,
    weights: Object.fromEntries(MATCH_WEIGHTS.map((key) => [key, formText(form, `weights.${key}`)])),
    minimumScore: formText(form, 'minimumScore'),
    autoApproveScore: formText(form, 'autoApproveScore'),
    active: formChecked(form, 'active'),
  }),
})
