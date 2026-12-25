/*
 * Reads what the AI wrote for a tool against the arguments the tool declares (`tools.json`): the
 * names, what each one is, and every text, whose length is counted in characters as the tool does. How large a number may be and how many a list may hold
 * is left to the tool, which answers with its limit in words.
 */
export type Schema = {
  type?: string | string[]
  properties?: Record<string, Schema | undefined>
  required?: string[]
  additionalProperties?: boolean | Schema
  propertyNames?: Schema
  items?: Schema
  anyOf?: Schema[]
  enum?: unknown[]
  pattern?: string
  minLength?: number
  maxLength?: number
}

const IS: Record<string, (value: unknown) => boolean> = {
  object: (value) => typeof value === 'object' && value !== null && !Array.isArray(value),
  array: Array.isArray,
  string: (value) => typeof value === 'string',
  number: Number.isFinite,
  integer: Number.isInteger,
  boolean: (value) => typeof value === 'boolean',
  null: (value) => value === null,
}

const within = (size: number, min: number, max: number) => size >= min && size <= max

/** The schema of one named value, or null when the declaration has no place for that name. */
function placeOf({ properties = {}, additionalProperties = true, propertyNames }: Schema, name: string): Schema | null {
  if (propertyNames && !fits(propertyNames, name)) return null
  const own = Object.hasOwn(properties, name) && properties[name]
  if (own) return own
  if (typeof additionalProperties === 'object') return additionalProperties
  return additionalProperties ? {} : null
}

function fits(schema: Schema, value: unknown): boolean {
  const { type, items, anyOf, enum: options, pattern, minLength = 0, maxLength = Infinity } = schema
  if (type && ![type].flat().some((name) => IS[name]?.(value))) return false
  if (options && !options.includes(value)) return false
  if (anyOf && !anyOf.some((other) => fits(other, value))) return false
  if (typeof value === 'string') return within([...value].length, minLength, maxLength) && (!pattern || new RegExp(pattern, 'u').test(value))
  if (Array.isArray(value)) return !items || value.every((item) => fits(items, item))
  return !IS.object(value) || misfit(schema, value as Record<string, unknown>) === null
}

/** The first argument that is missing, or that the tool does not declare as it was written; null when all are as declared. */
export function misfit(schema: Schema, input: Record<string, unknown>): string | null {
  const missing = schema.required?.find((name) => !Object.hasOwn(input, name))
  if (missing) return missing
  const wrong = Object.entries(input).find(([name, value]) => {
    const place = placeOf(schema, name)
    return !place || !fits(place, value)
  })
  return wrong ? wrong[0] : null
}
