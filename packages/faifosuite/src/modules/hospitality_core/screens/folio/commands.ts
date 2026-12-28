// What the folio's dialogs write. Every command names the revision it was read at and one key per opened page, so
// a repeated send is the same write and a changed folio refuses it.
import type { RecordDefinition } from '../../../../ui/client/record-runtime.tsx'
import { receipt, selected, type FolioPageData } from './context.ts'

export const folioCommands: RecordDefinition<FolioPageData>['commands'] = {
  charge: {
    fn: 'hospitality_core.postFolioServiceCharge',
    input: (f, c) => ({
      ...receipt(c, 'charge'),
      description: String(f.get('description') ?? ''),
      type: String(f.get('type') ?? 'laundry'),
      quantity: String(f.get('quantity') ?? '1'),
      unitPrice: String(f.get('unitPrice') ?? '0'),
    }),
    after: 'reload',
  },
  void: {
    fn: 'hospitality_core.voidCharge',
    input: (f, c) => ({
      ...receipt(c, 'void'),
      id: selected(c).id,
      reason: String(f.get('reason') ?? ''),
    }),
    after: 'reload',
  },
  adjust: {
    fn: 'hospitality_core.adjustCharge',
    input: (f, c) => ({
      ...receipt(c, 'adjust'),
      chargeId: selected(c).id,
      amount: String(f.get('amount') ?? '0'),
      reason: String(f.get('reason') ?? ''),
    }),
    after: 'reload',
  },
  invoice: {
    fn: 'hospitality_billing.invoiceFolio',
    input: (f, c) => ({
      ...receipt(c, 'invoice'),
      buyerType: String(f.get('buyerType') ?? 'guest'),
      buyerName: String(f.get('buyerName') ?? ''),
      buyerTaxCode: String(f.get('buyerTaxCode') ?? ''),
      buyerAddress: String(f.get('buyerAddress') ?? ''),
      buyerEmail: String(f.get('buyerEmail') ?? ''),
    }),
    after: 'reload',
  },
  payment: {
    fn: 'hospitality_billing.recordFolioPayment',
    input: (f, c) => ({
      ...receipt(c, 'payment'),
      id: `folio-payment:${c.data.commandKey}`,
      amount: String(f.get('amount') ?? '0'),
      journalId: String(f.get('journalId') ?? ''),
      reference: String(f.get('reference') ?? ''),
      memo: String(f.get('memo') ?? ''),
    }),
    after: 'reload',
  },
}
