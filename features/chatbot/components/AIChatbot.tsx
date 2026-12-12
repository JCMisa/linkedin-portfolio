"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useUser } from "@clerk/nextjs";
import { useQueryClient } from "@tanstack/react-query";
import { RotateCcwIcon, SendIcon, SparklesIcon } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { SignInLink } from "@/features/auth/components/SignInLink";
import { chatKeys } from "../hooks";
import {
  CHAT_MAX_ASSISTANT_MESSAGE_LENGTH,
  CHAT_MAX_HISTORY,
  CHAT_MAX_MESSAGE_LENGTH,
  CHAT_SUGGESTED_QUESTIONS,
} from "../constants";

const BotMarkdown = dynamic(() => import("./BotMarkdown"), {
  loading: () => (
    <span className="text-xs text-muted-foreground">Formatting…</span>
  ),
});

type Message = {
  id: string;
  sender: "user" | "bot";
  text: string;
  isError?: boolean;
};

type QuotaStatus = {
  remaining: number | null;
  dailyLimit: number | null;
  globalExhausted: boolean;
  isOwner: boolean;
};

type RateLimitState = {
  blocked: boolean;
  retryAfter: number;
};

type ChatErrorBody = {
  error?: string;
  response?: string;
  retryAfterSeconds?: number;
  code?: "user_limit" | "global_limit" | "upstream_quota";
  globalExhausted?: boolean;
  remaining?: number | null;
};

const STREAM_TIMEOUT_MS = 35_000;

function useIsMobile(breakpoint = 768) {
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [breakpoint]);

  return mobile;
}

function formatQuotaLabel(quota: QuotaStatus | null, loading: boolean): string {
  if (!quota) {
    return loading ? "Checking allowance…" : "Ask about John Carlo";
  }
  if (quota.isOwner) return "Unlimited (owner)";
  if (quota.globalExhausted) return "Resting until tomorrow";
  if (quota.remaining !== null) {
    const noun = quota.remaining === 1 ? "question" : "questions";
    return `${quota.remaining} ${noun} left today`;
  }
  return "Ask about John Carlo";
}

function buildChatHistory(messages: Message[]) {
  return messages
    .filter((m) => !m.isError && m.text.trim().length > 0)
    .slice(-CHAT_MAX_HISTORY)
    .map((m) => ({
      role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
      content: m.text.slice(
        0,
        m.sender === "user"
          ? CHAT_MAX_MESSAGE_LENGTH
          : CHAT_MAX_ASSISTANT_MESSAGE_LENGTH,
      ),
    }));
}

function parseRemainingHeader(res: Response): number | null {
  const raw = res.headers.get("X-Chat-Remaining");
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function resolveChatError(
  status: number,
  body: ChatErrorBody | null,
  onPatchQuota: (patch: Partial<QuotaStatus>) => void,
  onRateLimit: (state: RateLimitState) => void,
): string {
  if (status === 429) {
    if (typeof body?.remaining === "number") {
      onPatchQuota({ remaining: body.remaining });
    }
    if (
      body?.code === "global_limit" ||
      body?.code === "upstream_quota" ||
      body?.globalExhausted
    ) {
      onPatchQuota({ globalExhausted: true });
      return (
        body?.response ??
        body?.error ??
        "JCM AI is resting until tomorrow. Please try again later."
      );
    }
    if (body?.code === "user_limit") {
      onPatchQuota({ remaining: 0 });
      return (
        body?.response ??
        body?.error ??
        "You have reached today's question limit. Please try again tomorrow."
      );
    }
    const retry = body?.retryAfterSeconds ?? 60;
    onRateLimit({ blocked: true, retryAfter: retry });
    return (
      body?.response ??
      `Too many questions. Please wait ${retry}s before asking again.`
    );
  }

  if (status === 401) return "You must be signed in to chat.";
  return (
    body?.response ?? body?.error ?? "Something went wrong. Please try again."
  );
}

async function readTextStream(
  body: ReadableStream<Uint8Array>,
  onChunk: (fullText: string) => void,
): Promise<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let fullText = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    const text = decoder.decode(value, { stream: true });
    if (text) {
      fullText += text;
      onChunk(fullText);
    }
  }

  const tail = decoder.decode();
  if (tail) {
    fullText += tail;
    onChunk(fullText);
  }
  return fullText;
}

function useQuotaStatus() {
  const [quota, setQuota] = useState<QuotaStatus | null>(null);
  const [quotaLoading, setQuotaLoading] = useState(false);
  const quotaAbortRef = useRef<AbortController | null>(null);

  useEffect(() => () => quotaAbortRef.current?.abort(), []);

  const refreshQuota = () => {
    quotaAbortRef.current?.abort();
    const controller = new AbortController();
    quotaAbortRef.current = controller;
    setQuotaLoading(true);

    fetch("/api/chat", { cache: "no-store", signal: controller.signal })
      .then(async (res) =>
        res.ok ? ((await res.json()) as QuotaStatus) : null,
      )
      .then((data) => {
        if (data && !controller.signal.aborted) setQuota(data);
      })
      .catch(() => {
        // Ignore abort/network errors when opening; POST still enforces quota.
      })
      .finally(() => {
        if (!controller.signal.aborted) setQuotaLoading(false);
      });
  };

  const patchQuota = (patch: Partial<QuotaStatus>) => {
    setQuota((prev) =>
      prev
        ? { ...prev, ...patch }
        : {
            remaining: patch.remaining ?? null,
            dailyLimit: patch.dailyLimit ?? null,
            globalExhausted: patch.globalExhausted ?? false,
            isOwner: patch.isOwner ?? false,
          },
    );
  };

  return { quota, quotaLoading, refreshQuota, patchQuota };
}

function ChatTrigger({ signedIn }: { signedIn: boolean }) {
  if (!signedIn) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          {/* Signed out: the robot links to sign-in instead of doing nothing */}
          <SignInLink
            aria-label="Sign in to chat with JCM AI"
            className="block rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Image
              src="/machine.webp"
              alt=""
              width={50}
              height={50}
              // Animated WebP: the optimizer would freeze it, so serve as-is
              unoptimized
              loading="eager"
              className="image-pixelated opacity-50 grayscale"
              style={{ maxWidth: "100%", height: "auto" }}
            />
          </SignInLink>
        </TooltipTrigger>
        <TooltipContent side="left" className="border bg-card text-foreground">
          <p>Sign in to unlock JCM AI</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Image
      src="/machine.webp"
      alt=""
      width={50}
      height={50}
      unoptimized
      loading="eager"
      className="image-pixelated"
      style={{ maxWidth: "100%", height: "auto" }}
    />
  );
}

function ChatHeader({
  quotaLabel,
  hasMessages,
  hasCloseButton,
  onReset,
}: {
  quotaLabel: string;
  hasMessages: boolean;
  hasCloseButton: boolean;
  onReset: () => void;
}) {
  return (
    <div
      className={`flex shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-4 py-3 ${
        hasCloseButton ? "pr-12" : ""
      }`}
    >
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-foreground">JCM AI</h3>
        <p className="truncate text-xs text-muted-foreground">{quotaLabel}</p>
      </div>
      {hasMessages && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onReset}
          className="h-7 shrink-0 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="New chat"
        >
          <RotateCcwIcon className="h-3.5 w-3.5" />
          <span>New chat</span>
        </Button>
      )}
    </div>
  );
}

function ChatEmptyState({
  disabled,
  onSelectSuggestion,
}: {
  disabled: boolean;
  onSelectSuggestion: (question: string) => void;
}) {
  return (
    <div className="flex flex-col items-center gap-4 pt-6 text-center">
      <div className="space-y-1 px-2">
        <p className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
          <SparklesIcon className="h-4 w-4 text-primary" />
          <span>Hi! Ask me about John Carlo</span>
        </p>
        <p className="text-xs text-muted-foreground">
          Projects, skills, experience, certificates, or how to get in touch.
        </p>
      </div>
      <div className="flex w-full flex-col gap-2">
        {CHAT_SUGGESTED_QUESTIONS.map((question) => (
          <button
            key={question}
            type="button"
            disabled={disabled}
            onClick={() => onSelectSuggestion(question)}
            className="w-full cursor-pointer rounded-xl border border-border bg-muted/50 px-3 py-2 text-left text-xs text-foreground transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            {question}
          </button>
        ))}
      </div>
    </div>
  );
}

function ChatMessageList({
  messages,
  loading,
  inputLocked,
  userImageUrl,
  scrollRef,
  onSelectSuggestion,
}: {
  messages: Message[];
  loading: boolean;
  inputLocked: boolean;
  userImageUrl?: string;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  onSelectSuggestion: (question: string) => void;
}) {
  const waitingForFirstChunk =
    loading && messages[messages.length - 1]?.sender !== "bot";

  const userAvatar = (
    <Avatar className="h-6 w-6 shrink-0">
      <AvatarImage src={userImageUrl} />
      <AvatarFallback className="text-[10px]">U</AvatarFallback>
    </Avatar>
  );
  const botAvatar = (
    <Avatar className="h-6 w-6 shrink-0">
      <AvatarImage src="/logo.svg" />
      <AvatarFallback className="bg-primary text-[10px] text-primary-foreground">
        B
      </AvatarFallback>
    </Avatar>
  );

  return (
    <div
      role="log"
      aria-label="Conversation"
      className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3"
    >
      {messages.length === 0 && (
        <ChatEmptyState
          disabled={inputLocked}
          onSelectSuggestion={onSelectSuggestion}
        />
      )}

      {messages.map((msg) => (
        <div
          key={msg.id}
          className={`flex gap-2 ${
            msg.sender === "user" ? "justify-end" : "justify-start"
          }`}
        >
          {msg.sender === "bot" && botAvatar}
          <div
            className={`max-w-[82%] min-w-0 rounded-2xl px-3 py-2 text-sm wrap-break-word ${
              msg.sender === "user"
                ? "bg-primary text-primary-foreground"
                : msg.isError
                  ? "border border-destructive/30 bg-muted text-foreground"
                  : "bg-muted text-foreground"
            }`}
          >
            {msg.sender === "bot" ? <BotMarkdown text={msg.text} /> : msg.text}
          </div>
          {msg.sender === "user" && userAvatar}
        </div>
      ))}

      {waitingForFirstChunk && (
        <div className="flex justify-start gap-2">
          {botAvatar}
          <div className="rounded-2xl bg-muted px-3 py-2 text-sm text-muted-foreground">
            <span className="inline-flex items-center space-x-1">
              <span className="h-2 w-2 animate-bounce rounded-full bg-current" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-current [animation-delay:0.2s]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-current [animation-delay:0.4s]" />
            </span>
          </div>
        </div>
      )}
      <div ref={scrollRef} />
    </div>
  );
}

function ChatComposer({
  input,
  placeholder,
  disabled,
  canSend,
  inputRef,
  onChange,
  onSubmit,
}: {
  input: string;
  placeholder: string;
  disabled: boolean;
  canSend: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onChange: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="flex shrink-0 items-center gap-2 border-t border-border bg-card px-4 py-3"
    >
      <Input
        ref={inputRef}
        value={input}
        maxLength={CHAT_MAX_MESSAGE_LENGTH}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        aria-label="Ask JCM AI a question"
        className="rounded-lg border-input bg-background text-foreground placeholder:text-xs focus-visible:ring-2 focus-visible:ring-ring"
      />
      <Button
        type="submit"
        size="icon"
        disabled={disabled || !canSend}
        aria-label="Send message"
        className="shrink-0 rounded-full focus-visible:ring-2 focus-visible:ring-ring"
      >
        <SendIcon className="h-4 w-4 text-primary-foreground" />
      </Button>
    </form>
  );
}

function SignedInChatbot({ userImageUrl }: { userImageUrl?: string }) {
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [liveStatus, setLiveStatus] = useState("");
  const [rateLimit, setRateLimit] = useState<RateLimitState>({
    blocked: false,
    retryAfter: 0,
  });

  const { quota, quotaLoading, refreshQuota, patchQuota } = useQuotaStatus();
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (!rateLimit.blocked) return;
    const t = setInterval(() => {
      setRateLimit((v) =>
        v.retryAfter <= 1
          ? { blocked: false, retryAfter: 0 }
          : { ...v, retryAfter: v.retryAfter - 1 },
      );
    }, 1000);
    return () => clearInterval(t);
  }, [rateLimit.blocked]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) refreshQuota();
  };

  const dailyExhausted = Boolean(
    quota?.globalExhausted ||
    (quota && !quota.isOwner && quota.remaining === 0),
  );
  const inputLocked = loading || rateLimit.blocked || dailyExhausted;

  const placeholder = quota?.globalExhausted
    ? "JCM AI is resting until tomorrow"
    : quota && !quota.isOwner && quota.remaining === 0
      ? "Daily limit reached — resets tomorrow"
      : rateLimit.blocked
        ? `Retry in ${rateLimit.retryAfter}s`
        : "What do you want to know?";

  const resetChat = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages([]);
    setLoading(false);
    setLiveStatus("Started a new chat.");
    inputRef.current?.focus();
  };

  const sendMessage = async (overrideText?: string) => {
    const trimmed = (overrideText ?? input).trim();
    if (!trimmed || inputLocked) return;

    const history = buildChatHistory(messages);
    const userMsg: Message = {
      id: crypto.randomUUID(),
      sender: "user",
      text: trimmed,
    };

    setMessages((m) => [...m, userMsg]);
    if (!overrideText) setInput("");
    setLoading(true);
    setLiveStatus("JCM AI is thinking…");

    const controller = new AbortController();
    abortRef.current = controller;
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, STREAM_TIMEOUT_MS);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, messages: history }),
        signal: controller.signal,
      });

      const remaining = parseRemainingHeader(res);
      if (remaining !== null) {
        patchQuota({ remaining });
      }

      if (!res.ok) {
        const body = (await res
          .json()
          .catch(() => null)) as ChatErrorBody | null;
        const msg = resolveChatError(
          res.status,
          body,
          patchQuota,
          setRateLimit,
        );
        toast.error(msg);
        setLiveStatus(msg);
        setMessages((m) => [
          ...m,
          { id: crypto.randomUUID(), sender: "bot", text: msg, isError: true },
        ]);
        return;
      }

      clearTimeout(timeoutId);
      if (!res.body) {
        throw new Error("Empty response stream.");
      }

      const botId = crypto.randomUUID();
      const upsertBot = (text: string) => {
        setMessages((prev) => {
          const idx = prev.findIndex((m) => m.id === botId);
          if (idx === -1) {
            return [...prev, { id: botId, sender: "bot", text }];
          }
          const next = [...prev];
          next[idx] = { ...next[idx], text };
          return next;
        });
      };

      const fullText = await readTextStream(res.body, upsertBot);
      if (!fullText.trim()) {
        upsertBot("Sorry, I couldn't generate a response. Please try again.");
      }
      setLiveStatus("Response received.");
    } catch (err: unknown) {
      if (controller.signal.aborted && !timedOut) return;
      const msg = timedOut
        ? "Request timed out. Please try again."
        : err instanceof Error && err.message
          ? err.message
          : "Something went wrong. Please try again.";
      toast.error(msg);
      setLiveStatus(msg);
      setMessages((m) => [
        ...m,
        { id: crypto.randomUUID(), sender: "bot", text: msg, isError: true },
      ]);
    } finally {
      clearTimeout(timeoutId);
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setLoading(false);
      void queryClient.invalidateQueries({ queryKey: chatKeys.all });
    }
  };

  const quotaLabel = formatQuotaLabel(quota, quotaLoading);
  const triggerButton = (
    <button
      type="button"
      aria-label="Chat with JCM AI"
      className="block cursor-pointer rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <ChatTrigger signedIn />
    </button>
  );

  const chatBody = (
    <>
      <ChatHeader
        quotaLabel={quotaLabel}
        hasMessages={messages.length > 0}
        hasCloseButton={isMobile}
        onReset={resetChat}
      />
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {liveStatus}
      </div>
      <ChatMessageList
        messages={messages}
        loading={loading}
        inputLocked={inputLocked}
        userImageUrl={userImageUrl}
        scrollRef={scrollRef}
        onSelectSuggestion={(q) => void sendMessage(q)}
      />
      <ChatComposer
        input={input}
        placeholder={placeholder}
        disabled={inputLocked}
        canSend={input.trim().length > 0}
        inputRef={inputRef}
        onChange={setInput}
        onSubmit={() => void sendMessage()}
      />
    </>
  );

  return isMobile ? (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{triggerButton}</DialogTrigger>
      <DialogContent className="flex h-dvh max-h-none w-screen max-w-none flex-col gap-0 rounded-none border-0 bg-card p-0 text-foreground">
        <DialogHeader className="sr-only">
          <DialogTitle>JCM AI</DialogTitle>
          <DialogDescription>
            Ask questions about John Carlo&apos;s portfolio
          </DialogDescription>
        </DialogHeader>
        {chatBody}
      </DialogContent>
    </Dialog>
  ) : (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
      <PopoverContent
        align="end"
        side="left"
        sideOffset={8}
        className="flex h-[min(37.5rem,calc(100dvh-2rem))] w-[min(24rem,calc(100vw-5rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl"
      >
        {chatBody}
      </PopoverContent>
    </Popover>
  );
}

const AIChatbot = () => {
  const { user } = useUser();
  if (!user) return <ChatTrigger signedIn={false} />;
  return <SignedInChatbot key={user.id} userImageUrl={user.imageUrl} />;
};

export default AIChatbot;
