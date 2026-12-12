"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  EditorContent,
  useEditor,
  useEditorState,
  type Editor,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  BoldIcon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  ListOrderedIcon,
  Redo2Icon,
  RemoveFormattingIcon,
  UnderlineIcon,
  Undo2Icon,
  UnlinkIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { richTextToPlainText } from "@/lib/rich-text";
import {
  RICH_TEXT_ALLOWED_PROTOCOLS,
  RICH_TEXT_DEFAULT_MAX_PLAIN,
} from "@/lib/rich-text-constants";
import { cn } from "@/lib/utils";

export interface RichTextEditorProps {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  maxLength?: number;
  minHeightClassName?: string;
  ariaLabel?: string;
}

function ToolbarButton({
  active = false,
  disabled = false,
  label,
  onClick,
  children,
}: {
  active?: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-40 aria-pressed:bg-primary-soft aria-pressed:text-primary"
    >
      {children}
    </button>
  );
}

function LinkEditorBar({
  initialUrl,
  hasLink,
  onApply,
  onRemove,
  onClose,
}: {
  initialUrl: string;
  hasLink: boolean;
  onApply: (url: string) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState("");

  const apply = () => {
    const trimmed = url.trim();
    if (!trimmed) {
      if (hasLink) onRemove();
      onClose();
      return;
    }
    if (!RICH_TEXT_ALLOWED_PROTOCOLS.test(trimmed)) {
      setError("Use https://, http://, or mailto:");
      return;
    }
    onApply(trimmed);
    onClose();
  };

  return (
    <div className="flex flex-col gap-1.5 border-b border-border bg-secondary/40 px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="url"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            if (error) setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            } else if (e.key === "Escape") {
              e.preventDefault();
              onClose();
            }
          }}
          placeholder="https://example.com or mailto:..."
          aria-label="Link URL"
          className="h-8 min-w-48 flex-1 text-xs"
        />
        <Button type="button" size="sm" onClick={apply} className="h-8">
          Apply
        </Button>
        {hasLink && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              onRemove();
              onClose();
            }}
            className="h-8"
          >
            Remove
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onClose}
          className="h-8"
        >
          Close
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

function RichTextEditorToolbar({
  editor,
  linkOpen,
  onToggleLink,
}: {
  editor: Editor;
  linkOpen: boolean;
  onToggleLink: () => void;
}) {
  const state = useEditorState({
    editor,
    selector: ({ editor: ed }) => ({
      bold: ed.isActive("bold"),
      italic: ed.isActive("italic"),
      underline: ed.isActive("underline"),
      bulletList: ed.isActive("bulletList"),
      orderedList: ed.isActive("orderedList"),
      link: ed.isActive("link"),
      canUndo: ed.can().undo(),
      canRedo: ed.can().redo(),
    }),
  });

  return (
    <div
      role="toolbar"
      aria-label="Text formatting"
      className="flex flex-wrap items-center gap-0.5 border-b border-border bg-secondary/40 px-2 py-1.5"
    >
      <ToolbarButton
        label="Bold"
        active={state.bold}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <BoldIcon className="size-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Italic"
        active={state.italic}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <ItalicIcon className="size-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Underline"
        active={state.underline}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <UnderlineIcon className="size-4" />
      </ToolbarButton>

      <span className="mx-1 h-4 w-px bg-border" aria-hidden />

      <ToolbarButton
        label="Bullet list"
        active={state.bulletList}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <ListIcon className="size-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Numbered list"
        active={state.orderedList}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <ListOrderedIcon className="size-4" />
      </ToolbarButton>

      <span className="mx-1 h-4 w-px bg-border" aria-hidden />

      <ToolbarButton
        label="Add or edit link"
        active={linkOpen || state.link}
        onClick={onToggleLink}
      >
        <LinkIcon className="size-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Remove link"
        disabled={!state.link}
        onClick={() => editor.chain().focus().unsetLink().run()}
      >
        <UnlinkIcon className="size-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Clear formatting"
        onClick={() =>
          editor.chain().focus().clearNodes().unsetAllMarks().run()
        }
      >
        <RemoveFormattingIcon className="size-4" />
      </ToolbarButton>

      <span className="mx-1 h-4 w-px bg-border" aria-hidden />

      <ToolbarButton
        label="Undo"
        disabled={!state.canUndo}
        onClick={() => editor.chain().focus().undo().run()}
      >
        <Undo2Icon className="size-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Redo"
        disabled={!state.canRedo}
        onClick={() => editor.chain().focus().redo().run()}
      >
        <Redo2Icon className="size-4" />
      </ToolbarButton>
    </div>
  );
}

function EditorPlaceholder({
  editor,
  placeholder,
}: {
  editor: Editor;
  placeholder: string;
}) {
  const isEmpty = useEditorState({
    editor,
    selector: ({ editor: ed }) => ed.isEmpty,
  });

  if (!isEmpty) return null;

  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-3 left-3.5 text-sm leading-relaxed text-muted-foreground"
    >
      {placeholder}
    </span>
  );
}

/**
 * Owner-only Tiptap rich-text editor.
 * Disables extensions outside our allowlisted HTML schema so what you format
 * matches what `sanitizeRichTextHtml` persists and `RichTextContent` renders.
 */
export function RichTextEditor({
  id,
  value,
  onChange,
  placeholder,
  maxLength = RICH_TEXT_DEFAULT_MAX_PLAIN,
  minHeightClassName = "min-h-40",
  ariaLabel = "Rich text editor",
}: RichTextEditorProps) {
  const [linkOpen, setLinkOpen] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        blockquote: false,
        code: false,
        codeBlock: false,
        heading: false,
        horizontalRule: false,
        strike: false,
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: {
            target: "_blank",
            rel: "noopener noreferrer",
          },
          isAllowedUri: (url) => RICH_TEXT_ALLOWED_PROTOCOLS.test(url.trim()),
        },
      }),
    ],
    content: value || "<p></p>",
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        "aria-label": ariaLabel,
        class: cn(
          "px-3.5 py-3 text-sm leading-relaxed outline-none",
          minHeightClassName,
        ),
      },
    },
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) return;
    const next = value || "<p></p>";
    if (editor.getHTML() !== next) {
      editor.commands.setContent(next, { emitUpdate: false });
    }
  }, [editor, value]);

  const plainLength = richTextToPlainText(value).length;
  const overLimit = plainLength > maxLength;

  return (
    <div className="overflow-hidden rounded-md border border-input bg-background">
      {editor ? (
        <>
          <RichTextEditorToolbar
            editor={editor}
            linkOpen={linkOpen}
            onToggleLink={() => setLinkOpen((prev) => !prev)}
          />
          {linkOpen && (
            <LinkEditorBar
              initialUrl={(editor.getAttributes("link").href as string) ?? ""}
              hasLink={editor.isActive("link")}
              onApply={(href) =>
                editor
                  .chain()
                  .focus()
                  .extendMarkRange("link")
                  .setLink({ href })
                  .run()
              }
              onRemove={() => editor.chain().focus().unsetLink().run()}
              onClose={() => setLinkOpen(false)}
            />
          )}
          <div className="relative max-h-72 overflow-y-auto">
            {placeholder && (
              <EditorPlaceholder editor={editor} placeholder={placeholder} />
            )}
            <EditorContent
              editor={editor}
              className={cn(
                "[&_.tiptap_p]:mb-3 [&_.tiptap_p:last-child]:mb-0",
                "[&_.tiptap_ul]:mb-3 [&_.tiptap_ul]:list-disc [&_.tiptap_ul]:pl-5",
                "[&_.tiptap_ol]:mb-3 [&_.tiptap_ol]:list-decimal [&_.tiptap_ol]:pl-5",
                "[&_.tiptap_li]:my-1 [&_.tiptap_li_p]:mb-0",
                "[&_.tiptap_a]:font-medium [&_.tiptap_a]:text-primary [&_.tiptap_a]:underline",
              )}
            />
          </div>
        </>
      ) : (
        <div className={cn("bg-background", minHeightClassName)} aria-hidden />
      )}

      <div className="flex items-center justify-between border-t border-border bg-secondary/30 px-3 py-1.5 text-xs text-muted-foreground">
        <span>Supports bold, italic, underline, lists, and links</span>
        <span className={cn(overLimit && "font-medium text-destructive")}>
          {plainLength} / {maxLength}
        </span>
      </div>
    </div>
  );
}
