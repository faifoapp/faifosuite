#!/usr/bin/env node
// FaifoSuite — the runnable entry.
//
//   npm start                                  SQLite in .ket/faifosuite.db
//   DATABASE_URL=postgres://… npm start        Postgres
//   npm run dev                                the same, restarted on every change
//
// There is nothing else here on purpose: `ket serve` does this from ket.workspace.ts,
// and this file exists only so `node apps/faifosuite/serve.ts` keeps working.

import { serveDeployment } from '@faifoapp/ketjs'
import { faifosuite } from './deployment.ts'

await serveDeployment(faifosuite)
