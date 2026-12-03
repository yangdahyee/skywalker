import { useQuery } from "@tanstack/react-query"
import { getStudyLogsByRangeApi, getStudyDailyTotalsApi, getStudyGoalsApi } from "../../api/studyLogs"

// 선택한 기간(일/주/월)의 구간 원본 — 타임테이블·과목 비율·최장 집중 등 세부 통계용
export function useFetchStudyLogs(userId: string | undefined, from: string, to: string) {
  return useQuery({
    queryKey: ["study-logs", userId, from, to],
    queryFn: () => getStudyLogsByRangeApi(userId as string, from, to),
    enabled: !!userId,
  })
}

// 긴 기간의 날짜별 합계 — 연속 공부일, 지난 기간 대비 비교용 (DB 뷰에서 집계)
export function useFetchStudyDailyTotals(userId: string | undefined, from: string, to: string) {
  return useQuery({
    queryKey: ["study-daily-totals", userId, from, to],
    queryFn: () => getStudyDailyTotalsApi(userId as string, from, to),
    enabled: !!userId,
  })
}

// 하루 목표 이력 — 날짜별 목표는 utils/studyStats의 goalForDate로 계산
export function useFetchStudyGoals(userId: string | undefined) {
  return useQuery({
    queryKey: ["study-goals", userId],
    queryFn: () => getStudyGoalsApi(userId as string),
    enabled: !!userId,
  })
}
