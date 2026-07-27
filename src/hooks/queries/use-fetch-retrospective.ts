import { useQuery } from "@tanstack/react-query"
import { getRetrospectiveApi } from "../../api/todos"

export function useFetchRetrospective(userId: string | undefined, date: string) {
  return useQuery({
    queryKey: ["retrospective", userId, date],
    queryFn: () => getRetrospectiveApi(userId as string, date),
    enabled: !!userId,
  })
}
