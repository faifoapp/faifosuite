import { hospitalityCollectionControls, hospitalityCollectionResults } from '../collections/view.tsx'
import { islandListView } from './island-list-page.tsx'

/** The page of every list `renderHospitalityCollection` answers, in this module and in those that add lists. */
export const hospitalityCollectionView = islandListView('hospitality.collection', {
  controls: hospitalityCollectionControls,
  results: hospitalityCollectionResults,
})
