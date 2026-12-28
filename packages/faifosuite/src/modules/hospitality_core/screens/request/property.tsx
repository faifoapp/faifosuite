import type { PropertyDetail, PropertyFormValues } from '../shared/property.tsx'
import { integer } from './common.tsx'

export const defaultPropertyValues = (id: string): PropertyFormValues => ({
  id,
  branchId: null,
  code: '',
  name: '',
  publicName: null,
  reservationEmail: null,
  reservationPhone: null,
  countryCode: 'VN',
  divisionId: null,
  divisionText: null,
  street1: null,
  street2: null,
  locality: null,
  postalCode: null,
  accommodationType: 'hotel',
  timezone: 'Asia/Ho_Chi_Minh',
  defaultCheckIn: '14:00',
  defaultCheckOut: '12:00',
  enforceTimes: true,
  allowHourly: true,
  allowWeekly: false,
  allowMonthly: false,
  longStayBillOnCheckIn: true,
  starRating: 0,
  description: null,
  houseRules: null,
  childrenStayFree: false,
  minimumGuestAge: null,
  defaultCancellationPolicyId: null,
})

export const propertyFormValues = (
  id: string,
  form: Record<string, string>,
  current: PropertyDetail | null = null,
): PropertyFormValues => ({
  id,
  editing: !!current,
  provinceId: form.provinceId ?? null,
  expectedVersion: Number(form.expectedVersion ?? 0),
  requestKey: form.requestKey,
  branchId: form.branchId?.trim() || current?.branchId || null,
  code: form.code?.trim() ?? current?.code ?? '',
  name: form.name?.trim() ?? current?.name ?? '',
  publicName: form.publicName?.trim() || null,
  ...Object.fromEntries(
    [
      'street1',
      'street2',
      'locality',
      'postalCode',
      'countryCode',
      'divisionId',
      'divisionText',
      'reservationEmail',
      'reservationPhone',
    ]
      .filter((key) => Object.hasOwn(form, key) || (current && Object.hasOwn(current, key)))
      .map((key) => [
        key,
        Object.hasOwn(form, key)
          ? form[key]?.trim() || null
          : (current?.[key as keyof PropertyDetail] ?? null),
      ]),
  ),
  accommodationType: form.accommodationType?.trim() ?? current?.accommodationType ?? 'hotel',
  timezone: form.timezone?.trim() ?? current?.timezone ?? 'Asia/Ho_Chi_Minh',
  defaultCheckIn: form.defaultCheckIn?.trim() ?? current?.defaultCheckIn ?? '14:00',
  defaultCheckOut: form.defaultCheckOut?.trim() ?? current?.defaultCheckOut ?? '12:00',
  enforceTimes: form.enforceTimes === '1',
  allowHourly: form.allowHourly === '1',
  allowWeekly: form.allowWeekly === '1',
  allowMonthly: form.allowMonthly === '1',
  longStayBillOnCheckIn: form.longStayBillOnCheckIn === '1',
  starRating: integer(form.starRating, current?.starRating ?? 0),
  description: form.description?.trim() || null,
  houseRules: form.houseRules?.trim() || null,
  childrenStayFree: form.childrenStayFree === '1',
  minimumGuestAge: form.minimumGuestAge ? integer(form.minimumGuestAge) : null,
  defaultCancellationPolicyId: form.defaultCancellationPolicyId?.trim() || null,
})

export const propertySaveInput = (values: PropertyFormValues, current: PropertyDetail | null = null) => ({
  ...Object.fromEntries(
    Object.entries(values).filter(
      ([key]) => !['editing', 'timezoneLocked', 'provinceId', 'raw', 'fieldErrors'].includes(key),
    ),
  ),
  ...Object.fromEntries(
    (['street1', 'street2', 'locality', 'postalCode'] as const).map((key) => [
      key,
      Object.hasOwn(values, key) ? values[key] : (current?.[key] ?? null),
    ]),
  ),
  countryCode: values.countryCode ?? current?.countryCode ?? null,
  divisionId: Object.hasOwn(values, 'divisionId') ? values.divisionId : (current?.divisionId ?? null),
  divisionText: Object.hasOwn(values, 'divisionText') ? values.divisionText : (current?.divisionText ?? null),
  latitude: current?.latitude ?? null,
  longitude: current?.longitude ?? null,
})
