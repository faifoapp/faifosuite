// Where a record goes: conversion, stage, owner, outcome and reopening.
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit } from '../shared/kit.tsx'
import type { CaseKind, SalesRecord } from '../shared/types.ts'
import { assignForm, closeForm, convertForm, moveForm, reopenForm } from './form.ts'
import type { Subject } from './subject.ts'

const openStages = (k: Kit, record: SalesRecord, kind: CaseKind) =>
  k.model.stages.filter(
    (stage) =>
      stage.active &&
      stage.terminalState === 'open' &&
      (!stage.teamId || stage.teamId === record.teamId) &&
      stage.allowedKinds.includes(kind),
  )

export const forecastFields = (k: Kit, record: SalesRecord) => [
  k.field(
    'expectedRevenue',
    k.t('Doanh thu dự kiến (₫)', 'Expected revenue (₫)'),
    String(record.revenue || ''),
    { type: 'number', min: 0, step: '1000', required: true },
  ),
  k.field('probability', k.t('Xác suất (%)', 'Probability (%)'), String(record.probability), {
    type: 'number',
    min: 0,
    max: 100,
    required: true,
  }),
  k.field('expectedClosing', k.t('Dự kiến chốt', 'Expected close'), record.closing, { type: 'date' }),
]

export const convertDialog = ({ k, detail, open }: Subject): JSXChild => {
  const { t } = k,
    stages = openStages(k, detail.record, 'opportunity')
  return open({
    title: t('Chuyển thành cơ hội', 'Convert to opportunity'),
    form: { form: convertForm },
    fields: [
      k.choose('stageId', t('Giai đoạn cơ hội', 'Opportunity stage'), stages[0]?.id ?? '', stages),
      ...forecastFields(k, detail.record),
    ],
    lead: k.muted(
      t(
        'Lead được giữ nguyên lịch sử, công việc và liên hệ; chỉ thêm giá trị dự kiến để vào dự báo.',
        'The lead keeps its history, activities and contact; it gains an expected value for the forecast.',
      ),
    ),
  })
}

export const closeDialog = ({ k, detail, open }: Subject): JSXChild => {
  const { t, fmt, words, model, query } = k,
    record = detail.record
  return open({
    title: t('Chốt kết quả', 'Close outcome'),
    size: 'small',
    form: { form: closeForm },
    fields: [
      k.field('terminalState', t('Kết quả', 'Outcome'), query.get('outcome') === 'lost' ? 'lost' : 'won', {
        type: 'radio',
        options: [
          { value: 'won', label: words.terminal.won },
          { value: 'lost', label: words.terminal.lost },
        ],
        span: 'full',
      }),
      k.choose(
        'lostReasonId',
        t('Lý do thất bại', 'Loss reason'),
        '',
        [{ id: '', name: t('Chỉ chọn khi thất bại', 'Only when lost') }, ...model.lostReasons],
        { help: t('Bắt buộc khi chốt thất bại.', 'Required when the outcome is lost.') },
      ),
      k.field('note', t('Ghi chú', 'Note'), '', { type: 'textarea', span: 'full' }),
    ],
    lead: k.muted(
      `${t('Giá trị', 'Value')}: ${fmt.money(record.revenue)} · ${t('Xác suất hiện tại', 'Current probability')}: ${record.probability}%`,
    ),
  })
}

export const moveDialog = ({ k, detail, open }: Subject): JSXChild => {
  const { t } = k,
    record = detail.record,
    stages = openStages(k, record, record.kind)
  return open({
    title: t('Chuyển giai đoạn', 'Move stage'),
    form: { form: moveForm, about: k.query.get('stage') ?? '' },
    size: 'small',
    fields: [
      k.field(
        'stageId',
        t('Giai đoạn mới', 'New stage'),
        stages.find((stage) => stage.id === k.query.get('stage'))?.id ?? record.stageId,
        {
          type: 'radio',
          optionsOrientation: 'vertical',
          span: 'full',
          options: stages.map((stage) => ({
            value: stage.id,
            label: stage.probability === null ? stage.name : `${stage.name} · ${stage.probability}%`,
          })),
        },
      ),
    ],
  })
}

export const assignDialog = ({ k, detail, open }: Subject): JSXChild => {
  const { t, model } = k
  return open({
    title: t('Phân công', 'Assign'),
    size: 'small',
    form: { form: assignForm },
    fields: [
      k.choose(
        'teamId',
        t('Đội', 'Team'),
        detail.record.teamId,
        model.teams.filter((team) => team.active),
      ),
      k.choose('assigneeUserId', t('Người phụ trách', 'Owner'), detail.record.assignee, [
        { id: '', name: t('Theo quy tắc của đội', "By the team's rule") },
        ...model.people,
      ]),
    ],
  })
}

export const reopenDialog = ({ k, open }: Subject): JSXChild =>
  open({
    title: k.t('Mở lại hồ sơ', 'Reopen record'),
    form: { form: reopenForm },
    size: 'small',
    fields: [
      k.field('reason', k.t('Lý do mở lại', 'Reason to reopen'), '', {
        type: 'textarea',
        required: true,
        span: 'full',
      }),
    ],
  })
