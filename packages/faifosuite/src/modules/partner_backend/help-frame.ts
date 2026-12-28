import type { Translator } from '@faifoapp/ketjs'
import type { Frame } from '../../ui/page-kit.ts'
import { HELP } from '../product_backend/screens/help-words.ts'

/** The app switcher names its help button after the guide this screen has. */
export const withHelp = (_: Translator, frame: Frame): Pick<Frame, 'applications'> =>
  frame.applications
    ? { applications: { ...frame.applications, helpLabel: HELP[_.locale === 'en' ? 'en' : 'vi'].trigger } }
    : {}
