import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { ask, reading } from './ask'
import { debtAskWords, FIRST_DEBTS, type CompanyDebt, type DebtAsk, type DebtPage } from './company-debt'
import { readCompanyDebt, readDebtPage } from './company-debt-reader'

const asking = (asked: DebtAsk) => `debt?${debtAskWords(asked)}`
/** What the companies of a credit market owe. Null for a market without them, and from a backend that does not know the question. */
export const companyDebt = cache((id: string): Promise<Answer<CompanyDebt | null>> => reading('credit', id, asking(FIRST_DEBTS), (payload) => readCompanyDebt(payload, id)))
/** One page of their list, for the site's own route. Errors go out as they came. */
export const debtPage = async (id: string, asked: DebtAsk): Promise<DebtPage> => readDebtPage(await ask(id, asking(asked), 'backend.credit.debt'), id, asked)
