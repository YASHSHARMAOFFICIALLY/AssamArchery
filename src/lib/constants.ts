/**
 * Sample news, events, rankings and photos appear only in local development and test builds.
 * The production build shows real content only and hides sections that have none.
 */
export const showSamples = process.env.NEXT_PUBLIC_SHOW_SAMPLES === "1";
