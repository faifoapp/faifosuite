import type { Translator } from '@faifoapp/ketjs'
import type { Frame } from '../../../../ui/page-kit.ts'
import { HELP } from '../../../product_backend/screens/help-words.ts'

export const withHelp = (_: Translator, frame: Frame) =>
  frame.applications
    ? { applications: { ...frame.applications, helpLabel: HELP[_.locale === 'en' ? 'en' : 'vi'].trigger } }
    : {}
