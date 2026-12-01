import type { NextClerkProviderProps } from '@clerk/nextjs/types'

/*
 * Clerk's own colours, mapped to the site's roles. Shared by every Clerk surface:
 * the account page and the dialogs Clerk opens over it (a second check before a
 * security change, for example). Solid panels on the page background, no glass.
 */
const clerkVariables = {
  colorBackground: 'var(--surface)',
  colorBorder: 'var(--line)',
  colorForeground: 'var(--text)',
  colorMutedForeground: 'var(--text-muted)',
  colorMuted: 'var(--surface-soft)',
  colorNeutral: 'var(--text)',
  colorPrimary: 'var(--btn-primary-bg)',
  colorPrimaryForeground: 'var(--btn-primary-fg)',
  colorInput: 'var(--surface)',
  colorInputForeground: 'var(--text)',
  colorDanger: 'var(--down)',
  colorSuccess: 'var(--up)',
  colorRing: 'var(--accent)',
  colorShadow: 'transparent',
  colorModalBackdrop: 'var(--bg)',
  borderRadius: '6px',
  fontFamily: 'var(--font-body), sans-serif',
  fontFamilyButtons: 'var(--font-body), sans-serif',
} as const

export const clerkAppearance = {
  variables: clerkVariables,
  elements: {
    card: {
      backgroundColor: 'var(--surface)',
      border: '1px solid var(--line)',
      boxShadow: 'none',
      color: 'var(--text)',
    },
    userButtonPopoverCard: {
      backgroundColor: 'var(--surface)',
      border: '1px solid var(--line)',
      boxShadow: 'none',
      color: 'var(--text)',
    },
    // The same dim as the site's own Dialog backdrop.
    modalBackdrop: { backgroundColor: 'color-mix(in srgb, var(--bg) 78%, transparent)' },
    // No Clerk surface offers self-serve delete: it left a paid plan billing and
    // the account's data. The account page asks support instead (FV-21).
    profileSection__danger: { display: 'none' },
  },
} satisfies NextClerkProviderProps['appearance']

/*
 * The profile embedded at /account: Clerk's colours from the site's roles. Its
 * geometry and type are classes from components/account/Account.module.css,
 * passed through `appearance.elements` by the account page, so no stylesheet
 * depends on Clerk's internal markup.
 */
export const accountVariables = { ...clerkVariables, fontSize: '0.9375rem' } as const

export const authAppearance = {
  options: { elevation: 'flush' },
  variables: {
    colorBackground: 'var(--bg)',
    colorForeground: 'var(--text)',
    colorMutedForeground: 'var(--text-muted)',
    colorPrimary: 'var(--btn-primary-bg)',
    colorPrimaryForeground: 'var(--btn-primary-fg)',
    colorNeutral: 'var(--text)',
    colorInput: 'var(--surface)',
    colorInputForeground: 'var(--text)',
    colorBorder: 'var(--line)',
    borderRadius: '6px',
    fontFamily: 'var(--font-body), sans-serif',
  },
  elements: {
    rootBox: { width: '100%', maxWidth: 'none' },
    cardBox: { width: '100%', maxWidth: 'none', backgroundColor: 'transparent', boxShadow: 'none' },
    card: {
      width: '100%',
      maxWidth: 'none',
      backgroundColor: 'transparent',
      border: 'none',
      boxShadow: 'none',
      color: 'var(--text)',
    },
    footer: { backgroundColor: 'transparent' },
    headerTitle: {
      fontFamily: 'var(--font-display), sans-serif',
      fontSize: '1.75rem',
      letterSpacing: 'normal',
    },
  },
} satisfies NextClerkProviderProps['appearance']

// Clerk Production has Google enabled without OAuth credentials. Until that
// connection is switched off in the Clerk Dashboard, keep the broken option
// out of the hosted sign-in and sign-up forms. Development retains Google.
export const authAppearanceWithoutSocial = {
  ...authAppearance,
  elements: {
    ...authAppearance.elements,
    socialButtonsRoot: { display: 'none' },
    dividerRow: { display: 'none' },
  },
} satisfies NextClerkProviderProps['appearance']
