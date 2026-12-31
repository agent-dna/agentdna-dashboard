import "server-only";

import { cache } from "react";
import { z } from "zod";

import { apiGet } from "@/lib/api/client";

const accountSchema = z.object({
  email: z.string(),
  name: z.string(),
  did: z.string(),
  is_admin: z.boolean(),
  has_api_key: z.boolean(),
});

export type Account = z.infer<typeof accountSchema>;

/** Who is signed in. `is_admin` decides which changes a page offers; the API checks it again. */
export const getAccount = cache(() => apiGet("/session", {}, accountSchema));

/** What the signed-in person's own page is found by. Not every admin has an email address. */
export const ownId = ({ email, did }: Account) => email || did;
