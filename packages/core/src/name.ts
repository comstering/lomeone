/** 이름이 같은지 비교하는 키 (openapi putResponse): ZWJ 제거 → NFC → 공백 정리 → 소문자 */
export function nameKey(name: string): string {
  return name.replaceAll("\u200d", "").normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}
