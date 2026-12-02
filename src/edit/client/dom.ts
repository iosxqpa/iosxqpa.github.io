export type Child = Node | string | null | undefined | false;

/** 建一个元素：h("button", { className: "primary", onclick }, "保存") */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children.filter((c): c is Node | string => !!c));
  return el;
}

let fieldSeq = 0;

/** 一个带标签的表单项 */
export function field(label: string, control: HTMLElement, hint?: Child) {
  const id = control.id || `edit-field-${++fieldSeq}`;
  control.id = id;
  return h(
    "div",
    { className: "field" },
    h("label", { htmlFor: id }, label),
    control,
    hint && h("div", { className: "hint" }, hint)
  );
}

export function select(
  options: [value: string, label: string][],
  value: string
) {
  const el = h(
    "select",
    {},
    ...options.map(([v, label]) => h("option", { value: v }, label))
  );
  el.value = value;
  return el;
}

export const today = () => new Date().toLocaleDateString("sv");

type DialogOptions = {
  title: string;
  sub?: string;
  fields: Child[];
  submitText?: string;
  /** 返回一句话就是出错了，留在弹窗里显示；不返回就关掉 */
  onSubmit: () => Promise<string | void> | string | void;
  deleteText?: string;
  onDelete?: () => Promise<string | void> | string | void;
};

/** 一个填表的弹窗 */
export function formDialog(options: DialogOptions) {
  const error = h("div", { className: "dialog-error" });
  const submit = h(
    "button",
    { type: "submit", className: "primary" },
    options.submitText ?? "保存"
  );
  const form = h(
    "form",
    {},
    h("h2", {}, options.title),
    options.sub && h("div", { className: "sub" }, options.sub),
    ...options.fields,
    error,
    h(
      "div",
      { className: "buttons" },
      options.onDelete &&
        h(
          "button",
          {
            type: "button",
            className: "danger",
            onclick: () => run(options.onDelete!),
          },
          options.deleteText ?? "删除"
        ),
      h("span", { className: "spacer" }),
      h("button", { type: "button", onclick: () => dialog.close() }, "取消"),
      submit
    )
  );
  const dialog = h("dialog", { className: "edit-ui edit-dialog" }, form);

  async function run(action: () => Promise<string | void> | string | void) {
    submit.disabled = true;
    try {
      const message = await action();
      if (message) error.textContent = message;
      else dialog.close();
    } catch (err) {
      error.textContent = (err as Error).message;
    }
    submit.disabled = false;
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    void run(options.onSubmit);
  });
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
