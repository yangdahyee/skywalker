// 집중 세션 종료 알림 - 데스크탑 팝업 / 진동 / 소리를 각각 best-effort로 시도한다.
// 하나가 실패하거나(권한 거부, 미지원 브라우저 등) 다른 탭에 가 있어도 나머지로 최소한 인지할 수 있게 하기 위함.

let audioContext: AudioContext | null = null

// 브라우저는 사용자 제스처 없이 오디오 재생을 막기 때문에, 세션 [시작] 버튼 클릭 시점에 미리 호출해서 언락해둔다.
export function unlockAudioContext() {
  if (!audioContext) {
    const AudioContextCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (AudioContextCtor) audioContext = new AudioContextCtor()
  }
  audioContext?.resume()
}

// 세션 [시작] 버튼 클릭 시점에 같이 호출해서 알림 권한을 미리 물어본다.
export async function requestNotificationPermission() {
  if (typeof Notification === "undefined") return
  if (Notification.permission === "default") {
    await Notification.requestPermission()
  }
}

function playBeep() {
  if (!audioContext) return
  const now = audioContext.currentTime

  ;[0, 0.3].forEach((offset) => {
    const oscillator = audioContext!.createOscillator()
    const gain = audioContext!.createGain()
    oscillator.type = "sine"
    oscillator.frequency.value = 880
    gain.gain.setValueAtTime(0.15, now + offset)
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.25)
    oscillator.connect(gain)
    gain.connect(audioContext!.destination)
    oscillator.start(now + offset)
    oscillator.stop(now + offset + 0.25)
  })
}

export function fireSessionEndAlerts(title: string, body: string) {
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification(title, { body })
    }
  } catch {
    // 알림 미지원/차단 환경은 조용히 무시하고 다음 수단으로
  }

  try {
    navigator.vibrate?.([200, 100, 200])
  } catch {
    // iOS Safari 등 미지원 브라우저는 무시
  }

  try {
    playBeep()
  } catch {
    // AudioContext가 언락되지 않았거나 미지원인 경우 무시
  }
}
