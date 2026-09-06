import { useQuery } from "@tanstack/react-query"
import { getHabitCategoriesApi } from "../../api/habitTracker"

export function useFetchHabitCategories(userId: string | undefined) {
  return useQuery({
    queryKey: ["habit-categories", userId],
    queryFn: () => getHabitCategoriesApi(userId as string),
    enabled: !!userId,
  })
}
