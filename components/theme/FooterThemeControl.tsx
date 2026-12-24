'use client'

import { usePathname } from 'next/navigation'
import { themeControlInFooter } from '@/lib/theme'
import ThemeControl from './ThemeControl'
import styles from './FooterThemeControl.module.css'

export default function FooterThemeControl() {
  return themeControlInFooter(usePathname()) ? <ThemeControl compact className={styles.footer} /> : null
}
