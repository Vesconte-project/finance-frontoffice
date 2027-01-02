import 'server-only'
import { cache } from 'react'
import { labContext } from '../context'
import type { Viewer } from '../contract'
import { LAB_BASE } from '../ia'
import { questionSend } from '../question/server'
import { openFeatures, requireSurface } from '../../surface-access'
import { lifeApi, type LifeApi } from './api'

/** The calls of this request, and whether kept models are open to this reader: the backend's switch, and no rule of the site. */
export const lifeContext = cache(async (): Promise<Readonly<{ api: LifeApi; viewer: Viewer; models: boolean }>> => {
  const { viewer } = await labContext()
  const [send, open] = await Promise.all([requireSurface(LAB_BASE).then(questionSend), openFeatures(['model_lab.kept_models'])])
  return { api: lifeApi(send), viewer, models: open.has('model_lab.kept_models') }
})
