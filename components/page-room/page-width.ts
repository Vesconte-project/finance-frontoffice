/** The page's own width, as a window without a column beside the page would give it. */
export const pageWidth = () => window.innerWidth - (document.documentElement.clientWidth - document.body.clientWidth)
