// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "@/edit/app/lib/api";
import { state } from "@/edit/test/fixtures";
import App from "../App";

vi.mock("@/edit/app/lib/api", () => ({
  getState: vi.fn(),
  patchPost: vi.fn(async () => ({})),
  reorderSeries: vi.fn(async () => ({})),
  savePublish: vi.fn(),
  createPost: vi.fn(async () => ({})),
}));

beforeEach(() => {
  localStorage.clear();
  location.hash = "#/";
  vi.mocked(api.getState).mockResolvedValue(state());
  vi.mocked(api.savePublish).mockImplementation(async (_hash, data) => ({
    ...data,
    hash: "new-hash",
  }));
});

const row = (slug: string) =>
  screen.getByText(slug, { selector: "span.font-mono" }).closest("tr")!;

describe("文章列表", () => {
  it("合集按目录显示，算出别的平台还差几处", async () => {
    render(<App />);
    expect(await screen.findByText("合集")).toBeInTheDocument();
    // a 两个平台都发了；b 掘金没发、搜狐审核不通过；c 是草稿不算
    expect(screen.getByText("别的平台还有 2 处没发。")).toBeInTheDocument();
    expect(
      within(row("b")).getByText("还差 2 个：掘金、搜狐号")
    ).toBeInTheDocument();
    expect(within(row("b")).getByText("审核不通过")).toBeInTheDocument();
    expect(within(row("c")).queryByText(/还差/)).toBeNull();
  });

  it("只看没发全的", async () => {
    render(<App />);
    await screen.findByText("合集");
    await userEvent.click(screen.getByLabelText("只看别的平台没发全的"));
    expect(screen.queryByText("a", { selector: "span.font-mono" })).toBeNull();
    expect(row("b")).toBeInTheDocument();
  });

  it("记一条发布：写进发布记录文件", async () => {
    render(<App />);
    await screen.findByText("合集");
    await userEvent.click(
      within(row("b")).getByRole("button", { name: "没发 · 记一条" })
    );
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(
      within(dialog).getByLabelText(/地址/),
      "https://juejin.cn/post/9"
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "保存" }));
    await waitFor(() => expect(api.savePublish).toHaveBeenCalled());
    const [hash, data] = vi.mocked(api.savePublish).mock.calls[0];
    expect(hash).toBe("publish-hash");
    expect(data.records.at(-1)).toEqual({
      url: "https://juejin.cn/post/9",
      publishAt: expect.any(String),
      articleSlug: "b",
    });
  });

  it("切到英文：小字显示中文标题", async () => {
    location.hash = "#/en/";
    render(<App />);
    expect(await screen.findByText("Series")).toBeInTheDocument();
    expect(within(row("a")).getByText("甲")).toBeInTheDocument();
  });
});
