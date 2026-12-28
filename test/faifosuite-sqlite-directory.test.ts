import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import type { OpenStore } from '@faifoapp/ketjs'
import {
  createCommerceDeployment,
  createHospitalityDeployment,
  createFaifosuiteDeployment,
  createOfficeDeployment,
} from 'faifosuite/deployment'
import { openStore } from '../apps/faifosuite/config.ts'
import { scaffoldFaifosuite } from '../packages/faifosuite/src/scaffold/index.ts'

const factories = {
  faifosuite: createFaifosuiteDeployment,
  commerce: createCommerceDeployment,
  hospitality: createHospitalityDeployment,
  office: createOfficeDeployment,
}
type Config = Parameters<OpenStore>[0]

test('every packaged deployment opens SQLite in a folder that does not exist yet', async () => {
  const root = await mkdtemp(join(tmpdir(), 'faifosuite-sqlite-dir-'))
  try {
    const stores: Array<[string, OpenStore]> = [['npm start', openStore]]
    for (const [name, create] of Object.entries(factories)) stores.push([name, create().serve!.openStore!])
    for (const [name, open] of stores) {
      const sqliteFile = join(root, name, 'nested', 'app.db')
      const adapter = await open({ databaseUrl: null, sqliteFile } as Config)
      await adapter.close()
      assert.ok(existsSync(sqliteFile), `${name} did not create ${sqliteFile}`)
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('a PostgreSQL configuration creates no SQLite folder', async () => {
  const root = await mkdtemp(join(tmpdir(), 'faifosuite-sqlite-dir-'))
  const sqliteFile = join(root, 'unused', 'app.db')
  // Nothing listens on port 1: whatever the store does with it, the disk stays untouched.
  const config = { databaseUrl: 'postgres://nobody@127.0.0.1:1/none', sqliteFile } as Config
  try {
    // The packaged store only knows SQLite and refuses; the repository entry hands on to PostgreSQL.
    await assert.rejects(async () => createCommerceDeployment().serve!.openStore!(config))
    try {
      await (await openStore(config)).close()
    } catch {
      // Refusing an unreachable server is as good as deferring the connection.
    }
    assert.equal(existsSync(join(root, 'unused')), false)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

const freePort = () =>
  new Promise<number>((done) => {
    const server = createServer().listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo
      server.close(() => done(port))
    })
  })

const startServe = (cwd: string, args: string[], port: number, env: Record<string, string>) =>
  spawn(process.execPath, [resolve('packages/faifosuite/dist/cli.js'), 'serve', ...args], {
    cwd,
    env: {
      ...process.env,
      // The PostgreSQL CI job sets this for every step; this test is about SQLite.
      DATABASE_URL: undefined,
      KET_SQLITE: undefined,
      KET_STORAGE_DIR: undefined,
      // A new directory has neither: the development flags must be enough on their own.
      KET_SECRET: undefined,
      KET_DEV: undefined,
      PORT: String(port),
      ...env,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

/** Run the built CLI in `cwd` until it answers HTTP, hand its origin to `use`, then stop it. */
const serveOnce = async (
  cwd: string,
  args: string[],
  env: Record<string, string> = {},
  use: (origin: string) => Promise<void> = async () => {},
) => {
  const port = await freePort()
  const child = startServe(cwd, args, port, env)
  let output = ''
  child.stdout.on('data', (chunk) => (output += chunk))
  child.stderr.on('data', (chunk) => (output += chunk))
  const exited = new Promise((done) => child.once('exit', done))
  try {
    const deadline = Date.now() + 90_000
    while (true) {
      assert.equal(child.exitCode, null, `serve ${args.join(' ')} stopped:\n${output}`)
      assert.ok(Date.now() < deadline, `serve ${args.join(' ')} never answered:\n${output}`)
      try {
        await fetch(`http://127.0.0.1:${port}/`, { redirect: 'manual' })
        break
      } catch {
        await new Promise((done) => setTimeout(done, 100))
      }
    }
    await use(`http://127.0.0.1:${port}`)
  } finally {
    child.kill('SIGKILL')
    await exited
  }
}

test('faifosuite serve starts in an empty directory', async (t) => {
  const secret = { KET_SECRET: 'test-only-signing-key-0123456789abcdef' }
  const cases: Array<[string, string[], string, Record<string, string>?]> = [
    ['plain, given a signing key', [], '.ket/commerce.db', secret],
    ['--dev-admin, as a generated app runs it', ['--dev-admin'], '.ket/commerce.db'],
    ['--demo-data', ['--demo-data'], '.ket/commerce.db'],
    ['another product', ['--deployment', 'office', '--dev-admin'], '.ket/office.db'],
    ['KET_SQLITE elsewhere', ['--dev-admin'], 'data/own/shop.db', { KET_SQLITE: 'data/own/shop.db' }],
  ]
  for (const [name, args, database, env] of cases)
    await t.test(name, async () => {
      const cwd = await mkdtemp(join(tmpdir(), 'faifosuite-empty-'))
      try {
        await serveOnce(cwd, args, env)
        assert.ok(existsSync(join(cwd, database)), `${database} was not created`)
      } finally {
        await rm(cwd, { recursive: true, force: true })
      }
    })
})

test('plain serve still refuses to run without KET_SECRET', async () => {
  // The throwaway key belongs to --dev-admin and --demo-data only. `npm start` is this same command.
  const cwd = await mkdtemp(join(tmpdir(), 'faifosuite-empty-'))
  const child = startServe(cwd, [], await freePort(), {})
  let output = ''
  child.stdout.on('data', (chunk) => (output += chunk))
  child.stderr.on('data', (chunk) => (output += chunk))
  const closed = new Promise((done) => child.once('close', done))
  const stuck = setTimeout(() => child.kill('SIGKILL'), 90_000)
  try {
    await closed
    assert.equal(child.exitCode, 1, `plain serve did not refuse:\n${output}`)
    assert.match(output, /no KET_SECRET/)
  } finally {
    clearTimeout(stuck)
    await rm(cwd, { recursive: true, force: true })
  }
})

/** The local address a guide tells the reader to open. */
const signInPath = (guide: string) => {
  const found = [...guide.matchAll(/Open `http:\/\/127\.0\.0\.1:3000(\/[^`]*)`/gi)]
  const [first] = found
  assert.ok(first && found.length === 1, 'the guide names one local address')
  return first[1] as string
}

test('the address the guides give opens a sign-in form on a freshly generated app', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'faifosuite-guide-'))
  try {
    const app = join(parent, 'app')
    scaffoldFaifosuite('my_suite', app)
    const path = signInPath(await readFile(join(app, 'README.md'), 'utf8'))
    for (const guide of ['packages/faifosuite/README.md', 'docs/src/content/docs/faifosuite/quick-start.md'])
      assert.equal(signInPath(await readFile(guide, 'utf8')), path, guide)

    // What `npm run dev` runs, with the CLI this repository builds.
    const { scripts } = JSON.parse(await readFile(join(app, 'package.json'), 'utf8'))
    const args = String(scripts.dev).split(' ').slice(2)
    await serveOnce(app, args, {}, async (origin) => {
      const page = await fetch(`${origin}${path}`, { headers: { accept: 'text/html' }, redirect: 'manual' })
      assert.equal(page.status, 200, path)
      assert.match(await page.text(), /data-ui="login-form"/)

      const signedIn = await fetch(`${origin}${path}`, {
        method: 'POST',
        headers: { accept: 'text/html' },
        body: new URLSearchParams({ login: 'admin', password: 'admin' }),
        redirect: 'manual',
      })
      assert.equal(signedIn.status, 303, 'admin / admin signs in')
    })
  } finally {
    await rm(parent, { recursive: true, force: true })
  }
})
