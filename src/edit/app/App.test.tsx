// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  it("切暗色时给 html 加上 dark", async () => {
    render(<App />);
    await userEvent.click(screen.getByRole("button", { name: "换成暗色" }));
    expect(document.documentElement).toHaveClass("dark");
    expect(
      screen.getByRole("button", { name: "换成亮色" })
    ).toBeInTheDocument();
  });
});
