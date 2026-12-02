import { useEffect, useRef, useState } from "react";
import { Toaster } from "@/edit/app/components/ui/sonner";
import { TooltipProvider } from "@/edit/app/components/ui/tooltip";
import { ThemePicker } from "@/edit/app/components/ThemePicker";
import { currentMode } from "@/edit/app/lib/themes";
import { imagesHref, parseRoute } from "@/edit/app/lib/route";
import { StoreProvider, useStore } from "@/edit/app/lib/store";
import { EditorPage } from "@/edit/app/pages/EditorPage";
import { ListPage } from "@/edit/app/pages/ListPage";

// 文件一变，开发服务器会让所有打开的页面整页刷新。编辑页不能跟着刷：没保存的修改、
// 正文的光标和撤销记录都会丢。所以把整页刷新卡住（预览那一页照常刷新）；
// 改了编辑页自己的代码，React 的热更新照常生效
if (import.meta.hot)
  import.meta.hot.on("vite:beforeFullReload", () => new Promise(() => {}));

/** 跟着 # 后面的位置走；有没保存的修改时先问 */
function useRoute() {
  const { isDirty } = useStore();
  const [hash, setHash] = useState(location.hash);
  const current = useRef(hash);
  useEffect(() => {
    const onChange = () => {
      if (isDirty() && !confirm("有没保存的修改，确定离开？")) {
        history.replaceState(null, "", current.current || location.pathname);
        return;
      }
      current.current = location.hash;
      setHash(location.hash);
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (isDirty()) e.preventDefault();
    };
    window.addEventListener("hashchange", onChange);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("hashchange", onChange);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [isDirty]);
  return parseRoute(hash);
}

function Routes() {
  const route = useRoute();
  const { state, reload } = useStore();
  // 换页面时重新读一遍：改名、新建、删除之后列表和语言版本要是最新的
  const key = `${route.lang}:${route.slug}:${route.images}`;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else void reload();
  }, [key, reload]);
  if (!state.langs.includes(route.lang))
    return <p className="text-destructive p-8">没有这个语言：{route.lang}</p>;
  // 迁移中：还没搬过来的页面先去旧版
  if (route.slug)
    return (
      <EditorPage
        key={`${route.lang}:${route.slug}`}
        lang={route.lang}
        slug={route.slug}
      />
    );
  if (route.images)
    return (
      <p className="text-muted-foreground p-8">
        这一页还没搬过来，先用
        <a className="underline" href={`/_edit${location.hash}`}>
          旧版
        </a>
        。
      </p>
    );
  return <ListPage key={route.lang} lang={route.lang} />;
}

/** 编辑模式的 React 版。迁移中：页面一页一页从 src/edit/client 搬过来 */
export default function App() {
  return (
    <TooltipProvider>
      <div className="flex min-h-svh flex-col">
        <header className="flex items-center gap-4 border-b px-4 py-2">
          <a href="#/" className="font-semibold">
            编辑
          </a>
          <nav className="flex gap-3 text-sm">
            <a href="#/" className="hover:underline">
              文章
            </a>
            <a href={imagesHref} className="hover:underline">
              图片
            </a>
          </nav>
          <span className="flex-1" />
          <ThemePicker />
        </header>
        <main className="flex-1">
          <StoreProvider>
            <Routes />
          </StoreProvider>
        </main>
      </div>
      <Toaster theme={currentMode()} />
    </TooltipProvider>
  );
}
