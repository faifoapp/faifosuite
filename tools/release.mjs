// Release preparation is executable evidence, not a checklist someone can forget.
// It verifies every public workspace, packs exactly what npm would receive,
// installs those tarballs into a clean consumer, and boots a generated project.

import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const node = process.execPath
const command = process.argv[2] ?? 'check'

// One package is published. Website Studio's client and Flow's client and component kit are
// folders inside it, built by tools/build.mjs.
const workspaces = [
  {
    name: 'faifosuite',
    dir: 'packages/faifosuite',
    // The sum of what the five packages of KetJS's suite were allowed before they became one.
    maxPackedBytes: 35_500_000,
    requiredPaths: [
      'LICENSE',
      'README.md',
      'package.json',
      'dist/index.js',
      'dist/index.d.ts',
      'dist/cli.js',
      'dist/website-client/client/index.js',
      'dist/website-client/client/styles.css',
      'dist/website-client/server/extensions.js',
      'dist/flow-ui/index.mjs',
      'dist/flow-ui/styles.css',
      'dist/flow-ui/LUCIDE-LICENSE',
      'dist/flow-client/index.mjs',
      'dist/flow-client/workspace.mjs',
      'dist/flow-client/server-extensions.mjs',
      'dist/flow-client/NOTICE',
    ],
  },
]

/** @param {string} message @returns {never} */
const fail = (message) => {
  throw new Error(`release check failed: ${message}`)
}

/** @param {string} path */
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))

/**
 * @param {string} executable
 * @param {string[]} args
 * @param {{ cwd?: string, env?: NodeJS.ProcessEnv, capture?: boolean }} [options]
 */
const run = (executable, args, options = {}) => {
  const result = spawnSync(executable, args, {
    cwd: options.cwd ?? ROOT,
    encoding: 'utf8',
    env: { ...process.env, ...options.env },
    // `npm pack --json` lists every file; the faifosuite package alone prints more than 1 MB.
    maxBuffer: 64 * 1024 * 1024,
    stdio: options.capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    if (options.capture) process.stderr.write(`${result.stdout ?? ''}${result.stderr ?? ''}`)
    fail(`${basename(executable)} ${args.join(' ')} exited with ${result.status}`)
  }
  return result.stdout ?? ''
}

/** @param {unknown} value @returns {string[]} */
const exportedPaths = (value) => {
  if (typeof value === 'string') return [value]
  if (!value || typeof value !== 'object') return []
  return Object.values(/** @type {Record<string, unknown>} */ (value)).flatMap(exportedPaths)
}

const verifyMetadata = () => {
  const rootPackage = readJson(join(ROOT, 'package.json'))
  const version = rootPackage.version
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) fail(`invalid root version ${version}`)
  const license = readFileSync(join(ROOT, 'LICENSE'), 'utf8')

  for (const workspace of workspaces) {
    const directory = join(ROOT, workspace.dir)
    const manifest = readJson(join(directory, 'package.json'))
    if (manifest.name !== workspace.name) fail(`${workspace.dir} declares name ${manifest.name}`)
    if (manifest.version !== version)
      fail(`${workspace.name} is ${manifest.version}; all public packages must be ${version}`)
    if (manifest.private === true) fail(`${workspace.name} is private`)
    if (manifest.license !== 'MIT') fail(`${workspace.name} must declare the license MIT`)
    if (manifest.engines?.node !== rootPackage.engines?.node)
      fail(`${workspace.name} must match the workspace Node engine range`)
    if (manifest.publishConfig?.access !== 'public') fail(`${workspace.name} is not configured public`)
    if (manifest.publishConfig?.provenance !== true) fail(`${workspace.name} does not require provenance`)
    if (manifest.publishConfig?.registry !== 'https://registry.npmjs.org/')
      fail(`${workspace.name} does not pin the public npm registry`)
    if (manifest.repository?.url !== 'git+https://github.com/faifoapp/faifosuite.git')
      fail(`${workspace.name} has the wrong repository URL`)
    if (manifest.repository?.directory !== workspace.dir)
      fail(`${workspace.name} has the wrong repository directory`)
    if (!manifest.files?.includes('dist')) fail(`${workspace.name} does not restrict files to dist`)
    if (manifest.scripts?.prepack !== 'npm run build --prefix ../..')
      fail(`${workspace.name} does not build before packing`)
    if (!existsSync(join(directory, 'README.md'))) fail(`${workspace.name} has no package README`)
    // A package may append third-party notices, but must retain the full license.
    if (!readFileSync(join(directory, 'LICENSE'), 'utf8').startsWith(license))
      fail(`${workspace.name} does not carry the repository license`)
    for (const target of exportedPaths(manifest.exports)) {
      const path = join(directory, target)
      if (!existsSync(path)) fail(`${workspace.name} export ${target} does not exist; run the build first`)
    }
    for (const target of Object.values(manifest.bin ?? {})) {
      const path = join(directory, target)
      if (!existsSync(path)) fail(`${workspace.name} bin ${target} does not exist`)
    }
  }

  const byName = new Map(
    workspaces.map((workspace) => [workspace.name, readJson(join(ROOT, workspace.dir, 'package.json'))]),
  )
  for (const [name, manifest] of byName) {
    for (const [dependency, wanted] of Object.entries(manifest.dependencies ?? {})) {
      if (byName.has(dependency) && wanted !== version)
        fail(`${name} must depend on ${dependency}@${version}, not ${wanted}`)
    }
  }

  const suiteScaffold = readFileSync(join(ROOT, 'packages/faifosuite/src/scaffold/index.ts'), 'utf8')
  if (!suiteScaffold.includes(`const VERSION = '${version}'`))
    fail(`faifosuite new does not scaffold the release version ${version}`)
  const suiteKetjs = byName.get('faifosuite')?.dependencies?.['@faifoapp/ketjs']
  if (!suiteScaffold.includes(`const KETJS_VERSION = '${suiteKetjs}'`))
    fail(`faifosuite new does not scaffold the KetJS version ${suiteKetjs} the package depends on`)
  const lock = readJson(join(ROOT, 'package-lock.json'))
  if (lock.version !== undefined && lock.version !== version) fail(`package-lock root is ${lock.version}`)
  for (const workspace of workspaces) {
    const locked = lock.packages?.[workspace.dir]
    if (locked?.version !== version)
      fail(`package-lock has ${workspace.name}@${locked?.version ?? 'missing'}`)
  }
  return version
}

/** @param {string} destination @param {string} version */
const pack = (destination, version) => {
  mkdirSync(destination, { recursive: true })
  /** @type {Map<string, string>} */
  const tarballs = new Map()
  for (const workspace of workspaces) {
    const stdout = run(
      npm,
      ['pack', '--json', '--ignore-scripts', '--pack-destination', destination, join(ROOT, workspace.dir)],
      { capture: true },
    )
    const start = stdout.indexOf('[')
    const result =
      /** @type {{ name: string, version: string, size: number, unpackedSize: number, entryCount: number, filename: string, files: Array<{ path: string }> }} */ (
        JSON.parse(start >= 0 ? stdout.slice(start) : stdout)[0]
      )
    if (result.name !== workspace.name || result.version !== version)
      fail(`npm packed ${result.name}@${result.version} from ${workspace.name}`)
    if (result.size > workspace.maxPackedBytes)
      fail(`${workspace.name} grew to ${result.size} packed bytes (limit ${workspace.maxPackedBytes})`)
    const paths = new Set(result.files.map((file) => file.path))
    const requiredPaths = workspace.requiredPaths ?? [
      'LICENSE',
      'README.md',
      'package.json',
      'dist/index.js',
      'dist/index.d.ts',
    ]
    for (const required of requiredPaths)
      if (!paths.has(required)) {
        fail(`${workspace.name} tarball omitted ${required}`)
      }
    if (workspace.name === 'faifosuite') {
      for (const path of paths)
        if (/^dist\/flow-client\/(.*\/)?(atlas|test|client|node_modules)(\/|$)/.test(path))
          fail(`core tarball includes development source: ${path}`)
    }
    const tarball = join(destination, result.filename)
    if (!existsSync(tarball)) fail(`${workspace.name} tarball was not written`)
    tarballs.set(workspace.name, tarball)
    console.log(
      `packed ${workspace.name}@${version}: ${result.size} bytes, ${result.unpackedSize} unpacked, ${result.entryCount} files`,
    )
  }
  return tarballs
}

/** @param {Map<string, string>} tarballs @param {string} version @param {string} parent */
const smoke = (tarballs, version, parent) => {
  /** @param {string} name @returns {string} */
  const tarball = (name) => {
    return tarballs.get(name) ?? fail(`missing tarball for ${name}`)
  }
  const consumer = join(parent, 'consumer')
  mkdirSync(consumer)
  writeFileSync(
    join(consumer, 'package.json'),
    `${JSON.stringify({ name: 'ket-release-smoke', private: true, type: 'module' }, null, 2)}\n`,
  )
  run(
    npm,
    [
      'install',
      '--ignore-scripts',
      '--no-audit',
      '--no-fund',
      '--package-lock=false',
      ...workspaces.map((workspace) => tarball(workspace.name)),
    ],
    { cwd: consumer },
  )
  run(
    node,
    [
      '--input-type=module',
      '--eval',
      `await Promise.all([import('@faifoapp/ketjs-view'), import('faifo-design'), import('faifo-design/contract'), import('faifo-design/catalogue'), import('@faifoapp/ketjs'), import('@faifoapp/ketjs/theme'), import('@faifoapp/ketjs/testing'), import('faifosuite'), import('faifosuite/deployment'), import('faifosuite/ui'), import('faifosuite/record-client'), import('faifosuite/backend'), import('faifosuite/flow-ui'), import('faifosuite/flow-ui/workspace'), import('faifosuite/flow-ui/documents'), import('faifosuite/flow-client'), import('faifosuite/flow-client/server'), import('faifosuite/website-client'), import('faifosuite/website-client/server')])`,
    ],
    { cwd: consumer },
  )

  // A tarball consumer has no private checkout or fixture runtime to fall back to.
  run(
    node,
    [
      '--input-type=module',
      '--eval',
      `
    import assert from 'node:assert/strict';
    import {createFlowWorkspace,routes} from 'faifosuite/flow-client';
    import {renderToStaticString} from '@faifoapp/ketjs-view';
    assert.equal(Object.keys(routes).length,80);
    for(const key of ['performance','workload','goals','github','atlas','gantt','automations','epic-map']) assert.equal(routes[key],undefined);
    assert.match(renderToStaticString(createFlowWorkspace({screen:'my-work'}).view()),/data-flow/);
    assert.throws(()=>import.meta.resolve('@repo/flow-pro-client'));
  `,
    ],
    { cwd: consumer },
  )

  const generatedSuite = join(parent, 'generated-suite')
  run(node, [
    join(consumer, 'node_modules/faifosuite/dist/cli.js'),
    'new',
    'release_suite',
    '--dir',
    generatedSuite,
  ])
  const generatedSuitePackage = readJson(join(generatedSuite, 'package.json'))
  if (generatedSuitePackage.dependencies?.['faifosuite'] !== `^${version}`)
    fail(
      `faifosuite new generated faifosuite dependency ${generatedSuitePackage.dependencies?.['faifosuite']}`,
    )
  const suiteKetjs = readJson(join(ROOT, 'packages/faifosuite/package.json')).dependencies['@faifoapp/ketjs']
  // New apps must use the same exact KetJS release as the FaifoSuite package.
  if (generatedSuitePackage.dependencies?.['@faifoapp/ketjs'] !== suiteKetjs)
    fail(
      `faifosuite new must pin @faifoapp/ketjs to ${suiteKetjs}, not ${generatedSuitePackage.dependencies?.['@faifoapp/ketjs']}`,
    )
  run(
    npm,
    [
      'install',
      '--ignore-scripts',
      '--no-audit',
      '--no-fund',
      '--package-lock=false',
      // faifosuite depends on the Flow and Website packages of the same version,
      // which are not on npm yet, so every candidate tarball is installed.
      ...workspaces.map((workspace) => tarball(workspace.name)),
    ],
    { cwd: generatedSuite },
  )
  run(node, [join(generatedSuite, 'node_modules/faifosuite/dist/cli.js'), '--help'], {
    cwd: generatedSuite,
  })
  const cliVersion = run(node, [join(generatedSuite, 'node_modules/faifosuite/dist/cli.js'), '--version'], {
    cwd: generatedSuite,
    capture: true,
  }).trim()
  if (cliVersion !== version) fail(`faifosuite --version printed ${cliVersion}, not ${version}`)

  console.log('tarball consumer imports and all generated application smoke tests passed')
}

/** @param {string} name @param {string} version */
const publishedShasum = (name, version) => {
  const result = spawnSync(npm, ['view', `${name}@${version}`, 'dist.shasum', '--json'], {
    cwd: ROOT,
    encoding: 'utf8',
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  if (result.error) throw result.error
  if (result.status === 0) return JSON.parse(result.stdout)
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`
  if (output.includes('E404')) return undefined
  process.stderr.write(output)
  fail(`could not inspect ${name}@${version} on npm`)
}

/** @param {string} tarball @param {string} version */
export const npmPublishArgs = (tarball, version) => [
  'publish',
  tarball,
  '--access',
  'public',
  '--provenance',
  '--tag',
  version.includes('-') ? 'next' : 'latest',
]

/** @param {Map<string, string>} tarballs @param {string} version */
const publish = (tarballs, version) => {
  if (process.env.GITHUB_ACTIONS !== 'true') fail('publish is restricted to GitHub Actions')
  if (process.env.GITHUB_REPOSITORY !== 'faifoapp/faifosuite')
    fail('publish is restricted to the public faifoapp/faifosuite release repository')
  if (process.env.RELEASE_TAG !== `v${version}`)
    fail(`release tag ${process.env.RELEASE_TAG ?? 'missing'} does not match v${version}`)

  for (const workspace of workspaces) {
    const tarball = tarballs.get(workspace.name) ?? fail(`missing tarball for ${workspace.name}`)
    const localShasum = createHash('sha1').update(readFileSync(tarball)).digest('hex')
    const remoteShasum = publishedShasum(workspace.name, version)
    if (remoteShasum !== undefined) {
      if (remoteShasum !== localShasum)
        fail(`${workspace.name}@${version} exists with different contents; refusing to continue`)
      console.log(`already published ${workspace.name}@${version} with matching contents; skipping`)
      continue
    }
    run(npm, npmPublishArgs(tarball, version))
  }
}

if (import.meta.main) {
  if (!['check', 'pack', 'publish'].includes(command))
    fail('usage: node tools/release.mjs check|pack|publish')
  const version = verifyMetadata()
  const temporary = mkdtempSync(join(tmpdir(), 'faifosuite-release-'))
  const destination = command === 'pack' ? join(ROOT, '.release') : join(temporary, 'tarballs')
  if (command === 'pack') {
    rmSync(destination, { recursive: true, force: true })
    mkdirSync(destination, { recursive: true })
  }
  try {
    const tarballs = pack(destination, version)
    if (command === 'publish') publish(tarballs, version)
    else smoke(tarballs, version, temporary)
    if (command === 'pack') console.log(`release tarballs are ready in ${destination}`)
  } finally {
    rmSync(temporary, { recursive: true, force: true })
  }
}
