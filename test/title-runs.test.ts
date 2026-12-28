import { describe, expect, it } from "vitest";
import {
  BUTTON_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  docToRuns,
  parseButtonRuns,
  parseTitleRuns,
  runsToDoc,
  runsToPlainText,
  type TitleRun,
} from "../app/offers/model/title-runs";

describe("parseTitleRuns", () => {
  it("keeps valid marks and drops unknown ones", () => {
    const runs = parseTitleRuns([
      { text: "a" },
      { text: "b", bold: true, italic: true, color: "#FF0000" },
      { text: "c", bold: "yes", strike: true },
    ]);
    expect(runs).toEqual([
      { text: "a" },
      { text: "b", bold: true, italic: true, color: "#ff0000" },
      { text: "c" },
    ]);
  });

  it("keeps custom true and drops other custom values", () => {
    expect(
      parseTitleRuns([
        { text: "e", size: "32px", color: "#ff0000", custom: true },
        { text: "x", custom: "yes" },
      ]),
    ).toEqual([
      { text: "e", size: "32px", color: "#ff0000", custom: true },
      { text: "x" },
    ]);
  });

  it("keeps allowlisted sizes and drops the rest", () => {
    const runs = parseTitleRuns([
      { text: "a", size: "20px" },
      { text: "b", size: "99px" },
      { text: "c", size: "20PX" },
      { text: "d", size: "18px" },
    ]);
    expect(runs).toEqual([
      { text: "a", size: "20px" },
      { text: "b" },
      { text: "c", size: "20px" },
      { text: "d", size: "18px" },
    ]);
  });

  it("drops invalid colors and empty/non-object runs", () => {
    const runs = parseTitleRuns([
      { text: "a", color: "red" },
      { text: "" },
      null,
      "nope",
      { text: "b", color: "#abc" },
    ]);
    expect(runs).toEqual([{ text: "a" }, { text: "b", color: "#abc" }]);
  });

  it("returns [] for non-arrays", () => {
    expect(parseTitleRuns(null)).toEqual([]);
    expect(parseTitleRuns({})).toEqual([]);
    expect(parseTitleRuns("x")).toEqual([]);
  });

  it("caps the combined text at TITLE_MAX_LENGTH", () => {
    const runs = parseTitleRuns([
      { text: "x".repeat(50) },
      { text: "y".repeat(50) },
    ]);
    expect(runsToPlainText(runs).length).toBe(TITLE_MAX_LENGTH);
  });
});

describe("docToRuns", () => {
  it("extracts marks from a ProseMirror paragraph", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "a" },
            { type: "text", text: "b", marks: [{ type: "bold" }] },
            {
              type: "text",
              text: "c",
              marks: [{ type: "textStyle", attrs: { color: "#00FF00" } }],
            },
          ],
        },
      ],
    };
    expect(docToRuns(doc)).toEqual([
      { text: "a" },
      { text: "b", bold: true },
      { text: "c", color: "#00ff00" },
    ]);
  });

  it("flattens multiple paragraphs with a space", () => {
    const doc = {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "a" }] },
        { type: "paragraph", content: [{ type: "text", text: "b" }] },
      ],
    };
    expect(runsToPlainText(docToRuns(doc))).toBe("a b");
  });

  it("returns [] for garbage input", () => {
    expect(docToRuns(null)).toEqual([]);
    expect(docToRuns({ type: "doc" })).toEqual([]);
  });
});

describe("runsToDoc round trip", () => {
  it("rebuilds the same runs through docToRuns", () => {
    const runs: TitleRun[] = [
      { text: "a" },
      { text: "b", bold: true, italic: true },
      { text: "c", color: "#112233", size: "28px", custom: true },
    ];
    expect(docToRuns(runsToDoc(runs))).toEqual(runs);
  });

  it("produces an empty paragraph for no runs", () => {
    expect(runsToDoc([])).toEqual({
      type: "doc",
      content: [{ type: "paragraph" }],
    });
  });
});

describe("parseButtonRuns", () => {
  it("strips emoji and caps at BUTTON_MAX_LENGTH", () => {
    const runs = parseButtonRuns([
      { text: "Add 🐶 now", bold: true },
      { text: "please extra" },
    ]);
    expect(runsToPlainText(runs).includes("🐶")).toBe(false);
    expect(runsToPlainText(runs).length).toBeLessThanOrEqual(BUTTON_MAX_LENGTH);
    expect(runs[0]).toEqual({ text: "Add  now", bold: true });
  });
});
