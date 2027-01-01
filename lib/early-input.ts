/** What the reader pressed or chose: first a list of it, then whoever passes it on (`components/instruments/early-input.ts`). */
type EarlyInput = Iterable<Pick<Event, 'type' | 'target' | 'defaultPrevented'>> & { push: (event: Pick<Event, 'type' | 'target' | 'defaultPrevented'>) => unknown }

declare global {
  interface Window { __early?: EarlyInput }
}

/**
 * For the head of the page, beside the theme's: hears the reader from the first moment, before any file of the site has
 * come. Of a page without tabs it keeps nothing.
 */
export const earlyInputScript = () => `(function(){var w=window;w.__early=[];function hear(e){var t=e.target;if(t&&t.closest&&t.closest('[data-tab-place]'))w.__early.push(e)}['click','input','keydown'].forEach(function(k){w.addEventListener(k,hear,true)})})()`
