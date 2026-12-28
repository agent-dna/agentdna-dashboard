import { useRouter } from "next/navigation";

import { intentHref } from "@/lib/routes";

/** Opens an intent with a way back to the current page. For event handlers. */
export function useOpenIntent() {
  const router = useRouter();
  return (id: string) => {
    const { pathname, search } = window.location;
    router.push(intentHref(id, pathname + search));
  };
}
