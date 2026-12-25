import { keepPreviousData, QueryClient, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Me, Member } from "@/components/account/types";
import { getJson } from "@/lib/api";

/** Loads again only when a screen opens or something was saved, never just because a window got the focus. */
export const accountData = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});

type Options = {
  /** Shows the old list until the new one arrives, for searches. */
  keepsPrevious?: boolean;
};

/** Reads one address of our own server. "error" is a message to show, or empty. */
export function useServerData<Data>(path: string, { keepsPrevious }: Options = {}) {
  const { data, error } = useQuery({
    queryKey: [path],
    queryFn: async () => {
      const result = await getJson<Data>(path);
      if (result.error !== undefined) throw new Error(result.error);
      return result.data;
    },
    placeholderData: keepsPrevious ? keepPreviousData : undefined,
  });
  return { data, error: error?.message ?? "" };
}

export const useMe = () => useServerData<Me>("/api/me");
export const useMember = (id: string) => useServerData<Member>(`/api/member?id=${id}`);

/** Call after every save: what is on the screen is loaded again, the rest when it is next opened. */
export function useRefresh() {
  const client = useQueryClient();
  return () => client.invalidateQueries();
}
