"use client";

import { EmojiPicker } from "frimousse";
import { useState } from "react";

const RECENT_KEY = "recent-emojis";
const RECENT_MAX = 16;

function readRecent(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((e): e is string => typeof e === "string")
      : [];
  } catch {
    return [];
  }
}

/**
 * The emoji picker inside the composer's 😊 popover (loaded on first open):
 * search, recently used (kept in this browser), categories and skin tone.
 * Emoji data comes from the emojibase-data package on jsDelivr and is
 * cached by the browser after the first load.
 */
export default function EmojiPanel({
  onPick,
}: {
  onPick: (emoji: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [recent, setRecent] = useState(readRecent);

  const pick = (emoji: string) => {
    const next = [emoji, ...recent.filter((e) => e !== emoji)].slice(
      0,
      RECENT_MAX,
    );
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {}
    onPick(emoji);
  };

  // frimousse's root is display: contents, so "Recently used" (our own
  // element, kept outside frimousse's tree) can sit between its search box
  // and its list: all three are laid out together, placed with `order`.
  return (
    <div className="relative flex h-90 w-[min(20rem,calc(100vw-2rem))] flex-col">
      {recent.length > 0 && !search && (
        <div className="order-2 border-b px-2 pb-2">
          <p className="px-1 pb-1 text-xs font-medium text-muted-foreground">
            Recently used
          </p>
          <div className="flex flex-wrap">
            {recent.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => pick(emoji)}
                className="flex size-9 cursor-pointer items-center justify-center rounded-md text-xl hover:bg-accent"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}
      <EmojiPicker.Root
        className="contents"
        columns={8}
        onEmojiSelect={({ emoji }) => pick(emoji)}
      >
        <EmojiPicker.Search
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search emoji"
          aria-label="Search emoji"
          className="order-1 m-2 mr-12 h-9 rounded-full border border-input bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-foreground/60"
        />
        <EmojiPicker.SkinToneSelector
          aria-label="Change skin tone"
          className="absolute top-2 right-2 flex size-9 cursor-pointer items-center justify-center rounded-full text-lg hover:bg-accent"
        />
        <EmojiPicker.Viewport className="no-scrollbar relative order-3 min-h-0 flex-1 outline-none">
          <EmojiPicker.Loading className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
            Loading…
          </EmojiPicker.Loading>
          <EmojiPicker.Empty className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
            No emoji found.
          </EmojiPicker.Empty>
          <EmojiPicker.List
            className="pb-1.5 select-none"
            components={{
              CategoryHeader: ({ category, ...props }) => (
                <div
                  {...props}
                  className="bg-popover px-3 pt-3 pb-1.5 text-xs font-medium text-muted-foreground"
                >
                  {category.label}
                </div>
              ),
              Row: ({ children, ...props }) => (
                <div {...props} className="scroll-my-1.5 px-1.5">
                  {children}
                </div>
              ),
              Emoji: ({ emoji, ...props }) => (
                <button
                  type="button"
                  {...props}
                  className="flex size-9 items-center justify-center rounded-md text-xl data-active:bg-accent"
                >
                  {emoji.emoji}
                </button>
              ),
            }}
          />
        </EmojiPicker.Viewport>
      </EmojiPicker.Root>
    </div>
  );
}
