// The trial of a page drawn outside FaifoSuite (self_drawn.spec.ts). Its browser entry is compiled the way
// FaifoSuite compiles its own, and every FaifoSuite import resolves through the package's public entries to
// what the build wrote into dist. Sample data only, in a database made for the run.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { createIslandCompiler } from '@faifoapp/ketjs-view-tools/island-build'
import { build } from 'esbuild'

const here = fileURLToPath(new URL('.', import.meta.url))
const root = resolve(here, '../../..')
const out = join(root, '.build/e2e-self-drawn', String(process.env.E2E_PORT ?? '4173'))
rmSync(out, { recursive: true, force: true })
mkdirSync(join(out, 'client'), { recursive: true })

const entry = relative(root, join(here, 'client.tsx'))
const compiler = await createIslandCompiler(
  root,
  { clients: { trial: { entry, output: relative(root, join(out, 'client/client.mjs')) } }, compress: false },
  { production: true },
)
const built = await compiler.build(new Set([join(root, entry)]), true)
writeFileSync(join(out, 'client/client.mjs'), built.get('trial'))

await build({
  entryPoints: [join(here, 'app.tsx')],
  outfile: join(out, 'app.mjs'),
  bundle: true,
  format: 'esm',
  platform: 'node',
  packages: 'external',
  jsx: 'automatic',
  jsxImportSource: '@faifoapp/ketjs-view',
})

const { trialDeployment } = await import(pathToFileURL(join(out, 'app.mjs')).href)
process.env.KET_SQLITE = join(out, 'trial.sqlite')
process.env.KET_SECRET = 'self-drawn-e2e-secret'
const app = await createTestDeployment(trialDeployment, {
  worker: false,
  port: Number(process.env.E2E_PORT ?? 4173),
})

// One person of one company, so the account box has somebody to name and to sign out.
const fixture = async (name, input) => {
  const result = await app.fixture.call(name, input, { scope: { company: 'default', branches: null } })
  if (result.value?.ok === false)
    throw new Error(`${name} refused the fixture: ${JSON.stringify(result.value)}`)
}
await fixture('partner.savePartner', { id: 'company', name: 'Công ty A', kind: 'company' })
await fixture('company.saveCompany', { id: 'default', partnerId: 'company', currency: 'VND' })
await fixture('user.createUser', {
  id: 'person',
  login: 'person',
  password: 'isolated-test-only',
  name: 'Người thử',
  defaultCompanyId: 'default',
})
await fixture('user.grantCompany', { id: 'person-default', userId: 'person', companyId: 'default' })

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => app.close().then(() => process.exit(0)))
