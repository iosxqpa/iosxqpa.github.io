// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "@/edit/app/lib/api";
import { state } from "@/edit/test/fixtures";
import App from "../App";

vi.mock("@/edit/app/lib/api", () => ({
  getState: vi.fn(),
  openPost: vi.fn(),
  savePost: vi.fn(),
  renamePost: vi.fn(),
  deletePost: vi.fn(),
  uploadImage: vi.fn(),
  savePublish: vi.fn(),
}));

beforeEach(() => {
  localStorage.clear();
  vi.mocked(api.getState).mockResolvedValue(state());
  vi.mocked(api.openPost).mockImplementation(async (lang, slug) => {
    const info = state().posts.find(p => p.lang === lang && p.slug === slug)!;
    return { info, body: "\n正文\n" };
  });
  vi.mocked(api.savePost).mockImplementation(
    async (lang, slug, _hash, change) => {
      const info = state().posts.find(p => p.lang === lang && p.slug === slug)!;
      return { ...info, hash: "saved", meta: change.meta ?? info.meta };
    }
  );
});

describe("编辑页", () => {
  it("改标题后保存：只送属性，不送没改的正文", async () => {
    location.hash = "#/post/a";
    render(<App />);
    const title = await screen.findByLabelText("标题");
    expect(screen.getByRole("button", { name: "保存" })).toBeDisabled();
    await userEvent.clear(title);
    await userEvent.type(title, "新标题");
    expect(screen.getByText("有修改没保存")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "保存" }));
    await waitFor(() => expect(api.savePost).toHaveBeenCalled());
    const [lang, slug, hash, change] = vi.mocked(api.savePost).mock.calls[0];
    expect([lang, slug, hash]).toEqual(["zh", "a", "hash-a-zh"]);
    expect(change.meta?.title).toBe("新标题");
    expect(change.body).toBeUndefined();
    expect(await screen.findByText("已保存")).toBeInTheDocument();
  });

  it("标题里不能换行", async () => {
    location.hash = "#/post/a";
    render(<App />);
    const title = await screen.findByLabelText("标题");
    await userEvent.type(title, "{Enter}尾巴");
    expect(title).toHaveValue("甲尾巴");
  });

  it("英文版：小字显示中文标题，不能改文件名，没有预览", async () => {
    location.hash = "#/en/post/a";
    render(<App />);
    expect(await screen.findByText("中文：甲")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "改文件名" })).toBeNull();
    expect(screen.getByText("文件名跟着中文版")).toBeInTheDocument();
    expect(document.querySelector("iframe")).toBeNull();
  });
});
