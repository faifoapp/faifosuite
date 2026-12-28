// The repository deployment adds PostgreSQL support to the same application
// declaration shipped by the public FaifoSuite package.

import { createFaifosuiteDeployment } from 'faifosuite/deployment'
import { openStore } from './config.ts'

export const faifosuite = createFaifosuiteDeployment(openStore)
export const deployments = [faifosuite]
