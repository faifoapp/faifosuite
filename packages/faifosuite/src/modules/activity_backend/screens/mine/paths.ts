export const ACTIVITIES_PATH = '/admin/activities'
export const ACTIVITIES_READ_PATH = '/admin/activities/read'
export const ACTIVITY_KIND = 'activity.mine'
export const ACTIVITIES_MARKER = 'activity-mine'
export const activityContextPath = (id: string): string => `${ACTIVITIES_PATH}/${id}/context`
