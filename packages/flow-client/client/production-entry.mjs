import { createFlowWorkspace } from 'faifosuite/flow-client/workspace.mjs'
import { createFnClient, createFileUploader } from 'faifosuite/flow-client/api'
import { navigateFlow } from 'faifosuite/flow-client/navigation-host.mjs'
/** Native KetJS supplies navigation; the shared controller owns the UI. */
export function createProductionWorkspace(props, dependencies = {}) {
  return createFlowWorkspace(props, {
    call: createFnClient(),
    upload: createFileUploader(),
    navigatePage: navigateFlow,
    ...dependencies,
  })
}
