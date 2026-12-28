// Two people saving the same revision: the second is refused and the first one's content stays. A third
// connection holds the row, so both calls have read the old revision before either of them can write.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { callFn, compose, migrateOne } from '@faifoapp/ketjs'
import type { Adapter, Row } from '@faifoapp/ketjs'
import { postgresAdapter } from '@faifoapp/ketjs-postgres'
import { address, company, loyalty, manufacturing, partner, pricing, product } from 'faifosuite'
import { stock, uom, user } from 'faifosuite'
import { adminUrl, live } from './postgres-live.ts'

const modules = [address, partner, company, user, uom, product, pricing, stock, manufacturing, loyalty]
const manifest = compose(modules, { headless: true, companies: true })
const scope = { company: 'acme', branches: null }

const call = async (adapter: Adapter, name: string, input: Record<string, unknown>) =>
  (await callFn(name, input, { adapter, manifest, scope })).value as Row

/** A scratch database with a company, two editors' connections, and a way to race them on one row. */
const setup = async () => {
  const database = `ket_concurrent_save_${process.pid}_${Date.now()}`
  const databaseUrl = new URL(adminUrl)
  databaseUrl.pathname = `/${database}`
  const admin = postgresAdapter(adminUrl.toString(), { max: 1 })
  const [first, second, holder] = [1, 2, 3].map(() =>
    postgresAdapter(databaseUrl.toString(), { max: 2 }),
  ) as [Adapter, Adapter, Adapter]
  await admin.open()
  const close = async () => {
    await Promise.all([first, second, holder].map((adapter) => adapter.close().catch(() => {})))
    await admin.exec(`DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`).catch(() => {})
    await admin.close()
  }
  try {
    await admin.exec(`CREATE DATABASE "${database}"`)
    await Promise.all([first.open(), second.open(), holder.open()])
    await migrateOne(first, manifest)
    await call(first, 'partner.savePartner', { id: 'acme-party', kind: 'company', name: 'ACME' })
    await call(first, 'company.saveCompany', {
      id: 'acme',
      code: 'ACME',
      partnerId: 'acme-party',
      currency: 'VND',
    })
  } catch (error) {
    await close()
    throw error
  }

  const waiting = async () =>
    Number(
      (
        await admin.all(
          `SELECT COUNT(*) AS n FROM pg_stat_activity WHERE datname = $1 AND wait_event_type = 'Lock'`,
          [database],
        )
      )[0]!.n,
    )

  /** Runs both saves while the row is held, and lets go once both are waiting to write it. */
  const race = async (
    table: string,
    id: string,
    save: (adapter: Adapter, editor: string) => Promise<Row>,
  ) => {
    let release = () => {}
    let held = () => {}
    const locked = new Promise<void>((resolve) => (held = resolve))
    const holding = holder.tx(async (tx) => {
      await tx.all(`SELECT id FROM ${table} WHERE id = $1 FOR UPDATE`, [id])
      held()
      await new Promise<void>((resolve) => (release = resolve))
    })
    await locked
    const saves = Promise.all([save(first, 'First'), save(second, 'Second')])
    try {
      for (let tries = 0; (await waiting()) < 2; tries++) {
        assert.ok(tries < 400, 'both saves reach the write')
        await new Promise((resolve) => setTimeout(resolve, 25))
      }
    } finally {
      release()
      await holding
    }
    const [one, two] = await saves
    assert.deepEqual([one, two].map((row) => Boolean(row.ok)).sort(), [false, true], 'one save wins')
    return { winner: one!.ok ? 'First' : 'Second', refused: one!.ok ? two! : one! }
  }

  return { first, race, close }
}

test('PostgreSQL: two saves of one quality template revision keep the first one', live, async () => {
  const r = await setup()
  try {
    const template = (editor: string) => ({
      id: 'inspection',
      name: `${editor} inspection`,
      criteria: [{ name: `${editor} criterion`, kind: 'passFail' }],
    })
    assert.equal((await call(r.first, 'manufacturing.saveQualityTemplate', template('Owner'))).ok, true)

    const { winner, refused } = await r.race(
      'manufacturing_quality_template',
      'inspection',
      (adapter, editor) =>
        call(adapter, 'manufacturing.saveQualityTemplate', { ...template(editor), version: 1 }),
    )
    assert.deepEqual(refused.errors, [{ field: 'version', code: 'manufacturing.error.version' }])
    const saved = await call(r.first, 'manufacturing.getQualityTemplate', { id: 'inspection' })
    assert.equal(saved.version, 2)
    assert.equal(saved.name, `${winner} inspection`)
    assert.deepEqual(
      (saved.criteria as Row[]).map((criterion) => criterion.name),
      [`${winner} criterion`],
    )
  } finally {
    await r.close()
  }
})

test('PostgreSQL: two changes of one loyalty program revision keep the first one', live, async () => {
  const r = await setup()
  try {
    const configure = (adapter: Adapter, expectedVersion: number, editor: string) =>
      call(adapter, 'loyalty.program.configure', {
        id: 'design',
        expectedVersion,
        entity: 'program',
        values: {
          name: `${editor} program`,
          programType: 'loyalty',
          currency: 'VND',
          appliesOn: 'both',
          availableSale: true,
          availablePos: true,
        },
      })
    const inspect = () => call(r.first, 'loyalty.program.inspect', { id: 'design' })
    assert.equal((await configure(r.first, 0, 'Owner')).ok, true)

    let version = Number((await inspect()).configVersion)
    const edit = await r.race('loyalty_program', 'design', (adapter, editor) =>
      configure(adapter, version, editor),
    )
    assert.match(JSON.stringify(edit.refused.errors), /loyalty\.error\.concurrent/)
    const edited = await inspect()
    assert.equal(edited.name, `${edit.winner} program`)
    assert.equal(Number(edited.configVersion), version + 1)

    version = Number(edited.configVersion)
    const archive = await r.race('loyalty_program', 'design', (adapter) =>
      call(adapter, 'loyalty.program.transition', {
        id: 'design',
        expectedVersion: version,
        action: 'archive',
      }),
    )
    assert.match(JSON.stringify(archive.refused.errors), /loyalty\.error\.concurrent/)
    assert.equal(Number((await inspect()).configVersion), version + 1)
  } finally {
    await r.close()
  }
})
