'use client'

import { Component, type ReactNode, type RefObject } from 'react'

type Props = { part: RefObject<HTMLElement | null>; scrollTo: (top: number, options: { smooth: boolean }) => void; children: ReactNode }

/**
 * Keeps what is under a part of the page where it is on the screen when the part takes another height, for a reader who
 * has gone past its top: the page moves by as much, before anything is drawn. For a reader who is not there yet, or is
 * at the part itself (its own button was pressed), the part grows or shrinks downwards.
 *
 * A class, because only `getSnapshotBeforeUpdate` can measure what is about to change.
 */
export default class HoldPage extends Component<Props> {
  /** Where the part ended, or null for a reader who is above it, at it, or has nothing but the part on the screen. */
  getSnapshotBeforeUpdate(): number | null {
    const part = this.props.part.current, box = part?.getBoundingClientRect()
    return box && !part!.contains(document.activeElement) && box.top < 0 && box.bottom < window.innerHeight ? box.bottom : null
  }

  componentDidUpdate(_before: Props, _state: unknown, ended: number | null) {
    const now = this.props.part.current?.getBoundingClientRect().bottom
    if (ended === null || now === undefined || Math.abs(now - ended) < 1) return
    // A browser that holds the page by itself would move it a second time.
    const root = document.documentElement, own = root.style.overflowAnchor
    root.style.overflowAnchor = 'none'
    this.props.scrollTo(window.scrollY + now - ended, { smooth: false })
    requestAnimationFrame(() => requestAnimationFrame(() => { root.style.overflowAnchor = own }))
  }

  render() {
    return this.props.children
  }
}
