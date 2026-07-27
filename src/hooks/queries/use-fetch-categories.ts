import { useQuery } from "@tanstack/react-query"
import { getCategoriesApi } from "../../api/todos"

export function useFetchCategories(userId: string | undefined) {
  return useQuery({
    queryKey: ["todo-categories", userId],
    queryFn: () => getCategoriesApi(userId as string),
    enabled: !!userId,
  })
}
