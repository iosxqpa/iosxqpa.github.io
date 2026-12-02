// pnpm dev 时加在每个页面左下角的「编辑」入口：文章页直接进这篇的编辑页，别的页面进文章列表。
// 编辑页自己和它里面的预览不加。

function target(): string {
  const slug = location.pathname.match(/^\/blog\/([^/]+)\/?$/)?.[1];
  const isPost = slug && document.querySelector(".post-title");
  return isPost ? `/_edit#/post/${slug}` : "/_edit";
}

function mount() {
  if (window.top !== window || location.pathname.startsWith("/_edit")) return;
  let link = document.querySelector<HTMLAnchorElement>("#edit-entry");
  if (!link) {
    link = document.createElement("a");
    link.id = "edit-entry";
    link.className = "hand";
    link.style.cssText =
      "position:fixed;left:16px;bottom:16px;z-index:50;padding:4px 14px;" +
      "color:var(--paper);background:var(--graphite);border-radius:99px;" +
      "box-shadow:3px 3px 0 var(--paper-shadow);text-decoration:none;";
    document.body.append(link);
  }
  link.href = target();
  link.textContent = link.href.includes("#") ? "编辑这篇" : "编辑";
}

mount();
// 站内跳转不整页刷新（ClientRouter），换页后重新放一次
document.addEventListener("astro:page-load", mount);
