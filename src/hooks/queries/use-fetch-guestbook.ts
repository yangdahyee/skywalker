import { useQuery } from "@tanstack/react-query"
import { getGuestbookApi } from "../../api/guestbook"

export function useFetchGuestbook() {
  return useQuery({
    queryKey: ["guestbook"],
    queryFn: getGuestbookApi,
  })
}
