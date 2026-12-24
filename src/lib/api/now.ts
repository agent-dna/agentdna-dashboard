import "server-only";

import { connection } from "next/server";
import { cache } from "react";

/** One clock per request, so everything on a page counts from the same moment and shares its requests. */
export const getNow = cache(async () => {
  await connection();
  return Date.now();
});
