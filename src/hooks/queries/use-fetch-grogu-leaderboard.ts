import { useQuery } from "@tanstack/react-query"
import { getTopGroguScoresApi } from "../../api/groguGame"

export function useFetchGroguLeaderboard(limit = 10) {
  return useQuery({
    queryKey: ["grogu-leaderboard", limit],
    queryFn: () => getTopGroguScoresApi(limit),
  })
}
