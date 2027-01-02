import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

/**
 * What a scroll scene is drawn with. Its page brings it: the runtime is on every page of the site, and only a page
 * with a scene pays for this code. Usage: `runtime.registerScene(sceneTools, ({ gsap, lenis, ScrollTrigger }) => …)`.
 */
export const sceneTools = { gsap, ScrollTrigger }
export type SceneTools = typeof sceneTools
