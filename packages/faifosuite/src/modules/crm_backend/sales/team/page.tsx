// One sales team: its load, its members and the rules that send it records.
import { EmptyState, LinkButton, RecordPage, Stack, Text } from 'faifo-design'
import { iconPlus } from 'faifo-design/icons'
import { configurationDialog } from '../configuration/components/dialogs.tsx'
import { salesIsland } from '../shared/screen-island.tsx'
import { memberTable, teamMetrics, teamRules } from './components/load.tsx'
import { memberDialog } from './components/member-dialog.tsx'

export const teamIsland = salesIsland(({ t }) => ({
  page: (k) => {
    const { words, model } = k,
      team = model.team,
      admin = model.can.admin,
      back = k.back(t('Về Cấu hình CRM', 'Back to CRM configuration'), k.href('crm-settings'))
    if (!team) {
      const title = t('Không tìm thấy đội', 'Team unavailable')
      return RecordPage({
        title,
        variant: 'operational',
        width: 'wide',
        context: back,
        body: EmptyState({
          visual: 'locked',
          title,
          message: t('Đội không tồn tại hoặc đã bị xóa.', 'The team does not exist or was removed.'),
        }),
      })
    }
    return RecordPage({
      title: team.name,
      variant: 'operational',
      width: 'wide',
      context: back,
      status: team.active
        ? k.badge(t('Đang hoạt động', 'Active'), 'positive')
        : k.badge(t('Tạm dừng', 'Paused'), 'warning'),
      meta: Text({
        children: `${words.assignmentMode[team.assignmentMode] ?? team.assignmentMode} · ${t('Trưởng nhóm', 'Leader')} ${k.owner(team.leaderUserId)}`,
        variant: 'bodySm',
        tone: 'muted',
      }),
      actions: k.group([
        admin
          ? LinkButton({
              label: t('Sửa đội', 'Edit team'),
              href: k.here({ dialog: 'config', group: 'teams', configId: team.id }),
              variant: 'secondary',
            })
          : null,
        admin
          ? LinkButton({
              label: t('Thêm thành viên', 'Add member'),
              href: k.here({ dialog: 'member' }),
              variant: 'primary',
              icon: iconPlus,
            })
          : null,
      ]),
      body: Stack({
        items: [
          k.notices(),
          teamMetrics(k, team),
          memberTable(k, team),
          teamRules(k, team.rules ?? model.rules ?? []),
        ],
      }),
    })
  },
  dialog: (k) => (k.query.get('dialog') === 'member' ? memberDialog(k) : configurationDialog(k)),
}))
