import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withCurrentSearch } from '../packages/faifosuite/src/modules/account_backend/filter-search.ts'

test('a period form takes the search from the address and starts at the first page', () => {
  const data = new FormData()
  for (const [name, value] of [
    ['q', 'typed before'],
    ['lang', 'vi'],
    ['accountId', 'cash'],
    ['dateFrom', '2026-02-01'],
    ['dateTo', ''],
  ])
    data.append(name!, value!)
  withCurrentSearch(
    new URL('http://ket.local/x?lang=vi&q=typed+since&f=a&f=b&page=3&accountId=bank&dateFrom=2026-01-01'),
    ['accountId', 'dateFrom', 'dateTo'],
    data,
  )
  assert.deepEqual(
    [...data],
    [
      ['accountId', 'cash'],
      ['dateFrom', '2026-02-01'],
      ['dateTo', ''],
      ['lang', 'vi'],
      ['q', 'typed since'],
      ['f', 'a'],
      ['f', 'b'],
    ],
  )
})

test('a search cleared since the page was drawn is not sent back', () => {
  const data = new FormData()
  data.append('q', 'old')
  data.append('dateFrom', '2026-02-01')
  withCurrentSearch(new URL('http://ket.local/x'), ['dateFrom', 'dateTo'], data)
  assert.deepEqual([...data], [['dateFrom', '2026-02-01']])
})
