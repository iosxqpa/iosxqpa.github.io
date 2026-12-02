/// <reference types="vitest/config" />
import { getViteConfig } from "astro/config";

// 编辑模式（src/edit）的测试：服务端的在 node 里跑，页面的在文件开头写 // @vitest-environment jsdom
export default getViteConfig({
  test: {
    include: ["src/edit/**/*.test.{ts,tsx}"],
    environment: "node",
    setupFiles: ["src/edit/test/setup.ts"],
  },
});
