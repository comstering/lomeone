# Pretendard 서브셋

`PretendardVariable-subset.woff2` — [Pretendard](https://github.com/orioncactus/pretendard) 1.3.9 Variable (OFL-1.1, `PRETENDARD-LICENSE.txt`)에서 만든 한글 서브셋.

- 굵기 축 `wght`를 400–800으로 제한 (DESIGN-SPEC §2-5: 쓰는 굵기 400·500·600·700·800)
- 글자: KS X 1001 한글 2,350자 + KS X 1001 기호 + Basic Latin·Latin-1 + 일반 구두점(U+2000–206F) + 화살표(U+2190–21FF) + 호환 자모(U+3131–318E) + 디자인 시안(`lomeone-design`)에 실제로 쓰인 비ASCII 글자
- OpenType 기능 전부 유지 (`--layout-features='*'`) → `tnum` 살아 있음

```bash
fonttools varLib.instancer PretendardVariable.woff2 wght=400:800 -o lim.ttf
pyftsubset lim.ttf --unicodes-file=unicodes.txt --layout-features='*' --flavor=woff2 --output-file=PretendardVariable-subset.woff2
```
(`unicodes.txt` = 위 글자 집합의 `U+XXXX,` 목록. 서브셋에 없는 글자는 `--font`의 시스템 폰트로 떨어진다.)
