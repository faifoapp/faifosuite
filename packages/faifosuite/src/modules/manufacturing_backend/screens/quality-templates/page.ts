import { formPage } from '../components/form-page.tsx'
import { QUALITY_TEMPLATES_PATH } from '../paths.ts'
import { qualityTemplateForm } from './form.ts'
import { type QualityTemplatePageData, qualityTemplateParts } from './record.tsx'

const version = ({ record }: QualityTemplatePageData) => ({
  version: record.version == null ? '' : String(record.version),
})

export const qualityTemplatePage = formPage<QualityTemplatePageData>({
  kind: 'manufacturing.quality-template',
  path: (id) => `${QUALITY_TEMPLATES_PATH}/${encodeURIComponent(id)}`,
  command: `${QUALITY_TEMPLATES_PATH}/command`,
  parts: qualityTemplateParts,
  grids: ['criteria'],
  commands: {
    create: { extra: version, form: qualityTemplateForm, after: 'open' },
    save: { extra: version, form: qualityTemplateForm },
  },
})
