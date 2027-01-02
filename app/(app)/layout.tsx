import AssistantHost from '@/components/assistant/AssistantHost'
import { AfterSignIn } from '@/components/auth/AfterSignIn'
import NavRouteAware from '@/components/NavRouteAware'
import { sharedHeaderOffsetClass } from '@/components/marketing/site-chrome'
import { ScrollExperience } from '@/components/motion/ScrollRuntime'

type AppLayoutProps = {
  children: React.ReactNode
}

export default function AppLayout({ children }: AppLayoutProps) {
  return (
    <ScrollExperience profile="operational">
      <div
        className="app-shell relative min-h-screen text-foreground"
        style={{ overflowX: 'clip' }}
      >
        <div
          aria-hidden="true"
          className="app-shell__atmosphere pointer-events-none absolute inset-0"
        />
        <AfterSignIn />
        <NavRouteAware />
        <main className={`relative z-10 ${sharedHeaderOffsetClass} pb-8 section-gap`}>{children}</main>
      </div>
      {/* Here rather than in a company's layout, which a change of company mounts again. */}
      <AssistantHost />
    </ScrollExperience>
  )
}
