// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "@/edit/app/lib/api";
import { state } from "@/edit/test/fixtures";
import App from "../App";

vi.mock("@/edit/app/lib/api", () => ({
  getState: vi.fn(),
  listImages: vi.fn(),
  imageUrl: (name: string) => `/img/${name}`,
  uploadImage: vi.fn(async () => ({
    name: "cover.png",
    existed: false,
    path: "./.imgs/cover.png",
  })),
  renameImage: vi.fn(),
  deleteImage: vi.fn(),
}));

beforeEach(() => {
  location.hash = "#/images";
  URL.createObjectURL = () => "blob:preview";
  URL.revokeObjectURL = () => {};
  vi.mocked(api.getState).mockResolvedValue(state());
  vi.mocked(api.listImages).mockResolvedValue([
    {
      name: "used.png",
      file: "src/content/posts/.imgs/used.png",
      size: 2048,
      refs: [
        {
          file: "src/content/posts/a.md",
          line: 7,
          text: "![](./.imgs/used.png)",
          kind: "image",
          removable: true,
        },
      ],
    },
    {
      name: "lonely.png",
      file: "src/content/posts/.imgs/lonely.png",
      size: 100,
      refs: [],
    },
  ]);
});

const card = (name: string) =>
  screen.getByText(name).closest("[data-slot=card]") as HTMLElement;

describe("图片页", () => {
  it("每张写着被哪篇第几行用到，没被引用的标出来", async () => {
    render(<App />);
    expect(await screen.findByText("used.png")).toBeInTheDocument();
    expect(
      within(card("used.png")).getByRole("link", { name: "甲" })
    ).toHaveAttribute("href", "#/post/a");
    expect(within(card("used.png")).getByText("第 7 行")).toBeInTheDocument();
    expect(
      within(card("lonely.png")).getByText("没被引用")
    ).toBeInTheDocument();
    expect(screen.getByText(/2 张，其中 1 张没被引用/)).toBeInTheDocument();
  });

  it("上传前起名，留空用 md5", async () => {
    render(<App />);
    await screen.findByText("used.png");
    const file = new File(["png"], "shot.png", { type: "image/png" });
    await userEvent.upload(
      document.querySelector("input[type=file]") as HTMLInputElement,
      file
    );
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(
      within(dialog).getByPlaceholderText("留空用 md5"),
      "cover"
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "上传" }));
    await waitFor(() =>
      expect(api.uploadImage).toHaveBeenCalledWith(file, "shot.png", "cover")
    );
  });
});
