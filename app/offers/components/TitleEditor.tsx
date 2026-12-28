import { useEffect, useId, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { Color, FontSize, TextStyle } from "@tiptap/extension-text-style";
import { ColorSwatch } from "./ColorSwatch";
import {
  applyTitleFormat,
  CustomMark,
  titleToolbarState,
} from "./title-format";
import { TEXT_DEFAULT_COLOR } from "../model/offer-style";
import {
  docToRuns,
  runsToDoc,
  TITLE_DEFAULT_SIZE,
  TITLE_MAX_LENGTH,
  TITLE_SIZES,
  type TitleRun,
} from "../model/title-runs";

const EMOJIS = [
  "🐶", "🐱", "🐾", "🦴", "🐕", "🐈", "🐹", "🐰",
  "🐦", "🐠", "🐢", "🦜", "❤️", "💛", "🧡", "💚",
  "💙", "⭐", "✨", "🎉", "🔥", "🎁", "🥳", "😺",
];

export function TitleEditor({
  value,
  onChange,
  error,
  label = "Title upsell",
  showEmoji = true,
  maxLength = TITLE_MAX_LENGTH,
  defaultSize = TITLE_DEFAULT_SIZE,
  defaultBold = true,
  fillColor = "",
  fillDefault = "#ffffff",
  fillLabel = "Background color",
  onFillColor,
}: {
  value: TitleRun[];
  onChange: (runs: TitleRun[]) => void;
  error?: string;
  label?: string;
  showEmoji?: boolean;
  maxLength?: number;
  defaultSize?: string;
  defaultBold?: boolean;
  fillColor?: string;
  fillDefault?: string;
  fillLabel?: string;
  onFillColor?: (value: string) => void;
}) {
  const parseOptions = {
    maxLength,
    stripEmoji: !showEmoji,
  };
  const uid = useId().replace(/:/g, "");
  const sizeMenuId = `${uid}-size`;
  const textColorId = `${uid}-text`;
  const fillColorId = `${uid}-fill`;
  // Re-render the toolbar whenever the selection or marks change.
  const [, setTick] = useState(0);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const savedSelection = useRef<{ from: number; to: number } | null>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
        blockquote: false,
        codeBlock: false,
        horizontalRule: false,
        code: false,
        strike: false,
        link: false,
      }),
      TextStyle,
      Color,
      FontSize,
      CustomMark,
    ],
    content: runsToDoc(value),
    editorProps: {
      attributes: { "aria-label": label, role: "textbox" },
      // Keep the title on a single line.
      handleKeyDown: (_view, event) => event.key === "Enter",
    },
    onUpdate: ({ editor: current }) =>
      onChange(docToRuns(current.getJSON(), parseOptions)),
    onSelectionUpdate: () => setTick((tick) => tick + 1),
    onTransaction: () => setTick((tick) => tick + 1),
  });

  // Re-sync when the value changes externally (load, discard).
  useEffect(() => {
    if (!editor) return;
    const incoming = JSON.stringify(value);
    const currentRuns = JSON.stringify(
      docToRuns(editor.getJSON(), {
        maxLength,
        stripEmoji: !showEmoji,
      }),
    );
    if (incoming !== currentRuns) {
      editor.commands.setContent(runsToDoc(value));
    }
  }, [editor, value, maxLength, showEmoji]);

  // Polaris buttons do not expose onMouseDown. Keep the editor selection when
  // the merchant uses the toolbar, size menu, or color popover. The color
  // picker itself must receive mousedown so the hue slider can drag.
  useEffect(() => {
    if (!editor) return;
    const keepEditorSelection = (event: MouseEvent) => {
      savedSelection.current = {
        from: editor.state.selection.from,
        to: editor.state.selection.to,
      };
      const path = event.composedPath();
      const skipPrevent = path.some(
        (node) =>
          node instanceof Element &&
          node.matches("s-text-field, input, textarea, s-color-picker"),
      );
      if (skipPrevent) return;
      event.preventDefault();
    };
    const nodes = [
      toolbarRef.current,
      document.getElementById(sizeMenuId),
      document.getElementById(textColorId),
      onFillColor ? document.getElementById(fillColorId) : null,
    ].filter((node): node is HTMLElement => node instanceof HTMLElement);
    for (const node of nodes) {
      node.addEventListener("mousedown", keepEditorSelection);
    }
    return () => {
      for (const node of nodes) {
        node.removeEventListener("mousedown", keepEditorSelection);
      }
    };
  }, [editor, sizeMenuId, textColorId, fillColorId, onFillColor]);

  const restoreSelection = () => {
    if (!editor || !savedSelection.current) return;
    editor.commands.setTextSelection(savedSelection.current);
  };

  if (!editor) {
    return (
      <s-stack direction="block" gap="small-300">
        <s-text type="strong">{label}</s-text>
        <div className="bf-title-editor bf-title-editor--loading" />
      </s-stack>
    );
  }

  const toolbar = titleToolbarState(editor, defaultSize);
  const hasColor = toolbar.color.length > 0;
  const activeColor = hasColor ? toolbar.color : TEXT_DEFAULT_COLOR;
  const activeSize = toolbar.size;

  const setSize = (size: string) => {
    applyTitleFormat(editor, {
      type: "size",
      size: size && size !== defaultSize ? size : null,
    });
  };

  return (
    <s-stack direction="block" gap="small-300">
      <s-text type="strong">{label}</s-text>
      <style>{`
        .bf-title-editor {
          border: 1px solid ${error ? "#b42318" : "var(--s-color-border, #c9cccf)"};
          border-radius: 8px;
          min-height: 36px;
          padding: 6px 10px;
          background: #fff;
        }
        .bf-title-editor--loading { background: rgba(48, 48, 48, 0.06); }
        .bf-title-editor .ProseMirror {
          outline: none;
          min-height: 20px;
          color: #111111;
          font-weight: 700;
        }
        .bf-title-editor--normal .ProseMirror { font-weight: 400; }
        .bf-title-editor .ProseMirror strong,
        .bf-title-editor .ProseMirror b { font-weight: 700; }
        .bf-title-editor .ProseMirror p { margin: 0; }
        .bf-title-toolbar {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-wrap: nowrap;
        }
        .bf-swatch {
          display: block;
          inline-size: 18px;
          block-size: 18px;
          border-radius: 999px;
          border: 1px solid rgba(48, 48, 48, 0.2);
          box-sizing: border-box;
        }
        .bf-title-emoji-pop {
          display: grid;
          grid-template-columns: repeat(8, 1fr);
          gap: 2px;
          max-width: 260px;
        }
        .bf-title-emoji-pop button {
          font-size: 18px;
          line-height: 1;
          padding: 4px;
          border: none;
          background: none;
          border-radius: 6px;
          cursor: pointer;
        }
        .bf-title-emoji-pop button:hover { background: rgba(48, 48, 48, 0.08); }
        .bf-title-editor__error {
          color: #b42318;
          font-size: 0.8125rem;
        }
      `}</style>

      <div className="bf-title-toolbar" ref={toolbarRef}>
        <s-button
          icon="text-bold"
          variant={toolbar.bold ? "primary" : "tertiary"}
          accessibilityLabel="Bold"
          onClick={() => applyTitleFormat(editor, { type: "bold" })}
        />
        <s-button
          icon="text-italic"
          variant={toolbar.italic ? "primary" : "tertiary"}
          accessibilityLabel="Italic"
          onClick={() => applyTitleFormat(editor, { type: "italic" })}
        />
        <s-button
          variant="tertiary"
          commandFor={sizeMenuId}
          accessibilityLabel="Font size"
        >
          {activeSize}
        </s-button>
        <s-menu id={sizeMenuId} accessibilityLabel="Font size">
          {TITLE_SIZES.map((size) => (
            <s-button
              key={size}
              variant={size === activeSize ? "primary" : "tertiary"}
              onClick={() => setSize(size)}
            >
              {size}
            </s-button>
          ))}
        </s-menu>
        <ColorSwatch
          id={textColorId}
          label="Text color"
          value={hasColor ? activeColor : ""}
          defaultValue={TEXT_DEFAULT_COLOR}
          onChange={(next) => {
            restoreSelection();
            applyTitleFormat(editor, { type: "color", color: next || null });
          }}
        />
        {onFillColor ? (
          <ColorSwatch
            id={fillColorId}
            label={fillLabel}
            value={fillColor}
            defaultValue={fillDefault}
            onChange={onFillColor}
          />
        ) : null}
        {showEmoji ? (
          <s-button
            variant="tertiary"
            accessibilityLabel="Insert emoji"
            onClick={() => setEmojiOpen((open) => !open)}
          >
            Emoji
          </s-button>
        ) : null}
      </div>

      {showEmoji && emojiOpen ? (
        <div className="bf-title-emoji-pop">
          {EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              aria-label={`Insert ${emoji}`}
              onClick={() => {
                editor.chain().focus().insertContent(emoji).run();
                setEmojiOpen(false);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      ) : null}

      <div
        className={
          defaultBold
            ? "bf-title-editor"
            : "bf-title-editor bf-title-editor--normal"
        }
      >
        <EditorContent editor={editor} />
      </div>
      {error ? <span className="bf-title-editor__error">{error}</span> : null}
    </s-stack>
  );
}
