/** What the reader pressed or chose: first a list of it, then whoever passes it on (`components/early-input/early-input.ts`). */
export type EarlyEvent = Event & { /** The address it was made on, after the host. */ from?: string; /** What the button that was pressed was called. */ name?: string }
type EarlyInput = Iterable<EarlyEvent> & { push: (event: EarlyEvent) => unknown }

declare global {
  interface Window { __early?: EarlyInput }
}

/** What a button is called. One that is called otherwise by then does something else. Written out in the script of the head too. */
export const nameOf = (part: Element) => part.getAttribute('aria-label') + part.textContent!

/** How long a press is worth keeping, in milliseconds from the press: later, it would surprise. */
export const WORTH = 5_000
/**
 * The buttons whose press can be kept. Not one that only the reader's own press may do, at that moment (`data-in-person`: it deletes,
 * pays, spends, signs out, copies or downloads), and none of a dialog, which React has opened. One that sends a form is left out too (`sends`).
 */
export const PRESSED = 'button:not(:disabled,[aria-disabled=true],[data-in-person],dialog *,[role=dialog] *)'
/** Of these one thing is chosen: the last press is the choice. */
export const ONE_OF = '[role=radiogroup],[role=tablist],[data-one-of]'
/** Names the sign that a press is kept. */
export const SIGN = 'early'

/**
 * For the head of the page, beside the theme's: hears the reader from the first moment, before any file of the site has come, and dims
 * the button that is pressed until React has the press. It moves nothing, writes nothing into the page, and says nothing to a screen
 * reader: what the button does has not happened yet.
 */
export const earlyInputScript = () => `(function(){var w=window;w.__early=[];function hear(e){var t=e.target,b,g;if(!t.closest)return;if(e.isTrusted&&e.type=='click'&&(b=t.closest('${PRESSED}'))&&!(b.form&&b.type=='submit')&&b.animate){g=b.closest('${ONE_OF}')||b;g.getAnimations({subtree:true}).forEach(function(a){if(a.id=='${SIGN}')a.cancel()});e.name=b.getAttribute('aria-label')+b.textContent;b.animate([{opacity:.7},{opacity:.7}],{duration:${WORTH},id:'${SIGN}'})}e.from=location.pathname+location.search;w.__early.push(e)}['click','input','keydown'].forEach(function(k){w.addEventListener(k,hear,true)})})()`
