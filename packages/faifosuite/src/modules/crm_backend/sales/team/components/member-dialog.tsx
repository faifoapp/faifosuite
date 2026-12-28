import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit } from '../../shared/kit.tsx'
import { sheet } from '../../shared/sheet.tsx'
import { memberForm } from '../form.ts'

export const memberDialog = (k: Kit): JSXChild => {
  const { t, model } = k,
    team = model.team
  if (!team || !model.can.admin) return null
  const member = team.members.find((one) => one.id === k.query.get('memberId')),
    closeHref = k.here()
  return sheet(k, {
    title: member ? t('Sửa thành viên', 'Edit member') : t('Thêm thành viên', 'Add member'),
    description: team.name,
    size: 'small',
    closeHref,
    body: k.form({
      form: memberForm,
      columns: 1,
      label: t('Lưu thành viên', 'Save member'),
      about: member?.id ?? 'new',
      hidden: { teamId: team.id, memberId: member?.id ?? '', memberVersion: member?.version ?? 1 },
      cancelHref: closeHref,
      fields: [
        k.choose(
          'userId',
          t('Người dùng', 'User'),
          member?.userId ?? '',
          (model.memberCandidates ?? []).filter(
            (person) => person.id === member?.userId || !team.members.some((one) => one.userId === person.id),
          ),
          { required: true },
        ),
        k.field('capacity', t('Trọng số nhận việc', 'Assignment weight'), String(member?.capacity ?? 1), {
          type: 'number',
          min: 0,
          required: true,
          help: t(
            'Người có trọng số cao nhận nhiều hồ sơ hơn khi phân theo sức chứa.',
            'Higher weights receive more records under capacity assignment.',
          ),
        }),
        k.field('sequence', t('Thứ tự xoay vòng', 'Rotation order'), String(member?.sequence ?? 10), {
          type: 'number',
        }),
        k.check('active', t('Đang nhận hồ sơ', 'Receiving records'), member?.active ?? true),
      ],
    }),
  })
}
