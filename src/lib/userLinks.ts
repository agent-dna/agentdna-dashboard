import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { fetchUserInfo } from "../data/api";

/** `userID` from /users-list is "", "none" or "default-id" for a user with no DID yet. */
export const isRealDid = (id: string | null | undefined): id is string =>
  !!id && id !== "none" && id !== "default-id";

/**
 * A user profile's route. `ref` is the user's email (preferred: /user-info?email=) or, where only
 * a DID is known, their DID (/user-info?userID=). The page tells them apart by the "@".
 */
export const userPath = (ref: string) => `/users/${encodeURIComponent(ref)}`;

/** Whether a /users/:ref param is an email rather than a DID. */
export const isEmailRef = (ref: string) => ref.includes("@");

// The signed-in user's DIDs, fetched once per email and shared by every link on the page.
let myDidsCache: { email: string; promise: Promise<string[]> } | null = null;
function loadMyDids(email: string): Promise<string[]> {
  if (myDidsCache?.email !== email) {
    myDidsCache = {
      email,
      promise: fetchUserInfo(email)
        .then((r) => r?.user.dids ?? [])
        .catch(() => []),
    };
  }
  return myDidsCache.promise;
}

/** Every DID the signed-in user holds (from their own /user-info); [] for admins or until loaded. */
export function useMyDids(): string[] {
  const { user } = useAuth();
  const email = user && !user.is_admin ? user.email : "";
  const [dids, setDids] = useState<string[]>([]);
  useEffect(() => {
    if (!email) return setDids([]);
    let live = true;
    loadMyDids(email).then((d) => live && setDids(d));
    return () => {
      live = false;
    };
  }, [email]);
  return dids;
}

/**
 * Where a link to a user (known by DID) should go, or null when it shouldn't be a link.
 * Admins can open any user in the org. Everyone else can open only their own profile (any other
 * is a 403), which is addressed by their email from /session.
 */
export function useUserPath(): (did: string | null | undefined) => string | null {
  const { user } = useAuth();
  const myDids = useMyDids();
  return useCallback(
    (did) => {
      if (!user || !isRealDid(did)) return null;
      if (user.is_admin) return userPath(did);
      const mine = did === user.did || myDids.includes(did);
      return mine ? userPath(user.email || did) : null;
    },
    [user, myDids],
  );
}
