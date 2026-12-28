import {
  ActionGroup,
  AppSwitcherHelp,
  Badge,
  Button,
  DescriptionList,
  LinkButton,
  Notice,
  Section,
  Stack,
  Surface,
} from 'faifo-design'
import { createRecordPage } from '../../../../ui/client/record-runtime.tsx'
import type { RecordDefinition } from '../../../../ui/client/record-runtime.tsx'
import {
  RecordCloseTrigger,
  RecordFieldForm,
  RecordActionForm,
  RecordDialogTrigger,
} from '../../../../ui/client/record-form.tsx'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import { HELP } from '../../../product_backend/screens/help-words.ts'
import { PromotionHelp } from '../help.tsx'
import type { Context, Row, Data } from './shared.ts'
import { kind, chosen, t } from './shared.ts'
import { sections } from './components/sections.tsx'
import { field, relation } from './components/fields.ts'

const lang = () => (typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi')
const formId = 'sale-promotion-form'
const arrays = ['pricelistIds', 'productIds', 'categoryIds', 'tagIds', 'rewardProductIds']
export function programInput(form: FormData, c: Context) {
  const values: Row = {
    programType: kind(c),
    rewardType: kind(c) === 'buy_x_get_y' ? 'product' : chosen(c, 'rewardType', 'discount'),
  }
  for (const key of [
    'name',
    'code',
    'startDate',
    'endDate',
    'maxUsage',
    'minimumQuantity',
    'minimumAmount',
    'taxMode',
    'pointMode',
    'pointAmount',
    'pointStep',
    'requiredPoints',
    'rewardProductId',
    'rewardProductQuantity',
    'discountMode',
    'discount',
    'discountApplicability',
    'discountMaximum',
  ]) {
    const value = form.get(key)
    if (value !== null) values[key] = String(value)
  }
  for (const key of arrays)
    values[key] = String(form.get(key) ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)
  return { ...(c.creating ? {} : { id: c.id, expectedRevision: Number(c.data.record.revision) }), values }
}
export const promotionDefinition: RecordDefinition<Data> = {
  kind: 'sale.promotion',
  labels: () => USER_RECORD_LABELS[lang()],
  context: {
    route: (id) => `/admin/sales/promotions/${encodeURIComponent(id)}/context?lang=${lang()}`,
    query: ['company', 'branch'],
  },
  title: (c) => (c.creating ? t(c, 'create') : String(c.data.record.name)),
  // The saved type, as the mock shows it under the name; an archived program says so.
  status: (c) =>
    c.creating ? null : (
      <>
        <Badge label={t(c, String(c.data.record.programType))} tone="info" />
        {c.data.record.active ? null : <Badge label={t(c, 'archived')} tone="neutral" />}
      </>
    ),
  size: 'large',
  pageActions: (c) => (
    <ActionGroup
      actions={[
        ...(!c.creating && c.data.lifecycle
          ? [
              <RecordActionForm kind={c.kind} command="lifecycle">
                <Button
                  type="submit"
                  label={t(c, c.data.record.active ? 'archive' : 'restore')}
                  disabled={c.busy || c.recordChanged}
                />
              </RecordActionForm>,
            ]
          : []),
        ...(!c.creating && c.data.generate && c.data.record.active && c.data.record.programType === 'coupons'
          ? [
              <RecordDialogTrigger dialog="coupons">
                <Button label={t(c, 'generate')} />
              </RecordDialogTrigger>,
            ]
          : []),
        <PromotionHelp lang={c.data.lang} />,
        <AppSwitcherHelp label={HELP[c.data.lang].trigger} />,
        <RecordCloseTrigger>
          <Button label={c.t('recordModal.close')} />
        </RecordCloseTrigger>,
        ...(c.data.save
          ? [<Button type="submit" form={formId} variant="primary" label={t(c, 'save')} disabled={c.busy} />]
          : []),
      ]}
    />
  ),
  body: (c) => (
    <Stack
      items={[
        ...(c.data.summary
          ? [
              <Surface
                body={
                  <DescriptionList
                    columns={2}
                    items={[
                      { id: 'reward', label: t(c, 'reward'), value: c.data.summary.reward },
                      { id: 'usage', label: t(c, 'usage'), value: c.data.summary.usage },
                    ]}
                  />
                }
              />,
            ]
          : []),
        <RecordFieldForm
          kind={c.kind}
          id={formId}
          command="save"
          fields={[]}
          body={<Surface body={sections(c)} />}
          actions={[]}
        />,
        ...(!c.creating &&
        c.data.cardHref &&
        ['coupons', 'next_order_coupons', 'loyalty'].includes(String(c.data.record.programType))
          ? [
              <Section
                title={t(c, 'cards') + ' (' + String(c.data.record.cards) + ')'}
                body={<LinkButton href={c.data.cardHref} label={t(c, 'viewCards')} />}
              />,
            ]
          : []),
      ]}
    />
  ),
  dialogs: {
    coupons: {
      size: 'small',
      title: (c) => t(c, 'generate'),
      view: (c) => (
        <RecordFieldForm
          kind={c.kind}
          command="coupons"
          columns={1}
          fields={
            c.recordChanged
              ? []
              : [
                  field(c, 'count', {
                    type: 'number',
                    min: 1,
                    max: 100,
                    required: true,
                    value: c.draft('count', '1'),
                  }),
                  relation(c, 'partnerId', 'partner', false),
                  field(c, 'expiresOn', { type: 'date' }),
                ]
          }
          body={c.recordChanged ? <Notice tone="warning" title={t(c, 'saveFirst')} message="" /> : null}
          actions={[
            <Button
              type="submit"
              variant="primary"
              label={t(c, 'generate')}
              disabled={c.busy || c.recordChanged || !c.data.generate}
            />,
          ]}
        />
      ),
    },
  },
  commands: {
    save: { fn: 'loyalty_sale.saveProgram', input: programInput, after: 'open' },
    lifecycle: {
      fn: 'loyalty_sale.setProgramActive',
      input: (_form, c) => ({
        id: c.id,
        expectedRevision: Number(c.data.record.revision),
        active: !c.data.record.active,
      }),
      confirm: (c) => (c.data.record.active ? t(c, 'archiveConfirm') : null),
      after: 'reload',
    },
    coupons: {
      fn: 'loyalty_sale.generateCoupons',
      input: (form, c) => ({
        id: c.id,
        expectedRevision: Number(c.data.record.revision),
        count: Number(form.get('count')),
        ...(form.get('partnerId') ? { partnerId: String(form.get('partnerId')) } : {}),
        ...(form.get('expiresOn') ? { expiresOn: String(form.get('expiresOn')) } : {}),
      }),
      after: 'reload',
    },
  },
}
export const promotionPage = createRecordPage(promotionDefinition, {
  path: (id) => `/admin/sales/promotions/${encodeURIComponent(id)}`,
})
