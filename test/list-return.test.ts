import assert from 'node:assert/strict'
import { test } from 'node:test'
import { listBack } from '../packages/faifosuite/src/ui/list-return.ts'

const LIST = '/admin/stock/shipments'
const back = (returnTo: string | null, scope = '') => {
  const source = new URL(`http://ket.local${LIST}/one${scope}`)
  if (returnTo !== null) source.searchParams.set('returnTo', returnTo)
  return listBack(source, LIST)
}

test('a record goes back to its row, whether or not its list had a query', () => {
  const row = '#row=fixture-stock-parcel-booked&top=120'
  assert.equal(back(`${LIST}${row}`), `${LIST}${row}`)
  assert.equal(back(`${LIST}?q=ghn${row}`), `${LIST}?q=ghn${row}`)
  assert.equal(back(`${LIST}?company=a${row}`, '?company=a'), `${LIST}?company=a${row}`)
  assert.equal(back(LIST), LIST)
  assert.equal(back(null), LIST)
})

test('a way back to another page, another scope or another hash leads to the plain list', () => {
  for (const other of [
    `${LIST}-old#row=one`,
    `${LIST}/two#row=one`,
    `${LIST}/../orders#row=one`,
    `//outside.invalid${LIST}#row=one`,
    `https://outside.invalid${LIST}#row=one`,
    `${LIST}?company=b#row=one`,
    `${LIST}#other`,
  ])
    assert.equal(back(other), LIST, other)
  assert.equal(back(`${LIST}#row=one`, '?company=a'), `${LIST}?company=a`)
})
