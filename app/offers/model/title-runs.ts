// Rich title stored as a safe run model instead of HTML. Each run is a slice of
// text with optional inline marks. No HTML is ever stored or rendered, so there
// is no injection surface: the storefront and preview rebuild runs with
// createElement + textContent.

export type TitleRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  size?: string;
  // True when this slice was formatted with a text selection. Toolbar changes
  // with no selection skip these slices. Preview/storefront ignore the flag.
  custom?: boolean;
};

export const TITLE_MAX_LENGTH = 60;
export const BUTTON_MAX_LENGTH = 24;
export const DEFAULT_BUTTON_TEXT = "Add";

const EMOJI = /\p{Extended_Pictographic}/gu;

export type RunParseOptions = {
  maxLength?: number;
  stripEmoji?: boolean;
};

// Allowlisted font sizes. Empty means inherit the default. Only these exact
// values are ever stored or rendered, so a run's size can be dropped straight
// into `style.fontSize` with no injection surface.
export const TITLE_SIZES = [
  "12px",
  "14px",
  "16px",
  "18px",
  "20px",
  "24px",
  "28px",
  "32px",
] as const;
export const TITLE_DEFAULT_SIZE = "16px";
export const BUTTON_DEFAULT_SIZE = "14px";
export type TitleSize = (typeof TITLE_SIZES)[number];

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

function cleanColor(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return HEX.test(trimmed) ? trimmed.toLowerCase() : undefined;
}

function cleanSize(value: unknown): TitleSize | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim().toLowerCase();
  return (TITLE_SIZES as readonly string[]).includes(trimmed)
    ? (trimmed as TitleSize)
    : undefined;
}

function stripEmojiChars(text: string): string {
  return text.replace(EMOJI, "");
}

/**
 * Keep only valid runs. Text is required, marks are dropped unless they are the
 * exact shapes we support, colors must be hex, and the combined text is capped
 * at TITLE_MAX_LENGTH characters.
 */
export function parseTitleRuns(
  value: unknown,
  options: RunParseOptions = {},
): TitleRun[] {
  if (!Array.isArray(value)) return [];
  const maxLength = options.maxLength ?? TITLE_MAX_LENGTH;
  const runs: TitleRun[] = [];
  let used = 0;
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    if (typeof record.text !== "string") continue;
    const raw = options.stripEmoji
      ? stripEmojiChars(record.text)
      : record.text;
    if (raw.length === 0) continue;
    if (used >= maxLength) break;

    const text = raw.slice(0, maxLength - used);
    used += text.length;

    const run: TitleRun = { text };
    if (record.bold === true) run.bold = true;
    if (record.italic === true) run.italic = true;
    const color = cleanColor(record.color);
    if (color) run.color = color;
    const size = cleanSize(record.size);
    if (size) run.size = size;
    if (record.custom === true) run.custom = true;
    runs.push(run);
  }
  return runs;
}

export function parseButtonRuns(value: unknown): TitleRun[] {
  return parseTitleRuns(value, {
    maxLength: BUTTON_MAX_LENGTH,
    stripEmoji: true,
  });
}

export function runsToPlainText(runs: TitleRun[]): string {
  return runs.map((run) => run.text).join("");
}

type ProseMirrorMark = {
  type?: unknown;
  attrs?: { color?: unknown; fontSize?: unknown } | null;
};
type ProseMirrorNode = {
  type?: unknown;
  text?: unknown;
  marks?: ProseMirrorMark[] | null;
  content?: ProseMirrorNode[] | null;
};

/** Convert a TipTap/ProseMirror document into sanitized runs. */
export function docToRuns(
  doc: unknown,
  options: RunParseOptions = {},
): TitleRun[] {
  const root = doc as ProseMirrorNode | null;
  if (!root || !Array.isArray(root.content)) return [];
  const runs: TitleRun[] = [];

  root.content.forEach((block, blockIndex) => {
    // Flatten multiple paragraphs into one line separated by a space.
    if (blockIndex > 0) runs.push({ text: " " });
    if (!Array.isArray(block.content)) return;
    for (const node of block.content) {
      if (node.type !== "text" || typeof node.text !== "string") continue;
      const run: TitleRun = { text: node.text };
      for (const mark of node.marks ?? []) {
        if (mark.type === "bold") run.bold = true;
        else if (mark.type === "italic") run.italic = true;
        else if (mark.type === "textStyle") {
          const color = cleanColor(mark.attrs?.color);
          if (color) run.color = color;
          const size = cleanSize(mark.attrs?.fontSize);
          if (size) run.size = size;
        } else if (mark.type === "custom") run.custom = true;
      }
      runs.push(run);
    }
  });

  return parseTitleRuns(runs, options);
}

type DocMark = { type: string; attrs?: Record<string, unknown> };
type DocNode = {
  type: string;
  text?: string;
  marks?: DocMark[];
  content?: DocNode[];
};

/** Convert sanitized runs into a TipTap/ProseMirror document. */
export function runsToDoc(runs: TitleRun[]): DocNode {
  const content: DocNode[] = runs.map((run) => {
    const marks: DocMark[] = [];
    if (run.bold) marks.push({ type: "bold" });
    if (run.italic) marks.push({ type: "italic" });
    if (run.color || run.size) {
      const attrs: Record<string, unknown> = {};
      if (run.color) attrs.color = run.color;
      if (run.size) attrs.fontSize = run.size;
      marks.push({ type: "textStyle", attrs });
    }
    if (run.custom) marks.push({ type: "custom" });
    return marks.length > 0
      ? { type: "text", text: run.text, marks }
      : { type: "text", text: run.text };
  });
  return {
    type: "doc",
    content: [
      content.length > 0
        ? { type: "paragraph", content }
        : { type: "paragraph" },
    ],
  };
}
