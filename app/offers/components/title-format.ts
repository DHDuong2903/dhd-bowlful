import { Mark, type Editor } from "@tiptap/react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { Transaction } from "@tiptap/pm/state";

// Marks text that was formatted while a range was selected. Later toolbar
// changes with no selection skip these characters so they keep that edit.
export const CustomMark = Mark.create({
  name: "custom",
  inclusive: false,
  parseHTML() {
    return [];
  },
  renderHTML() {
    return ["span", 0];
  },
});

export type TitleFormat =
  | { type: "bold" }
  | { type: "italic" }
  | { type: "size"; size: string | null }
  | { type: "color"; color: string | null };

type TextSlice = {
  from: number;
  to: number;
  node: ProseMirrorNode;
};

function hasMark(node: ProseMirrorNode, name: string): boolean {
  return node.marks.some((mark) => mark.type.name === name);
}

function textStyleAttrs(node: ProseMirrorNode): Record<string, unknown> {
  const mark = node.marks.find((item) => item.type.name === "textStyle");
  return { ...(mark?.attrs ?? {}) };
}

function collectSlices(
  doc: ProseMirrorNode,
  from: number,
  to: number,
  skipCustom: boolean,
): TextSlice[] {
  const slices: TextSlice[] = [];
  doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText) return;
    if (skipCustom && hasMark(node, "custom")) return;
    const start = Math.max(from, pos);
    const end = Math.min(to, pos + node.nodeSize);
    if (start < end) slices.push({ from: start, to: end, node });
  });
  return slices;
}

function targetSlices(editor: Editor): { slices: TextSlice[]; lock: boolean } {
  const { doc, selection } = editor.state;
  if (!selection.empty) {
    return {
      slices: collectSlices(doc, selection.from, selection.to, false),
      lock: true,
    };
  }
  return {
    slices: collectSlices(doc, 0, doc.content.size, true),
    lock: false,
  };
}

function writeTextStyle(
  tr: Transaction,
  slice: TextSlice,
  attrs: Record<string, unknown>,
) {
  const type = tr.doc.type.schema.marks.textStyle;
  const next = { ...attrs };
  if (!next.color) delete next.color;
  if (!next.fontSize) delete next.fontSize;
  if (!next.color && !next.fontSize) {
    tr.removeMark(slice.from, slice.to, type);
    return;
  }
  tr.addMark(slice.from, slice.to, type.create(next));
}

function applyToggle(
  tr: Transaction,
  slices: TextSlice[],
  name: "bold" | "italic",
) {
  const type = tr.doc.type.schema.marks[name];
  const turnOff = slices.length > 0 && slices.every((slice) => hasMark(slice.node, name));
  for (const slice of slices) {
    if (turnOff) tr.removeMark(slice.from, slice.to, type);
    else tr.addMark(slice.from, slice.to, type.create());
  }
}

export function applyTitleFormat(editor: Editor, format: TitleFormat) {
  const { slices, lock } = targetSlices(editor);
  if (slices.length === 0) return;
  const { from, to } = editor.state.selection;

  editor
    .chain()
    .focus()
    .command(({ tr, dispatch }) => {
      if (format.type === "bold" || format.type === "italic") {
        applyToggle(tr, slices, format.type);
      } else if (format.type === "size") {
        for (const slice of slices) {
          const attrs = textStyleAttrs(slice.node);
          if (format.size) attrs.fontSize = format.size;
          else delete attrs.fontSize;
          writeTextStyle(tr, slice, attrs);
        }
      } else {
        for (const slice of slices) {
          const attrs = textStyleAttrs(slice.node);
          if (format.color) attrs.color = format.color;
          else delete attrs.color;
          writeTextStyle(tr, slice, attrs);
        }
      }
      if (lock) {
        tr.addMark(from, to, tr.doc.type.schema.marks.custom.create());
      }
      dispatch?.(tr);
      return true;
    })
    .run();
}

function sharedValue<T>(values: T[]): T | undefined {
  if (values.length === 0) return undefined;
  return values.every((value) => value === values[0]) ? values[0] : undefined;
}

export function titleToolbarState(editor: Editor, defaultSize: string) {
  const { empty } = editor.state.selection;
  if (!empty) {
    const style = editor.getAttributes("textStyle");
    return {
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      color: typeof style.color === "string" ? style.color : "",
      size: (typeof style.fontSize === "string" && style.fontSize) || defaultSize,
    };
  }

  const slices = collectSlices(
    editor.state.doc,
    0,
    editor.state.doc.content.size,
    true,
  );
  const bold =
    slices.length > 0 && slices.every((slice) => hasMark(slice.node, "bold"));
  const italic =
    slices.length > 0 && slices.every((slice) => hasMark(slice.node, "italic"));
  const size =
    sharedValue(
      slices.map((slice) => {
        const fontSize = textStyleAttrs(slice.node).fontSize;
        return typeof fontSize === "string" && fontSize ? fontSize : defaultSize;
      }),
    ) ?? defaultSize;
  const color =
    sharedValue(
      slices.map((slice) => {
        const value = textStyleAttrs(slice.node).color;
        return typeof value === "string" ? value : "";
      }),
    ) ?? "";

  return { bold, italic, color, size };
}
