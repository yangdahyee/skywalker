import { useQuery } from "@tanstack/react-query"
import { getSessionsByDateApi } from "../../api/focusSessions"

export function useFetchFocusSessions(userId: string | undefined, date: string) {
  return useQuery({
    queryKey: ["focus-sessions", userId, date],
    queryFn: () => getSessionsByDateApi(userId as string, date),
    enabled: !!userId,
  })
}
