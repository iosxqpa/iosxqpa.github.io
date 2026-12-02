import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { getState, savePublish } from "@/edit/app/lib/api";
import type { EditState, PublishData } from "@/edit/types";

type Store = {
  state: EditState;
  /** 重新从开发服务器读一遍 */
  reload(): Promise<void>;
  /** 改发布记录文件；被别处改过等失败时重新读取并提示，返回是否成功 */
  mutatePublish(change: (data: PublishData) => void): Promise<boolean>;
  /** 当前页面有没有没保存的修改；页面自己登记，离开前会问 */
  setDirty(check: () => boolean): void;
  isDirty(): boolean;
};

const StoreContext = createContext<Store | null>(null);

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore 要在 StoreProvider 里用");
  return store;
}

/** 文章和发布记录的数据，所有页面共用 */
export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<EditState | null>(null);
  const [error, setError] = useState("");
  const dirty = useRef<() => boolean>(() => false);

  const reload = useCallback(async () => {
    try {
      setState(await getState());
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    void reload();
    // 切回这个标签页时重新读，别处改了文件能马上看到；有没保存的修改或弹窗开着时不读
    const onVisible = () => {
      const busy = dirty.current() || document.querySelector("[role=dialog]");
      if (document.visibilityState === "visible" && !busy) void reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload]);

  const mutatePublish = useCallback(
    async (change: (data: PublishData) => void) => {
      const current = state?.publish;
      if (!current) return false;
      const data: PublishData = structuredClone({
        platforms: current.platforms,
        records: current.records,
      });
      change(data);
      try {
        const publish = await savePublish(current.hash, data);
        setState(s => (s ? { ...s, publish } : s));
        return true;
      } catch (err) {
        toast.error((err as Error).message);
        await reload();
        return false;
      }
    },
    [state, reload]
  );

  const setDirty = useCallback((check: () => boolean) => {
    dirty.current = check;
  }, []);
  const isDirty = useCallback(() => dirty.current(), []);

  if (error) return <p className="text-destructive p-8">读取失败：{error}</p>;
  if (!state) return null;

  return (
    <StoreContext.Provider
      value={{
        state,
        reload,
        mutatePublish,
        setDirty,
        isDirty,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}
