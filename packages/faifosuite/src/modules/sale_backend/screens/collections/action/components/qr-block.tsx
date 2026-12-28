import type { Row } from '@faifoapp/ketjs'
import { Notice, QrCode } from 'faifo-design'
import { str } from '../text.ts'

/** The QR the command made, or the notice that the account has none. */
export function qrBlock(qr: Row | undefined, label: (key: string) => string) {
  if (!qr) return null
  return qr.available ? (
    <QrCode
      value={str(qr.payload)}
      label={label('qr')}
      caption={[qr.bank, qr.number, qr.holder, qr.amount, qr.content].filter(Boolean).join(' · ')}
    />
  ) : (
    <Notice tone="info" title={label('qr')} message={label('qrUnavailable')} />
  )
}
