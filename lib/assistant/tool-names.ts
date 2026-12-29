/** The backend's AI tools that this site can call and read. */
export const TOOL_NAMES = ['search_companies', 'company_brief', 'company_financials', 'company_filings', 'company_prices', 'company_estimates', 'prepare_lab_test', 'lab_vocabulary'] as const
export type ToolName = (typeof TOOL_NAMES)[number]

/** The longest answer of a tool, in bytes: finance-backend shortens it to that (`app/ai_access/envelope.py`). */
export const MAX_TOOL_ANSWER = 8_192
