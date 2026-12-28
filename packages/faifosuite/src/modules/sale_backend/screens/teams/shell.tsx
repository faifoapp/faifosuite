import type { Translator } from '@faifoapp/ketjs'
import type { Frame } from '../../../../ui/page-kit.ts'
import { catalogPage } from '../shared/catalog-page.tsx'
import { SaleTeamHelp } from './components/help.tsx'
import { teamControls, teamFooter, teamResults } from './components/list.tsx'
import { TEAM_KIND } from './paths.ts'
import { teamAddress } from './query.ts'

export const teamsPageView = (_: Translator, frame: Frame, data: { href: string; create: boolean }) =>
  catalogPage(_, frame, new URL(data.href), {
    name: 'team',
    address: teamAddress,
    list: { controls: teamControls, results: teamResults, footer: teamFooter },
    words: ['status', 'active', 'archived', 'all', 'leaderName', 'memberCount', 'monthlyTarget'],
    help: (lang) => <SaleTeamHelp lang={lang} />,
    create: data.create ? TEAM_KIND : null,
  })
