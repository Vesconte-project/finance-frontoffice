/*
 * One part at a time on a phone (FV-35: a phone page stays within 1700 px). The part lives in
 * the address (`?part=`), set by `components/model-lab/phone/PhoneParts.tsx`; from the `md`
 * width up every part shows.
 */

/** The part a page shows on a phone: the requested one when it is known, else the first. */
export function phonePart<T extends string>(parts: readonly T[], requested: string | string[] | undefined): T {
  return typeof requested === 'string' && (parts as readonly string[]).includes(requested) ? (requested as T) : parts[0]
}

/** Classes for a part: hidden below `md` unless it is the shown one. */
export const onPhone = (shown: boolean): string => (shown ? '' : 'max-md:hidden')
