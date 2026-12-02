import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

// 发布记录文件的路径：环境变量 PUBLISH_RECORDS，或者写在 .env.local / .env 里。
// 相对路径从仓库根目录算。没写就没有发布记录的功能。
export function findPublishFile(root: string): string | null {
  let value = process.env.PUBLISH_RECORDS;
  for (const name of [".env.local", ".env"]) {
    if (value) break;
    const file = path.join(root, name);
    if (!existsSync(file)) continue;
    const line = readFileSync(file, "utf8").match(
      /^\s*PUBLISH_RECORDS\s*=\s*(.*)$/m
    );
    value = line?.[1].trim().replace(/^(['"])(.*)\1$/, "$2");
  }
  return value ? path.resolve(root, value) : null;
}
