import { Toaster } from "@/edit/app/components/ui/sonner";
import { TooltipProvider } from "@/edit/app/components/ui/tooltip";
import { ThemePicker } from "@/edit/app/components/ThemePicker";
import { currentMode } from "@/edit/app/lib/themes";

/** 编辑模式的 React 版。迁移中：页面一页一页从 src/edit/client 搬过来 */
export default function App() {
  return (
    <TooltipProvider>
      <div className="flex min-h-svh flex-col">
        <header className="flex items-center gap-4 border-b px-4 py-2">
          <span className="font-semibold">编辑</span>
          <span className="flex-1" />
          <ThemePicker />
        </header>
        <main className="text-muted-foreground flex-1 p-6">
          React 版编辑页正在搬过来。
        </main>
      </div>
      <Toaster theme={currentMode()} />
    </TooltipProvider>
  );
}
