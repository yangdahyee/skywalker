// Supabase(Auth/PostgREST)가 던지는 영문 에러 메시지를 한글로 치환하기 위한 사전.
// 새로운 케이스가 발견되면 여기에 한 줄만 추가하면 토스트/인라인 에러 표시 양쪽에 동시 반영된다.
const KNOWN_ERROR_TRANSLATIONS: [needle: string, translated: string][] = [
  ["Invalid login credentials", "아이디 또는 비밀번호가 일치하지 않습니다."],
  ["User already registered", "이미 등록된 이메일 주소입니다."],
  ["Password should be at least", "비밀번호는 최소 6자리 이상이어야 합니다."],
]

export function translateErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : ""
  const matched = KNOWN_ERROR_TRANSLATIONS.find(([needle]) => raw.includes(needle))
  return matched ? matched[1] : raw || "요청 처리 중 문제가 발생했어요."
}
