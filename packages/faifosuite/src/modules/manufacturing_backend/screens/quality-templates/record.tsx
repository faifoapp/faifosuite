import { badge, shell, stack, type Frame } from '../../../../ui/page-kit.ts'
import { notice as Notice } from '../../../../ui/state.tsx'
import { RecordPage } from '../../../../ui/record-page.tsx'
import { button } from '../../../../ui/actions.tsx'
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { ActionGroup, DescriptionList, LinkButton, Surface } from 'faifo-design'
import type { FaifoGridIslandConfig } from 'faifo-design'
import { QualityTemplateHelp } from './help.tsx'
import { pageForms, type PageFormState, type PageParts } from '../components/page-forms.tsx'
import { type FormPageProps, withFormPage } from '../components/page-runtime.tsx'
import { ketGridLocale } from '../../../../ui/ket-grid-locale.ts'

/**
 * Quality templates (#1947): what a finished product's lots are checked for. Set up once per product
 * and then left alone, so they sit behind the settings gear beside the work centers.
 */

export type QualityTemplateCriterion = {
  /** Kept for as long as the criterion is, wherever its row moves; '' for one not saved yet. */
  id: string
  name: string
  kind: 'range' | 'passFail'
  min: string | null
  max: string | null
  unit: string | null
  required: boolean
}

export type QualityTemplateRecord = {
  id: string
  name: string
  productId: string | null
  active: boolean
  version: number | null
  criteria: QualityTemplateCriterion[]
}

export const QUALITY_TEMPLATE_FORM = 'manufacturing-quality-template'

const criteriaGrid = (
  _: Translator,
  record: QualityTemplateRecord,
  editable: boolean,
): FaifoGridIslandConfig => ({
  label: _('manufacturing_backend.qualityTemplates.criteria'),
  ...ketGridLocale(_.locale === 'en' ? 'en' : 'vi'),
  columns: [
    {
      key: 'name',
      label: _('manufacturing_backend.quality.criterion'),
      type: 'text',
      editable,
      required: true,
      width: 200,
      grow: 1,
    },
    {
      key: 'kind',
      label: _('manufacturing_backend.qualityTemplates.kind'),
      type: 'select',
      editable,
      required: true,
      options: ['range', 'passFail'].map((value) => ({
        value,
        label: _(`manufacturing_backend.qualityTemplates.kind.${value}`),
      })),
      width: 160,
    },
    {
      key: 'min',
      label: _('manufacturing_backend.qualityTemplates.min'),
      type: 'number',
      editable,
      width: 104,
    },
    {
      key: 'max',
      label: _('manufacturing_backend.qualityTemplates.max'),
      type: 'number',
      editable,
      width: 104,
    },
    {
      key: 'unit',
      label: _('manufacturing_backend.qualityTemplates.unit'),
      type: 'text',
      editable,
      width: 96,
    },
    {
      key: 'required',
      label: _('manufacturing_backend.quality.required'),
      type: 'checkbox',
      editable,
      width: 112,
    },
  ],
  rows: record.criteria.map((criterion) => ({
    id: criterion.id,
    name: criterion.name,
    kind: criterion.kind,
    min: criterion.min == null ? null : Number(criterion.min),
    max: criterion.max == null ? null : Number(criterion.max),
    unit: criterion.unit ?? '',
    required: criterion.required,
  })),
  name: 'criteria',
  form: QUALITY_TEMPLATE_FORM,
  visibleRows: 10,
  ...(editable
    ? {
        newRow: { name: '', kind: 'range', min: null, max: null, unit: '', required: true },
        removable: true,
        reorderable: true,
      }
    : { readOnly: true }),
})

export type QualityTemplatePageOptions = {
  action: string
  /** The list this template belongs to, as the reader left it. */
  backHref: string
  products: Array<{ value: string; label: string }>
  configure: boolean
  errors: string[]
  saved: boolean
  /** The criteria changes a refused native submit sent, shown again over the saved ones. */
  posted?: string
}

export type QualityTemplatePageData = { record: QualityTemplateRecord; options: QualityTemplatePageOptions }

export const qualityTemplateParts = (
  _: Translator,
  state: PageFormState | null,
  { record, options }: QualityTemplatePageData,
): PageParts => {
  const { Form, Grid } = pageForms(state, record.version ?? '')
  const title = record.version == null ? _('manufacturing_backend.qualityTemplates.create') : record.name
  return {
    title,
    actions: (
      <ActionGroup
        label={title}
        actions={[
          <LinkButton
            label={_(`manufacturing_backend.action.${record.version == null ? 'cancel' : 'back'}`)}
            href={options.backHref}
            variant="secondary"
          />,
          ...(options.configure
            ? [
                button({
                  label: _('manufacturing_backend.qualityTemplates.save'),
                  type: 'submit',
                  form: QUALITY_TEMPLATE_FORM,
                  variant: 'primary',
                }),
              ]
            : []),
        ]}
      />
    ),
    status:
      record.version == null
        ? undefined
        : badge(
            _(
              record.active
                ? 'manufacturing_backend.qualityTemplates.active'
                : 'manufacturing_backend.qualityTemplates.archived',
            ),
            record.active ? 'positive' : 'neutral',
            record.active ? 'active' : 'archived',
          ),
    body: () =>
      stack([
        options.errors.length ? (
          <Notice
            tone="danger"
            title={_('manufacturing_backend.error.invalid')}
            message={options.errors.join(' ')}
          />
        ) : null,
        options.saved && !options.errors.length ? (
          <Notice
            tone="positive"
            title={_('manufacturing_backend.qualityTemplates.saved')}
            message={_('manufacturing_backend.qualityTemplates.savedHelp')}
          />
        ) : null,
        <Surface
          title={_('manufacturing_backend.qualityTemplates.general')}
          body={
            options.configure ? (
              <Form
                command={record.version == null ? 'create' : 'save'}
                id={QUALITY_TEMPLATE_FORM}
                columns={3}
                submitPlacement="external"
                action={options.action}
                fields={[
                  {
                    name: 'name',
                    label: _('manufacturing_backend.field.name'),
                    type: 'text',
                    required: true,
                    value: record.name,
                  },
                  {
                    name: 'productId',
                    label: _('manufacturing_backend.field.product'),
                    type: 'select',
                    value: record.productId ?? '',
                    options: [
                      { value: '', label: _('manufacturing_backend.qualityTemplates.noProduct') },
                      ...options.products,
                    ],
                    help: _('manufacturing_backend.qualityTemplates.productHelp'),
                  },
                  {
                    name: 'active',
                    label: _('manufacturing_backend.qualityTemplates.inUse'),
                    type: 'checkbox',
                    value: record.active,
                  },
                ]}
                submit={_('manufacturing_backend.qualityTemplates.save')}
                submitVariant="primary"
              />
            ) : (
              <DescriptionList
                label={_('manufacturing_backend.qualityTemplates.general')}
                items={[
                  { id: 'name', label: _('manufacturing_backend.field.name'), value: record.name },
                  {
                    id: 'product',
                    label: _('manufacturing_backend.field.product'),
                    value:
                      options.products.find((option) => option.value === record.productId)?.label ??
                      record.productId ??
                      _('manufacturing_backend.qualityTemplates.noProduct'),
                  },
                ]}
              />
            )
          }
        />,
        <Surface
          title={_('manufacturing_backend.qualityTemplates.criteria')}
          body={stack([
            <Notice
              tone="info"
              title={_('manufacturing_backend.qualityTemplates.rule')}
              message={_('manufacturing_backend.qualityTemplates.ruleHelp')}
            />,
            <Grid
              id={`${QUALITY_TEMPLATE_FORM}-criteria`}
              config={criteriaGrid(_, record, options.configure)}
              posted={options.posted}
            />,
          ])}
        />,
      ]),
  }
}

/** The template page as its route and the client router draw it. */
export const qualityTemplatePageView = (
  _: Translator,
  frame: Frame,
  { runtime, ...data }: QualityTemplatePageData & { runtime?: FormPageProps },
): TemplateResult => {
  const { body, ...page } = qualityTemplateParts(_, null, data)
  return shell(
    _,
    page.title,
    <>
      <QualityTemplateHelp lang={_.locale === 'en' ? 'en' : 'vi'} />
      {withFormPage(
        <RecordPage variant="operational" width="wide" context={null} {...page} body={body()} />,
        runtime,
      )}
    </>,
    { ...frame, chrome: null, topbar: false },
  )
}
