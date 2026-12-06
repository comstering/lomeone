import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

// core는 순수 함수만 둔다. 같은 입력이면 항상 같은 출력이어야 한다 (ARCHITECTURE §2).
// 현재 시각·시간대·난수는 호출 측이 인자로 넘긴다.
const impure = "core는 순수 함수만 허용한다. 현재 시각·난수는 인자로 받는다.";

export default defineConfig([
  tseslint.configs.recommended,
  {
    files: ["src/**/*.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: "NewExpression[callee.name='Date']", message: impure },
        { selector: "MemberExpression[object.name='Date'][property.name='now']", message: impure },
        { selector: "MemberExpression[object.name='Math'][property.name='random']", message: impure },
      ],
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["../../*"], message: "core는 다른 패키지 경로를 직접 참조하지 않는다." }] },
      ],
    },
  },
]);
