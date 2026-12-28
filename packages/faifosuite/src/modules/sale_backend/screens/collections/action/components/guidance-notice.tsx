import type { Row, Translator } from '@faifoapp/ketjs'
import { Link, Notice, Stack } from 'faifo-design'
import { Surface } from '../../../../../../ui/page-kit.ts'
import type { ActionPageProps } from '../types.ts'
import { str } from '../text.ts'

/** What the payment-evidence rules say, as a warning above the collect form. */
export function guidanceNotice(
  _: Translator,
  { action, guidance }: ActionPageProps,
  label: (key: string) => string,
) {
  const text = (guidance?.[_.locale] ?? guidance?.en) as Row | undefined
  if (action !== 'collect' || !guidance || !text) return null
  return (
    <Surface
      body={
        <Stack
          items={[
            <Notice tone="warning" title={str(text.title)} message={str(text.message)} />,
            <Link href={str(guidance.source)} label={label('paymentGuidanceSource')} />,
          ]}
        />
      }
    />
  )
}
