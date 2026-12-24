import Link from 'next/link'
import TrackEventOnMount from '@/components/analytics/TrackEventOnMount'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'

/**
 * A reached limit of the market pages, not a fault: no retry button, which would only spend the wait.
 * `wait` comes from `marketLimitWait`; `page` is where the reader returns to with an account.
 */
export default function MarketLimit({ wait, signedIn, page }: { wait: string; signedIn: boolean; page: string }) {
  const back = encodeURIComponent(page)
  return signedIn ? (
    <div>
      <TrackEventOnMount eventName="empty_state_shown" payload={{ control: 'market_limit_reached_signed_in' }} />
      <StatePrompt
        id="company.limit.plan"
        params={{ wait }}
        actions={(copy) => (
          <Link prefetch={false} href="/pricing" className={buttonClass({ variant: 'primary', size: 'sm' })}
            data-analytics-id="market_limit_plans">
            {copy.primary}
          </Link>
        )}
      />
    </div>
  ) : (
    <div>
      <TrackEventOnMount eventName="empty_state_shown" payload={{ control: 'market_limit_reached' }} />
      <StatePrompt
        id="company.limit.signed-out"
        params={{ wait }}
        actions={(copy) => (
          <>
            <Link prefetch={false} href={`/sign-up?redirect_url=${back}`}
              className={buttonClass({ variant: 'primary', size: 'sm' })} data-analytics-id="market_limit_sign_up">
              {copy.primary}
            </Link>
            <Link prefetch={false} href={`/sign-in?redirect_url=${back}`}
              className={buttonClass({ variant: 'ghost', size: 'sm' })} data-analytics-id="market_limit_sign_in">
              {copy.secondary}
            </Link>
          </>
        )}
      />
    </div>
  )
}
