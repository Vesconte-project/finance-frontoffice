/** Where the browser tests serve the chat's frame, as `playwright.config.ts` tells the site. */
export const FRAME = process.env.ASSISTANT_FRAME_ORIGIN || 'http://localhost:3102'
