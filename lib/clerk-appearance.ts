import type { NextClerkProviderProps } from '@clerk/nextjs/types'

/*
 * Clerk's own colours, mapped to the site's roles. Shared by every surface Clerk
 * draws outside the sign-in pages: today, the check it opens over the account page
 * before a security change. Solid panels on the page background, no glass.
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
    // Clerk draws its dialogs outside the page, and they name the reader's address
    // ("Email code to a***@…"): out of click capture and of session replay.
    modalContent: 'analytics-ignore ph-no-capture',
    // No Clerk surface offers self-serve delete: it left a paid plan billing and
    // the account's data (FV-21). The account page asks the backend for it.
    profileSection__danger: { display: 'none' },
  },
} satisfies NextClerkProviderProps['appearance']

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
