'use client'

import { useRef, useState } from 'react'
import type { AccountActions, AccountDevice, Read } from '@/lib/account/model'
import { ACCOUNT_COPY, fillCopy } from '@/lib/account/copy'
import { countOf, deviceFacts, otherDevices } from '@/lib/account/facts'
import PressButton from './PressButton'
import { ConfirmSheet, useSheet } from './Sheet'
import Trigger, { type TriggerProps } from './Trigger'

const copy = ACCOUNT_COPY.devices

type DeviceSignOutProps = TriggerProps & Readonly<{
  device: AccountDevice
  actions: Pick<AccountActions, 'signOutDevice'>
}>

/** Signs out one other device, at once. Nothing on this one: `SignOutButton` does that. */
export function DeviceSignOut({ device, actions, look = 'ghost', ...trigger }: DeviceSignOutProps) {
  if (device.current) return null
  const { name } = deviceFacts(device)
  return (
    <PressButton
      part="device-sign-out"
      about={name}
      act={() => actions.signOutDevice(device.id)}
      said={fillCopy(copy.signedOut, { name })}
      failed="account.device.failed"
      look={look}
      {...trigger}
    >
      {copy.signOut}
    </PressButton>
  )
}

type SignOutOthersProps = TriggerProps & Readonly<{
  devices: Read<readonly AccountDevice[]>
  actions: Pick<AccountActions, 'signOutOthers'>
}>

/** Asks first, with the number of devices. Nothing when there is no other device, or the list is not known. */
export function SignOutOthers({ devices, actions, ...trigger }: SignOutOthersProps) {
  const sheet = useSheet()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const others = otherDevices(devices).length
  // The question keeps its number while the list empties behind it.
  const [asked, setAsked] = useState(0)
  if (others === 0 && !sheet.open) return null
  const count = countOf(asked, 'other device')
  return (
    <>
      <Trigger
        ref={buttonRef}
        part="sign-out-others"
        opens
        onPress={() => {
          if (sheet.show()) setAsked(others)
        }}
        {...trigger}
      >
        {copy.signOutOthers}
      </Trigger>
      {sheet.session > 0 ? (
        <ConfirmSheet
          key={sheet.session}
          sheet={sheet}
          state="account.devices.others-confirm"
          params={{ count }}
          returnFocusRef={buttonRef}
          act={() => actions.signOutOthers()}
          said={fillCopy(copy.signedOutOthers, { count })}
          failedText={copy.stillOpen}
        />
      ) : null}
    </>
  )
}

type SignOutButtonProps = TriggerProps & Readonly<{ actions: Pick<AccountActions, 'signOut'> }>

/** Signs out this device. It exists nowhere else on the site, so the page must always show one. */
export function SignOutButton({ actions, ...trigger }: SignOutButtonProps) {
  return (
    <PressButton part="sign-out" act={() => actions.signOut()} said={ACCOUNT_COPY.signedOut} failed="account.sign-out.failed" {...trigger}>
      {ACCOUNT_COPY.signOut}
    </PressButton>
  )
}
