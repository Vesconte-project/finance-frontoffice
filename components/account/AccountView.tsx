'use client'

import { Suspense, useMemo, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { UserProfile, useClerk, useUser } from '@clerk/nextjs'
import { Gauge } from 'lucide-react'
import Tabs from '@/components/ui/Tabs'
import { buttonClass } from '@/components/ui/Button'
import { accountVariables } from '@/lib/clerk-appearance'
import { cn } from '@/lib/utils'
import styles from './Account.module.css'
import AccountDeletion from './AccountDeletion'
import MissingValue from '@/components/ui/MissingValue'
import { formatMonth } from '@/lib/format-date'

type Plan = 'free' | 'pro'

const PLAN_NAMES: Record<Plan, string> = { free: 'Free', pro: 'Pro' }

const PROVIDER_NAMES: Record<string, string> = { github: 'GitHub', linkedin_oidc: 'LinkedIn' }

/** Our own section row; Clerk's rail and phone menu are hidden through their keyed elements. */
const SECTIONS = [
  { key: 'profile', label: 'Profile', href: '/account' },
  { key: 'security', label: 'Security', href: '/account/security' },
  { key: 'plan', label: 'Plan', href: '/account/plan' },
] as const

function sectionFor(path: string): (typeof SECTIONS)[number]['key'] {
  if (path.startsWith('/account/security')) return 'security'
  if (path.startsWith('/account/plan')) return 'plan'
  return 'profile'
}

function providerName(provider: string): string {
  const key = provider.replace(/^oauth_/, '')
  return PROVIDER_NAMES[key] ?? key.charAt(0).toUpperCase() + key.slice(1)
}

/*
 * The account page: who is signed in, on which plan and how they sign in, read
 * at a glance in the identity band; then Clerk's profile and security pages and
 * the Vesconte plan page, in one frame drawn with our tokens. The band reads the
 * live Clerk user, so a new photo, name or sign-in method shows at once.
 */
export default function AccountView({ plan, planPage }: { plan: Plan | null; planPage: ReactNode }) {
  const { user } = useUser()
  const hasImage = user?.hasImage ?? true
  const section = sectionFor(usePathname() ?? '/account')

  // Clerk's supported styling hook: our module classes on its named elements.
  const appearance = useMemo(
    () => ({
      variables: accountVariables,
      elements: {
        rootBox: styles.clerkRoot,
        cardBox: styles.clerkCard,
        // Sections are our own tab row above the card: Clerk's rail (with its
        // "Account" title) and its phone menu row are not drawn.
        navbar: styles.clerkHidden,
        navbarMobileMenuRow: styles.clerkHidden,
        // The identity band above already shows the photo and name; the Profile
        // row keeps only its Update profile action.
        userPreview: styles.clerkHidden,
        scrollBox: styles.clerkScroll,
        pageScrollBox: styles.clerkPageScroll,
        header: styles.clerkHeader,
        headerTitle: styles.clerkHeaderTitle,
        profileSection: styles.clerkSection,
        profileSectionTitleText: styles.clerkSectionTitle,
        profileSectionPrimaryButton: styles.clerkAction,
        // Clerk's self-serve delete removed the sign-in but left a paid plan
        // billing and the account's data: our own row below asks support
        // instead (founder FV-21, 2026-12-01).
        profileSection__danger: styles.clerkHidden,
        menuButton__connectedAccounts: styles.clerkAction,
        badge: styles.clerkBadge,
        activeDeviceIcon: styles.clerkDeviceIcon,
        formButtonPrimary: styles.clerkPrimary,
        formFieldInput: styles.clerkInput,
        footer: styles.clerkFooter,
        // Without a photo Clerk draws its own coloured avatar: show it neutral.
        ...(hasImage ? {} : { avatarImage: styles.clerkDefaultAvatar }),
      },
    }),
    [hasImage]
  )

  return (
    <div data-account-page="" className={cn('container-md', styles.page)}>
      <div className={styles.titleRow}>
        <h1 className={styles.title}>Account</h1>
        <SignOut />
      </div>
      <IdentityBand plan={plan} />
      <Tabs
        label="Account sections"
        variant="underline"
        className={styles.sections}
        activeKey={section}
        items={SECTIONS.map(({ key, label, href }) => ({ key, label, href }))}
      />
      <div className={styles.profile}>
        <Suspense fallback={<ProfileSkeleton />}>
          <UserProfile path="/account" routing="path" appearance={appearance} fallback={<ProfileSkeleton />}>
            <UserProfile.Page label="account" />
            <UserProfile.Page label="security" />
            <UserProfile.Page label="Plan" url="plan" labelIcon={<Gauge size={16} strokeWidth={1.5} aria-hidden="true" />}>
              {planPage}
            </UserProfile.Page>
          </UserProfile>
        </Suspense>
      </div>
      {section === 'security' ? <AccountDeletion /> : null}
    </div>
  )
}

/**
 * Ending the session is an account action, kept here and out of the header
 * menus, where a press meant for a destination could sign the reader out
 * (founder, 2026-12-06).
 */
function SignOut() {
  const clerk = useClerk()
  return (
    <button
      type="button"
      data-account-sign-out=""
      className={buttonClass({ variant: 'ghost', size: 'md' })}
      onClick={() => void clerk.signOut({ redirectUrl: '/' })}
    >
      Sign out
    </button>
  )
}

function IdentityBand({ plan }: { plan: Plan | null }) {
  const { isLoaded, user } = useUser()

  if (!isLoaded || !user) {
    return (
      <section className={styles.identity} aria-busy="true" aria-label="Signed in as">
        <span className={styles.cluster}>
          <span className={cn(styles.avatar, styles.skeleton)} />
        </span>
        <span className={styles.who}>
          <span className={cn(styles.skeletonLine, styles.skeleton)} />
          <span className={cn(styles.skeletonLine, styles.skeletonShort, styles.skeleton)} />
        </span>
      </section>
    )
  }

  const email = user.primaryEmailAddress?.emailAddress ?? null
  const name = user.fullName?.trim() || user.username || null
  const passkeys = user.passkeys?.length ?? 0

  // The ways this reader signs in today: only what is set, never an "off" a
  // reader may have no way to turn on.
  const methods = [
    ...(user.passwordEnabled ? ['Password'] : []),
    ...user.externalAccounts.map((account) => providerName(account.provider)),
    ...(passkeys > 0 ? [passkeys > 1 ? `${passkeys} passkeys` : 'Passkey'] : []),
    ...(user.twoFactorEnabled ? ['Two-step'] : []),
  ]
  if (methods.length === 0 && email) methods.push('Email')

  return (
    <section className={styles.identity} aria-label="Signed in as">
      <div className={styles.cluster}>
        <IdentityField />
        {/* The same picture the profile below shows: the photo, or Clerk's default drawn neutral. */}
        <span className={styles.avatar} aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={user.imageUrl} alt="" width={64} height={64} className={user.hasImage ? undefined : styles.defaultAvatar} />
        </span>
      </div>

      <div className={styles.who}>
        <p className={styles.name}>{name ?? email}</p>
        {name && email ? <p className={styles.email}>{email}</p> : null}
      </div>

      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt>Plan</dt>
          <dd>
            {plan ? (
              <Link href="/account/plan" className={styles.planValue}>
                {PLAN_NAMES[plan]}
              </Link>
            ) : (
              <MissingValue reason="Not known" subject="Plan" variant="label" />
            )}
          </dd>
        </div>
        <div className={styles.fact}>
          <dt>Member since</dt>
          <dd className={styles.mono}>{formatMonth(user.createdAt) ?? <MissingValue reason="Not known" subject="Member since" variant="label" />}</dd>
        </div>
        <div className={cn(styles.fact, styles.factWide)}>
          <dt>Signs in with</dt>
          <dd>
            <Link href="/account/security" className={styles.marks}>
              {methods.map((method) => (
                <span key={method} className={styles.mark}>
                  <i aria-hidden="true" />
                  {method}
                </span>
              ))}
            </Link>
          </dd>
        </div>
      </dl>
    </section>
  )
}

/*
 * The reader as a node of the network the homepage draws: short links leave
 * the avatar. Decorative only (no relationship is implied) and still.
 */
const FIELD_CENTER = { x: 48, y: 48 }
const FIELD_CLEARANCE = 35
const FIELD_NODES = [
  { x: 9, y: 17, r: 1.8 },
  { x: 47, y: 3, r: 1.4 },
  { x: 86, y: 12, r: 2.2, accent: true },
  { x: 93, y: 60, r: 1.6 },
  { x: 70, y: 92, r: 2 },
  { x: 6, y: 74, r: 2.2 },
] as const

function IdentityField() {
  return (
    <svg className={styles.field} viewBox="0 0 96 96" aria-hidden="true">
      {FIELD_NODES.map((node, index) => {
        const dx = node.x - FIELD_CENTER.x
        const dy = node.y - FIELD_CENTER.y
        const length = Math.hypot(dx, dy)
        const start = { x: FIELD_CENTER.x + (dx / length) * FIELD_CLEARANCE, y: FIELD_CENTER.y + (dy / length) * FIELD_CLEARANCE }
        return <line key={`edge-${index}`} x1={start.x} y1={start.y} x2={node.x} y2={node.y} />
      })}
      {FIELD_NODES.map((node, index) => (
        <circle key={`node-${index}`} cx={node.x} cy={node.y} r={node.r} data-accent={'accent' in node ? '' : undefined} />
      ))}
    </svg>
  )
}

/** Holds the profile's shape while Clerk loads: three rows. */
function ProfileSkeleton() {
  return (
    <div className={styles.profileSkeleton} aria-hidden="true">
      <span className={styles.skeletonRows}>
        {[0, 1, 2].map((row) => (
          <span key={row} className={cn(styles.skeletonRow, styles.skeleton)} />
        ))}
      </span>
    </div>
  )
}
