import { useQuery } from "@tanstack/react-query"
import { getHabitLogsByMonthApi } from "../../api/habitTracker"

// monthKey: "YYYY-MM" — 캐시 키와 월 범위 계산에 그대로 사용
export function useFetchHabitLogs(userId: string | undefined, monthKey: string, monthStart: string, monthEnd: string) {
  return useQuery({
    queryKey: ["habit-logs", userId, monthKey],
    queryFn: () => getHabitLogsByMonthApi(userId as string, monthStart, monthEnd),
    enabled: !!userId,
    // signed url 유효시간(1시간)보다 짧게 잡아, 화면에 오래 머물러도 만료된 url을 계속 쓰지 않도록 함
    staleTime: 1000 * 60 * 40,
  })
}
