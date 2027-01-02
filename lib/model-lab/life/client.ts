import { send } from '../question/client'
import { lifeApi } from './api'

export const life = lifeApi(send)
