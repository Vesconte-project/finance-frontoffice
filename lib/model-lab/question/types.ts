import type { ReactNode } from 'react'
import type { Of } from './shape'
import type * as read from './read'

export type Ask = Of<typeof read.readAsk>
export type AskStart = Of<typeof read.readAskStart>
export type Explore = Of<typeof read.readExplore>
export type Starter = AskStart['starters'][number]
export type Facts = Of<typeof read.readFacts>
export type Count = Of<typeof read.readCount>
export type Measures = Of<typeof read.readMeasures>
export type Measure = Measures['items'][number]
export type QuestionRun = Of<typeof read.readRun>
export type Answer = Of<typeof read.readAnswer>
export type Statement = NonNullable<Answer['trust']>['statements'][number]
export type Drawing = Of<typeof read.readDrawing>
export type DrawingAbout = NonNullable<Answer['drawing']>
export type Cases = Of<typeof read.readCases>
export type ThingsNotUsedRead = Of<typeof read.readThingsNotUsed>
export type Files = Of<typeof read.readFiles>
export type FinalTestRead = Of<typeof read.readFinalTest>
export type Questions = Of<typeof read.readQuestions>
export type QuestionRow = Questions['items'][number]
export type OneQuestion = Of<typeof read.readQuestion>
export type Tries = NonNullable<Answer['tries']>
export type Choices = NonNullable<Ask['choices']>
export type Choice = Choices['list'][number]
export type Setting = Choice['settings'][number]
export type Part = Ask['parts'][number]
export type Estimated = Facts['estimated']
export type Stop = Of<typeof read.stop>
export type Price = NonNullable<Ask['price']>
export type Says = Ask['says']
export type Piece = Of<typeof read.sentence>[number]
export type Move = read.Move
export type From = Ask['from']
export type RowIs = (typeof read.ROWS)[number]
export type Unit = (typeof read.UNITS)[number] | read.Currency
export type Kind = (typeof read.KINDS)[number]
export type AnswerType = (typeof read.TYPES)[number]
export type Role = (typeof read.ROLES)[number]
export type SimpleAnswer = (typeof read.SIMPLE_ANSWERS)[number]
export type TechnicalKey = keyof typeof read.TECHNICAL
export type { Json } from './shape'

/** What `POST /ask` takes. */
export type AskBody = Readonly<{ question: Ask['question']; from: From; dropped: readonly string[]; typed: string | null; moves: readonly Move[] }>

/** One of the five numbers, ready to draw. `missing` stands in the place of a number that is not there. */
export type FiveNumber = Readonly<{
  id: 'luck' | 'range' | 'next' | 'cases' | 'one-case' | 'nearer' | 'gain' | 'past' | 'tries'
  /** Where its row leads, when that is not a part of "Behind this answer". */
  href?: string
  name: string
  value: Readonly<{ number: string; unit: string | null }> | Readonly<{ missing: string }>
  says: string
  /** Of a range only. */
  strip: Readonly<{ low: number; high: number; at: number; end: number; ends: readonly [string, string] }> | null
}>
export type FiveNumbers = Readonly<{ title: string; numbers: readonly FiveNumber[] }>

/** The coins of the person, as the page writes them; null when the balance is not known. */
export type Coins = Readonly<{ remaining: number; unit: Readonly<{ one: string; many: string }> }> | null

/* The slots: what each page gives to each part. A part does not read more than this. */
export type QuestionBoxProps = Readonly<{
  /** The person's own words; the box opens with them. */
  text: string
  /** A sentence, on Enter. */
  onAsk: (typed: string) => void
  /** Something picked from the list. */
  onPick: (moves: readonly Move[]) => void
  busy: boolean
  autoFocus?: boolean
}>
export type AskPageProps = Readonly<{ start: AskStart; first: AskBody | null; coins: Coins; data: string }>
export type FiveNumbersProps = Readonly<{ five: FiveNumbers; heading?: 'h2' | 'h3'; counting?: boolean; /** The page whose parts the rows open, when it is not this one. */ partsOf?: string; children?: ReactNode }>
export type DrawingProps = Readonly<{ drawing: Drawing; about: DrawingAbout; rowIs: RowIs; /** How many things the answer is about. */ things?: number; /** The months that the final test opened. */ apart?: Drawing | null }>
export type AnswerPageProps = Readonly<{ answer: Answer; drawing: Drawing | null; drawingFailed: boolean }>
export type PartsProps = Readonly<{ answer: Answer; finalTest: ReactNode; triesTable: ReactNode }>
export type FinalTestProps = Readonly<{ answer: Answer; coins: Coins }>
export type RunStateProps = Readonly<{ run: QuestionRun }>
