export const ROSTER_PATH = '/admin/hr/roster'
export const ROSTER_KIND = 'hr.roster'
/** One branch's week, `<branch>:<Monday>`: the id its roster has once generated. */
export const rosterContextPath = (id: string): string => `/admin/hr/roster/${id}/context`
