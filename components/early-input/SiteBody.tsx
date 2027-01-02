'use client'

import type { ReactNode } from 'react'
import { answers, changed, heard } from '@/components/early-input/early-input'

/** The body of every page: what the reader does in it before its code is here is not lost (`early-input.ts`), and React says here what it has heard. */
export default function SiteBody({ className, children }: { className?: string; children: ReactNode }) {
  return <body className={className} onClickCapture={heard} onKeyDownCapture={heard} onInputCapture={heard} onChangeCapture={changed} onAuxClickCapture={answers}>{children}</body>
}
