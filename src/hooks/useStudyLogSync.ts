import { useEffect, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useAuthStore } from "../store/useAuthStore"
import { useStudyTimerStore } from "../store/useStudyTimerStore"
import { insertStudyLogsApi } from "../api/studyLogs"

const RETRY_DELAY_MS = 30 * 1000

// 아웃박스 동기화: 스톱워치가 로컬에 쌓아둔 공부 구간을, 로그인 상태일 때 서버로 올리고 성공한 것만 지운다.
// - 앱 최상단(App)에 한 번만 마운트 → 어느 페이지에 있든(05:00 자동 분할 등) 기록이 올라간다.
// - 실패해도 아웃박스에 그대로 남아 있으므로 잠시 뒤 재시도하면 된다(유실 없음). 백그라운드 작업이라 실패 토스트는 띄우지 않는다.
export function useStudyLogSync() {
  const userId = useAuthStore((state) => state.user?.id)
  const pendingSegments = useStudyTimerStore((state) => state.pendingSegments)
  const queryClient = useQueryClient()
  const inFlightRef = useRef(false)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    if (!userId || pendingSegments.length === 0 || inFlightRef.current) return

    inFlightRef.current = true
    const batch = pendingSegments

    insertStudyLogsApi(userId, batch)
      // 서버 목록을 먼저 다시 받아온 뒤에 대기열에서 지운다 — 순서를 바꾸면 "대기열에서 빠졌는데 서버 목록엔 아직 없는" 순간에
      // 과목별 시간/통계가 잠깐 줄었다가 다시 늘어난다. 겹치는 순간은 client_id 중복 제거(mergeSegments)가 처리한다.
      .then(() =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: ["study-logs", userId] }),
          queryClient.invalidateQueries({ queryKey: ["study-daily-totals", userId] }),
        ]),
      )
      .then(() => {
        useStudyTimerStore.getState().ackSegments(batch.map((segment) => segment.clientId))
      })
      .catch(() => {
        window.setTimeout(() => setRetryCount((count) => count + 1), RETRY_DELAY_MS)
      })
      .finally(() => {
        inFlightRef.current = false
      })
  }, [userId, pendingSegments, queryClient, retryCount])
}
