import { useQuery } from "@tanstack/react-query"
import { getMyBestGroguScoreApi } from "../../api/groguGame"

export function useFetchMyGroguBest(userId: string | undefined) {
  return useQuery({
    queryKey: ["grogu-my-best", userId],
    queryFn: () => getMyBestGroguScoreApi(userId as string),
    enabled: !!userId,
  })
}
