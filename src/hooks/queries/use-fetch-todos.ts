import { useQuery } from "@tanstack/react-query"
import { getTodosByDateApi } from "../../api/todos"

export function useFetchTodos(userId: string | undefined, date: string) {
  return useQuery({
    queryKey: ["todos", userId, date],
    queryFn: () => getTodosByDateApi(userId as string, date),
    enabled: !!userId,
  })
}
