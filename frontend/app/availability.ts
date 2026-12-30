// Keep development usable without enabling public traffic on a production build.
export const trialMode = process.env.NODE_ENV === "production" ||
  process.env.NEXT_PUBLIC_BEATLE_TRIAL === "true";
export const liveEnabled =
  process.env.NODE_ENV === "development" ||
  process.env.NEXT_PUBLIC_BEATLE_LIVE === "true";
