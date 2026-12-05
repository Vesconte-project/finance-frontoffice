import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/**
 * The site's own type tokens (`app/globals.css`, `.text-caption`, `.text-label-sm`…) set a
 * font size. tailwind-merge does not know them, so it read `text-caption` as a text colour and
 * dropped it when a colour such as `text-content-muted` followed (FilterChip, PastDataNote).
 * Registered as font sizes, they merge with Tailwind's sizes and leave colours alone.
 */
export const TYPE_TOKENS = [
  "display-xl", "display-lg", "display-md",
  "heading-xl", "heading-lg", "heading-md", "heading-sm",
  "body-lg", "body-md", "body-sm", "body",
  "label-lg", "label-md", "label-sm",
  "data-lg", "data-md", "data-sm",
  "caption", "micro",
  "page-title", "section-title", "card-title",
  "metric", "filter-label",
] as const

const twMerge = extendTailwindMerge({
  extend: { classGroups: { "font-size": [{ text: [...TYPE_TOKENS] }] } },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
