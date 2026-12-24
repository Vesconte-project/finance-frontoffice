'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { AccountPerson } from '@/lib/account/model'
import { initial } from '@/lib/account/facts'
import { cn } from '@/lib/utils'
import styles from './Parts.module.css'

type AvatarProps = Readonly<{
  person: Pick<AccountPerson, 'name' | 'emails' | 'photoUrl'>
  /** Side in px. Leave it out to set `--avatar-size` in your own stylesheet, one per breakpoint. */
  size?: number
  className?: string
}>

/**
 * The reader's photo, or their initial. A picture only: the name it belongs to is always written
 * beside it, so it is hidden from a screen reader. A photo that does not load gives way to the initial.
 */
export default function Avatar({ person, size, className }: AvatarProps) {
  const [broken, setBroken] = useState<string | null>(null)
  const photo = person.photoUrl && person.photoUrl !== broken ? person.photoUrl : null
  const imageRef = useRef<HTMLImageElement>(null)

  // A photo in the server's HTML can fail before React listens for it.
  useEffect(() => {
    const image = imageRef.current
    if (!image || !photo) return
    let left = false
    image.decode().catch(() => {
      if (!left && image.complete) setBroken(photo)
    })
    return () => { left = true }
  }, [photo])

  return (
    <span className={cn(styles.avatar, className)} style={size ? ({ '--avatar-size': `${size}px` } as CSSProperties) : undefined} aria-hidden="true" data-account-avatar={photo ? 'photo' : 'initial'}>
      {photo ? (
        // The photo is served by the sign-in service, already sized; the image optimiser has no business with it.
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={imageRef} src={photo} alt="" draggable={false} onError={() => setBroken(photo)} />
      ) : (
        initial(person)
      )}
    </span>
  )
}
