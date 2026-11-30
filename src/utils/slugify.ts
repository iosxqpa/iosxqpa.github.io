/**
 * 标签名 → 网址里的一段。
 * 保留中文，英文转小写，空格换成连字符，去掉其他符号：
 * 「iOS开发」→「ios开发」，「App Extension」→「app-extension」，「iOS 16」→「ios-16」
 */
export const slugifyStr = (str: string): string =>
  str
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

export const slugifyAll = (arr: string[]) => arr.map(str => slugifyStr(str));
