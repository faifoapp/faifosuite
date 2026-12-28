import { formPage } from '../components/form-page.tsx'
import { SKILLS_PATH } from '../paths.ts'
import { operatorSkillsParts, type OperatorSkillsPageData } from './shell.tsx'

/** The grid alone runs on the runtime; the page keeps its title and guide. */
export const operatorSkillsPage = formPage<OperatorSkillsPageData>({
  kind: 'manufacturing.operator-skills',
  path: () => SKILLS_PATH,
  command: `${SKILLS_PATH}/command`,
  parts: operatorSkillsParts,
  grids: ['skills'],
  panel: true,
  commands: { save: {} },
})
