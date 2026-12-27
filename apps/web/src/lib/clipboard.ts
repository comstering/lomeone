/** 복사에 성공하면 true. 카톡 인앱 같은 WebView는 Clipboard API가 없거나 거절할 수 있어 execCommand로 한 번 더 시도한다 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.readOnly = true;
    area.style.position = "fixed";
    area.style.opacity = "0";
    // 열린 시트의 포커스 트랩 안에 붙여야 선택이 된다
    (document.querySelector('[role="dialog"]') ?? document.body).appendChild(area);
    area.select();
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      area.remove();
    }
  }
}
