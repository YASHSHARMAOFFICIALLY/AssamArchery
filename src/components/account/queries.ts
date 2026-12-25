import { keepPreviousData, QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { Me, Member } from "@/components/account/types";
import { getJson } from "@/lib/api";

/** Loads again only when a screen opens or something was saved, never just because a window got the focus. */
export const accountData = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});

type Options = {
  /** Shows the old list until the new one arrives, for searches. */
  keepsPrevious?: boolean;
  /** Never shows an older copy first. For forms, which would keep showing the old answers. */
  isAlwaysFresh?: boolean;
};

/** Reads one address of our own server. "error" is a message to show, or empty. */
export function useServerData<Data>(path: string, { keepsPrevious, isAlwaysFresh }: Options = {}) {
  const { data, error } = useQuery({
    queryKey: [path],
    queryFn: async () => {
      const result = await getJson<Data>(path);
      if (result.error !== undefined) throw new Error(result.error);
      return result.data;
    },
    gcTime: isAlwaysFresh ? 0 : undefined,
    placeholderData: keepsPrevious ? keepPreviousData : undefined,
  });
  return { data, error: error?.message ?? "" };
}

const TYPING_PAUSE_MS = 300;

/** Follows a value, but only after it stopped changing for a moment. */
export function useDebounced<Value>(value: Value) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}

export const useMe = () => useServerData<Me>("/api/me");
export const useMember = (id: string, options?: Options) => {
  return useServerData<Member>(`/api/member?id=${id}`, options);
};

/** Call after every save: what is on the screen is loaded again, the rest when it is next opened. */
export function useRefresh() {
  const client = useQueryClient();
  return () => client.invalidateQueries();
}
