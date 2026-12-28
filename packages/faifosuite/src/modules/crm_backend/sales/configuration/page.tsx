// How CRM works for this company: teams and assignment, the sales process, lead scoring.
import { Notice, Stack, Tabs, WorkspacePage } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { salesIsland } from '../shared/screen-island.tsx'
import { configurationDialog } from './components/dialogs.tsx'
import { processTab } from './components/process.tsx'
import { scoringTab } from './components/scoring.tsx'
import { teamsTab } from './components/teams.tsx'

export const configurationIsland = salesIsland(({ t }) => ({
  page: (k) => {
    const settings = k.model.settings!,
      asked = k.query.get('tab'),
      tab = asked === 'process' || asked === 'scoring' ? asked : 'people'
    const item = (id: typeof tab, label: string) => ({
      id,
      label,
      href: k.here({ tab: id === 'people' ? null : id }),
      active: tab === id,
    })
    return WorkspacePage({
      title: t('Cấu hình CRM', 'CRM configuration'),
      variant: 'operational',
      controls: Tabs({
        id: 'crm-settings-tabs',
        label: t('Nhóm cấu hình', 'Configuration groups'),
        items: [
          item('people', t('Đội & phân công', 'Teams & assignment')),
          item('process', t('Quy trình bán hàng', 'Sales process')),
          item('scoring', t('Chấm điểm lead', 'Lead scoring')),
        ],
      }),
      body: Stack({
        items: [
          k.notices(),
          ...(k.model.can.admin
            ? []
            : [
                Notice({
                  tone: 'info',
                  title: t('Chỉ xem cấu hình', 'Configuration is read only'),
                  message: t(
                    'Chỉ quản lý được sửa đội, quy trình và quy tắc.',
                    'Only managers can change teams, process and rules.',
                  ),
                }),
              ]),
          ...(tab === 'process'
            ? processTab(k, settings.groups, settings.quotationPolicy)
            : tab === 'scoring'
              ? scoringTab(k, settings.groups, settings.simulation)
              : teamsTab(k, settings.groups, settings.simulation)),
        ] as JSXChild[],
      }),
    })
  },
  dialog: configurationDialog,
}))
