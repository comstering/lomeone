// SlotGrid INP 랩 측정 (W-7). 프로덕션 서버를 먼저 띄운다: pnpm build && pnpm start
// 실행: pnpm measure:inp  [BASE_URL=http://localhost:3000] [CPU=4] [RUNS=5]
// 헤드리스 Chromium의 CPU 스로틀 값이다. 실기기·카톡 인앱 WebView 값이 아니다.
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const CPU = Number(process.env.CPU ?? 4);
const RUNS = Number(process.env.RUNS ?? 5);
const VIEWPORT = { width: 360, height: Number(process.env.HEIGHT ?? 640) };

const CASES = [
  ["기본 5일 × 28칸", "days=5&from=9&to=23"],
  ["최악 31일 × 48칸", "days=31&from=0&to=24"],
];

const observe = () => {
  window.__events = [];
  window.__frames = [];
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.interactionId) window.__events.push({ name: e.name, duration: e.duration, id: e.interactionId });
    }
  }).observe({ type: "event", durationThreshold: 16, buffered: true });
};

const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const percentile = (values, p) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)] ?? 0;
};

const browser = await chromium.launch();
for (const [label, query] of CASES) {
  const context = await browser.newContext({ viewport: VIEWPORT, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
  const page = await context.newPage();
  await page.addInitScript(observe);
  await page.goto(`${BASE}/proto/slot-grid?${query}`, { waitUntil: "networkidle" });
  await page.locator('[data-cell="0"]').waitFor();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });

  const touch = (type, x, y) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  const center = async (selector) => {
    const box = await page.locator(selector).boundingBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
  };

  /** 한 상호작용의 가장 긴 이벤트 지속 시간(ms). 16ms 미만이면 관측되지 않아 0 */
  const interaction = async (action) => {
    await page.evaluate(() => (window.__events.length = 0));
    await action();
    await frame(page);
    await page.waitForTimeout(250);
    return page.evaluate(() => Math.max(0, ...window.__events.map((e) => e.duration)));
  };

  const drag = async (from, to, steps) => {
    await touch("touchStart", ...from);
    for (let i = 1; i <= steps; i++) {
      await touch("touchMove", from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps);
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(400); // 가장자리에 머물러 자동 스크롤
    await touch("touchEnd");
  };

  const results = {};
  const record = (name, value) => (results[name] ??= []).push(value);
  const moveFrames = [];

  for (let run = 0; run < RUNS; run++) {
    await page.locator(".sg-scroll").evaluate((el) => el.scrollTo(0, 0));
    await page.locator('[data-cell="0"]').scrollIntoViewIfNeeded();
    const start = await center('[data-cell="0"]');
    const scroller = await page.locator(".sg-scroll").boundingBox();
    const end = [start[0] + 56 * 3, Math.min(scroller.y + scroller.height, VIEWPORT.height) - 20];

    record("칸 탭", await interaction(async () => (await touch("touchStart", ...start), await touch("touchEnd"))));
    record("칸 탭(지우기)", await interaction(async () => (await touch("touchStart", ...start), await touch("touchEnd"))));

    await page.evaluate(() => {
      window.__frames.length = 0;
      let last = performance.now();
      const tick = (now) => {
        window.__frames.push(now - last);
        last = now;
        if (window.__frames.length < 200) window.__raf = requestAnimationFrame(tick);
      };
      window.__raf = requestAnimationFrame(tick);
    });
    record("드래그 칠하기(자동 스크롤)", await interaction(() => drag(start, end, 20)));
    moveFrames.push(...(await page.evaluate(() => (cancelAnimationFrame(window.__raf), window.__frames.slice(1)))));

    await page.locator(".sg-scroll").evaluate((el) => el.scrollTo(0, 0));
    record("드래그 지우기", await interaction(() => drag(start, end, 20)));

    const header = await center(".sg-head button >> nth=1");
    record("날짜 헤더 토글", await interaction(async () => (await touch("touchStart", ...header), await touch("touchEnd"))));

    const all = page.getByRole("button", { name: /전부 (가능|지우기)/ });
    record("전부 가능(전 칸)", await interaction(() => all.tap()));
    record("전부 지우기(전 칸)", await interaction(() => all.tap()));

    await page.locator(".sg-scroll").evaluate((el) => el.scrollTo(0, 0));
    await page.locator('[data-cell="0"]').focus();
    record("키보드 Space", await interaction(() => page.keyboard.press("Space")));
    record("키보드 방향키", await interaction(() => page.keyboard.press("ArrowDown")));
    record("키보드 Shift+방향키", await interaction(() => page.keyboard.press("Shift+ArrowDown")));
    record("키보드 범위 적용", await interaction(() => page.keyboard.press("Space")));
    await all.tap(); // 다음 회차를 위해 비운다
    if ((await page.getByTestId("count").innerText()) !== "선택 0칸") await all.tap();
  }

  console.log(`\n## ${label} · ${VIEWPORT.width}×${VIEWPORT.height} · CPU ${CPU}x · ${RUNS}회`);
  console.log("| 상호작용 | p75 (ms) | 최대 (ms) |\n| --- | --- | --- |");
  for (const [name, values] of Object.entries(results)) {
    console.log(`| ${name} | ${percentile(values, 75)} | ${Math.max(...values)} |`);
  }
  const every = Object.values(results).flat();
  console.log(`| **전체** | **${percentile(every, 75)}** | **${Math.max(...every)}** |`);
  console.log(`드래그 중 프레임 간격: p75 ${percentile(moveFrames, 75).toFixed(1)}ms, p95 ${percentile(moveFrames, 95).toFixed(1)}ms`);
  await context.close();
}
await browser.close();
