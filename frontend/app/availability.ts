// Keep development usable without enabling public traffic on a production build.
export const liveEnabled =
  process.env.NODE_ENV === "development" ||
  process.env.NEXT_PUBLIC_BEATLE_LIVE === "true";
