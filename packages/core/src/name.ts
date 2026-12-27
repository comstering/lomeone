/** 서버가 저장하는 모양: NFC, 앞뒤 공백 제거, 연속 공백 1칸. 길이(1~20)는 이 값으로 센다 */
export function cleanName(name: string): string {
  return name.normalize("NFC").trim().replace(/\s+/g, " ");
}

/** 이름이 같은지 비교하는 키 (openapi putResponse): ZWJ를 먼저 빼고 정리해 소문자로 */
export function nameKey(name: string): string {
  return cleanName(name.replaceAll("\u200d", "")).toLowerCase();
}
