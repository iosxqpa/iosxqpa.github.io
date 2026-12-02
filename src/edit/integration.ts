import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { createApi } from "./server/api.ts";
import { findPublishFile } from "./server/config.ts";

/**
 * 编辑模式：只在 `pnpm dev` 时有。页面在 /_edit，读写文件走开发服务器的 /_edit-api。
 * `pnpm build` 时不注入页面，也没有接口，构建出来的站点里没有这些东西。
 */
export default function editMode(): AstroIntegration {
  let root = "";
  return {
    name: "edit-mode",
    hooks: {
      "astro:config:setup": ({
        command,
        config,
        injectRoute,
        injectScript,
      }) => {
        root = fileURLToPath(config.root);
        if (command !== "dev") return;
        injectRoute({
          pattern: "/_edit",
          entrypoint: new URL("src/edit/page.astro", config.root),
        });
        // React 版，迁移期间和旧版并存，搬完换到 /_edit
        injectRoute({
          pattern: "/_edit-next",
          entrypoint: new URL("src/edit/app/page.astro", config.root),
        });
        // 每个页面左下角的「编辑」入口
        const entryLink = fileURLToPath(
          new URL("src/edit/client/entryLink.ts", config.root)
        );
        injectScript("page", `import ${JSON.stringify(entryLink)};`);
      },
      "astro:server:setup": ({ server }) => {
        const api = createApi({
          root,
          publishFile: findPublishFile(root),
          // 写完文件直接告诉开发服务器「这个文件变了」，不等系统的文件监听：
          // 监听数用完时（ENOSPC）开发服务器收不到变化，页面不会更新
          onFile: (event, file) => server.watcher.emit(event, file),
        });
        server.middlewares.use("/_edit-api", api);
      },
    },
  };
}
