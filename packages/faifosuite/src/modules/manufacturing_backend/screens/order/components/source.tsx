import type { Translator } from '@faifoapp/ketjs'
import { DescriptionList, Link, Surface } from 'faifo-design'
import { notice as Notice } from '../../../../../ui/state.tsx'
import { deliveryTime } from '../../../../../ui/delivery-time.ts'
import { textLines } from '../../../../../ui/text-lines.tsx'
import { stack } from '../../../../../ui/surfaces.tsx'
import type { ManufacturingOrderSource } from '../types.ts'

/** Where a drafted order came from (P12). */
export const sourceSection = (_: Translator, source: ManufacturingOrderSource) => {
  const due = deliveryTime(_.locale, source.delivery?.day, source.delivery?.window)
  return (
    <Surface
      title={_('manufacturing_backend.source.title')}
      body={stack([
        source.notice ? (
          <Notice
            tone="warning"
            title={_(`manufacturing_backend.source.notice.${source.notice}`)}
            message={_(
              `manufacturing_backend.source.noticeHelp.${source.done ? 'done.' : ''}${source.notice}`,
            )}
          />
        ) : null,
        <DescriptionList
          label={_('manufacturing_backend.source.title')}
          items={[
            {
              id: 'source',
              label: _('manufacturing_backend.field.orderSource'),
              value: _(`manufacturing_backend.orderSource.${source.kind}`),
            },
            ...(source.document
              ? [
                  {
                    id: 'document',
                    label: _(`manufacturing_backend.source.${source.kind === 'sale' ? 'sale' : 'rule'}`),
                    value: source.document.href ? (
                      <Link href={source.document.href} label={source.document.label} />
                    ) : (
                      source.document.label
                    ),
                  },
                ]
              : []),
            ...(due
              ? [{ id: 'deadline', label: _('manufacturing_backend.source.deadline'), value: due }]
              : []),
            ...(source.delivery?.recipientName
              ? [
                  {
                    id: 'recipientName',
                    label: _('manufacturing_backend.source.recipientName'),
                    value: source.delivery.recipientName,
                  },
                ]
              : []),
            ...(['cardMessage', 'ribbonText'] as const).flatMap((key) =>
              source.delivery?.[key]
                ? [
                    {
                      id: key,
                      label: _(`manufacturing_backend.source.${key}`),
                      value: textLines(source.delivery[key]),
                    },
                  ]
                : [],
            ),
          ]}
        />,
      ])}
    />
  )
}
