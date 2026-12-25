'use client'

import { useEffect, useState } from 'react'
import styles from './Later.module.css'

/**
 * Stands before a section that is still far when the page opens. Its pictures, which the browser would fetch with the first
 * screen, come when the reader has begun to go down. They must have their places without them, as a map's plates do.
 */
export default function Later() {
  const [begun, setBegun] = useState(false)

  useEffect(() => {
    const look = () => { if (window.scrollY > 0) setBegun(true) }
    // The page may have opened further down.
    const frame = window.requestAnimationFrame(look)
    window.addEventListener('scroll', look, { passive: true, once: true })
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', look)
    }
  }, [])

  return <i className={begun ? styles.begun : styles.later} hidden />
}
