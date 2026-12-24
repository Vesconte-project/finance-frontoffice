'use client'

import { useCallback, useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { X } from 'lucide-react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { cn } from '@/lib/utils'
import styles from './Dialog.module.css'

type DialogProps = {
  open: boolean
  onClose: () => void
  /** Id of the element that names the dialog. */
  labelledBy: string
  /** Id of the element that describes the dialog. */
  describedBy?: string
  /** Receives focus when the dialog opens; defaults to the first focusable element. */
  initialFocusRef?: RefObject<HTMLElement | null>
  /** Receives focus again when the dialog closes. */
  returnFocusRef?: RefObject<HTMLElement | null>
  className?: string
  children: ReactNode
}

/**
 * Modal dialog on the native `<dialog>` element.
 *
 * `showModal()` gives the browser's own focus containment, inert background,
 * top-layer stacking and Escape handling. On top of that: a press that begins
 * and ends on the backdrop closes, the shared scroll runtime is locked so the
 * page behind stays still and focus returns to the control that opened the
 * dialog.
 *
 * Closing is immediate: the page behind stops being inert and gets focus back
 * at once, so the next key (a second Escape, a Tab) reaches it. The exit is a
 * CSS transition that keeps the closed dialog painted in the top layer for a
 * moment (`Dialog.module.css`); it never holds the modal state, and the
 * closed dialog is `inert` meanwhile so nothing in it takes a click or focus.
 */
export default function Dialog({
  open,
  onClose,
  labelledBy,
  describedBy,
  initialFocusRef,
  returnFocusRef,
  className,
  children,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  /** The press now being made began on the backdrop, and has not come up inside the panel. */
  const onBackdrop = useRef(false)
  const { runtime } = useScrollRuntime()

  const requestClose = useCallback(() => {
    const dialog = dialogRef.current
    if (dialog?.open) dialog.close()
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      initialFocusRef?.current?.focus()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open, initialFocusRef])

  useEffect(() => {
    if (!open) return
    const release = runtime.acquireLock()
    const root = document.documentElement
    const previousOverflow = root.style.overflow
    root.style.overflow = 'hidden'
    return () => {
      release()
      root.style.overflow = previousOverflow
    }
  }, [open, runtime])

  const handleClose = () => {
    onClose()
    returnFocusRef?.current?.focus()
  }

  return (
    <dialog
      ref={dialogRef}
      className={cn(styles.dialog, className)}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      data-lenis-prevent=""
      inert={open ? undefined : true}
      onClose={(event) => {
        // React carries a nested dialog's close and cancel up through this one
        // (they are not target-only like scroll); only this dialog's own count.
        if (event.target !== event.currentTarget) return
        handleClose()
      }}
      // Only the backdrop reports the dialog itself as the target. A click does too when
      // text is selected from a field to outside the panel, or the other way round: the
      // browser gives it to what both ends share. So both ends are asked for.
      onPointerDown={(event) => { onBackdrop.current = event.target === event.currentTarget }}
      onPointerUp={(event) => { if (event.target !== event.currentTarget) onBackdrop.current = false }}
      onClick={(event) => {
        if (event.target === event.currentTarget && onBackdrop.current) requestClose()
        onBackdrop.current = false
      }}
    >
      <div className={styles.panel}>
        <button
          type="button"
          className={styles.close}
          aria-label="Close"
          onClick={requestClose}
        >
          <X size={16} aria-hidden="true" />
        </button>
        {children}
      </div>
    </dialog>
  )
}
