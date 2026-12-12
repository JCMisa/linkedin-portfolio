"use client";

import React, { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import type Vapi from "@vapi-ai/web";
// Lucide icons used for the UI buttons and status indicators
import {
  Bot,
  Clock,
  Loader2,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
} from "lucide-react";
// Utility to merge Tailwind classes conditionally
import { cn } from "@/lib/utils";
// Shadcn UI components
import { Button } from "@/components/ui/button";
// Joins calls the server created (no Vapi key in the browser)
import { getActiveVapi, getVapi } from "@/features/contact/lib/vapi-client";
import {
  formatCallLimit,
  VOICE_CALL_MAX_SECONDS,
  VOICE_CALL_WARN_SECONDS,
} from "@/features/contact/constants";
import Link from "next/link";
import { fetchJson, HttpError } from "@/lib/fetch-json";
import { toast } from "sonner";

// Lazy-load the review form (pulls zod + react-hook-form only after a call ends)
import type { InquiryData } from "./InquiryReview";
import { updateInquiry } from "@/features/contact/actions";
import { useRouter } from "next/navigation";
import { getActionError } from "@/lib/action-result";

const InquiryReview = dynamic(() => import("./InquiryReview"), {
  ssr: false,
});

/** Seconds -> "mm:ss" for the call timer. */
const formatTime = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

/** The subset of Vapi client messages this component handles. */
type VapiMessage = {
  type: string;
  transcriptType?: "partial" | "final";
  role?: string;
  transcript?: string;
};

// Define what information the parent component must provide
interface VoiceAgentProps {
  userName: string;
  credits: number;
}

// Enumeration of all possible visual states of this component
type AgentState =
  | "idle" // Initial state: Show "Start Conversation"
  | "connecting" // Handshaking with Vapi servers
  | "active" // Call is live
  | "listening" // AI is waiting for user to finish speaking
  | "speaking" // AI is currently generating/playing audio
  | "processing" // Call ended: Sending transcript to Gemini for extraction
  | "review"; // AI finished: Showing the user a form to edit extracted info

// Structure for the chat history passed to the Gemini API
interface Message {
  role: "user" | "assistant";
  content: string;
}

/** What POST /api/voice/call returns. */
type StartedCall = {
  id: string;
  webCallUrl: string;
  maxDurationSeconds: number;
  remaining: number;
};

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof HttpError
    ? ((error.body as { error?: string } | null)?.error ?? fallback)
    : fallback;

const plural = (n: number) => `${n} ${n === 1 ? "call" : "calls"}`;

const VoiceAgent = ({ userName, credits: initialCredits }: VoiceAgentProps) => {
  const router = useRouter();

  // Calls left; the server's number replaces it after each start
  const [credits, setCredits] = useState(initialCredits);
  // The call the server created; process-inquiry needs it to save the result
  const callIdRef = useRef<string | null>(null);
  // Show the "almost out of time" warning once per call
  const warnedRef = useRef(false);

  // --- REFS (Mutable variables that don't trigger re-renders) ---

  // Stores the latest userName to prevent "stale closures" in event listeners
  const userNameRef = useRef(userName);

  // Accumulates every "final" sentence spoken by user or AI for the final report
  const messagesRef = useRef<Message[]>([]);

  // CRITICAL: Prevents handleProcessCall from running twice if Vapi sends
  // multiple "call-end" signals simultaneously
  const isProcessingRef = useRef(false);

  // --- STATE (Variables that update the UI when changed) ---
  const [status, setStatus] = useState<AgentState>("idle");
  const [isMicOn, setIsMicOn] = useState(true);
  const [transcript, setTranscript] = useState("Ready to connect.");
  const [volumeLevel, setVolumeLevel] = useState(0); // 0.0 to 1.0, drives the orb animation

  // Time tracking for the call limit. Vapi ends the call itself at the
  // limit; this countdown only shows it and hangs up locally on time.
  const [secondsActive, setSecondsActive] = useState(0);
  const [maxDuration, setMaxDuration] = useState(VOICE_CALL_MAX_SECONDS);
  const secondsLeft = Math.max(0, maxDuration - secondsActive);

  // Stores the JSON data returned by Gemini (Name, Email, etc.)
  const [extractedData, setExtractedData] = useState<InquiryData | null>(null);

  // Sync the Ref with the Prop whenever the parent updates the userName
  useEffect(() => {
    userNameRef.current = userName;
  }, [userName]);

  // --- TIMER EFFECT ---
  // Starts an interval when the call is live; stops it when idle/finished
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (
      status === "active" ||
      status === "listening" ||
      status === "speaking"
    ) {
      interval = setInterval(() => setSecondsActive((prev) => prev + 1), 1000);
    }
    // Cleanup function: clears the interval when the component updates or unmounts
    return () => clearInterval(interval);
  }, [status]);

  // Auto-end the call at the credit-saving limit (side effects stay out of
  // the state updater above)
  const isLive =
    status === "active" || status === "listening" || status === "speaking";
  useEffect(() => {
    if (!isLive) return;
    if (secondsLeft === 0) {
      getActiveVapi()?.stop();
      toast.info("Time's up. Saving your conversation…");
    } else if (secondsLeft <= VOICE_CALL_WARN_SECONDS && !warnedRef.current) {
      warnedRef.current = true;
      toast.warning(`${secondsLeft} seconds left. JCM will wrap up soon.`);
    }
  }, [isLive, secondsLeft]);

  // Latest handleProcessCall for the Vapi listeners registered on first start
  const processCallRef = useRef<() => void>(() => {});
  const listenersBoundRef = useRef(false);

  const bindVapiListeners = (vapi: Vapi) => {
    if (listenersBoundRef.current) return;
    listenersBoundRef.current = true;

    // Fired when the voice connection is successful
    const onCallStart = () => {
      setStatus("active");
      setTranscript(`Hello ${userNameRef.current}! How can I help?`);
      messagesRef.current = []; // Clear history for the new session
      setSecondsActive(0); // Reset timer
      isProcessingRef.current = false; // Unlock the processing gate
    };

    // Fired when call is hung up or disconnected
    const onCallEnd = () => {
      processCallRef.current(); // Move to Gemini extraction phase
    };

    // Visual state updates based on who is talking
    const onSpeechStart = () => setStatus("listening");
    const onSpeechEnd = () => setStatus("speaking");

    // Fired whenever words are transcribed
    const onMessage = (message: VapiMessage) => {
      if (message.type === "transcript") {
        // Update the live text on screen (includes partial sentences)
        setTranscript(message.transcript ?? "");

        // Only save "final" (complete) sentences to the history ref
        if (message.transcriptType === "final") {
          const roleType = message.role === "user" ? "user" : "assistant";

          const newMessage: Message = {
            role: roleType,
            content: message.transcript ?? "",
          };

          messagesRef.current.push(newMessage);
          // If the user spoke, we expect the AI to respond next
          if (message.role === "user") setStatus("speaking");
        }
      }
    };

    // Captures raw audio volume for the pulsing orb effect
    const onVolumeLevel = (volume: number) => setVolumeLevel(volume);

    const onError = (error: unknown) => {
      const event = (error ?? {}) as {
        type?: unknown;
        error?: { errorMsg?: unknown; message?: unknown };
      };
      const type = typeof event.type === "string" ? event.type : "unknown";
      const detail = String(
        event.error?.errorMsg ?? event.error?.message ?? "",
      );

      // Vapi hanging up (time limit or JCM's closing line) closes the call
      // room, which Daily reports as an "ejection" error. That's a normal
      // end: "call-end" follows and saves the conversation.
      if (type === "daily-error" && /meeting has ended|eject/i.test(detail)) {
        return;
      }

      // Only a connection error ends the call. Others (noise cancellation,
      // recording) are side features, so the call keeps going.
      if (type !== "daily-error") {
        console.warn(`Vapi ${type}: ${detail}`);
        return;
      }

      console.error(`Vapi connection error: ${detail || "unknown"}`);
      // Saving already started: let it finish instead of resetting the screen
      if (isProcessingRef.current) return;
      setStatus("idle");
      toast.error("The call was disconnected. Please try again.");
    };

    vapi.on("call-start", onCallStart);
    vapi.on("call-end", onCallEnd);
    vapi.on("speech-start", onSpeechStart);
    vapi.on("speech-end", onSpeechEnd);
    vapi.on("message", onMessage);
    vapi.on("volume-level", onVolumeLevel);
    vapi.on("error", onError);
  };

  // Cleanup: stop active call and remove listeners when leaving the page
  useEffect(() => {
    return () => {
      const active = getActiveVapi();
      if (active) {
        active.stop();
        active.removeAllListeners();
      }
      listenersBoundRef.current = false;
    };
  }, []);

  // --- UI ACTIONS ---

  // Mic check first (free), then the server spends a credit and creates the
  // call, then the browser joins it
  const startCall = async () => {
    if (credits <= 0) {
      toast.error("You've used all your calls.");
      return;
    }

    isProcessingRef.current = false; // Reset lock
    warnedRef.current = false;
    callIdRef.current = null;
    setStatus("connecting");
    setTranscript("Checking your microphone…");

    // A denied or missing mic must not cost a call
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
    } catch {
      setStatus("idle");
      toast.error(
        "Microphone access is needed to talk to the assistant. Please allow it and try again.",
      );
      return;
    }

    setTranscript("Connecting to JCM…");
    let vapi: Vapi;
    let call: StartedCall;
    try {
      [vapi, call] = await Promise.all([
        getVapi(),
        fetchJson<StartedCall>("/api/voice/call", {
          method: "POST",
          timeoutMs: 20_000,
        }),
      ]);
      bindVapiListeners(vapi);
    } catch (error) {
      console.error("Failed to create call", error);
      if (error instanceof HttpError && error.status === 403) setCredits(0);
      toast.error(
        errorMessage(error, "Couldn't start the call. Please try again."),
      );
      setStatus("idle");
      return;
    }

    callIdRef.current = call.id;
    setCredits(call.remaining);
    setMaxDuration(call.maxDurationSeconds);
    try {
      await vapi.reconnect({ id: call.id, webCallUrl: call.webCallUrl });
    } catch (e) {
      console.error("Failed to join call", e);
      toast.error(
        "Couldn't connect to the call. If this keeps happening, message John.",
      );
      setStatus("idle");
    }
  };

  // User manually clicks "End Call"
  const endCall = () => {
    getActiveVapi()?.stop();
  };

  // The bridge between Voice Interaction and Database Storage
  const handleProcessCall = async () => {
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;

    setStatus("processing");

    const callId = callIdRef.current;
    if (!callId || messagesRef.current.length === 0) {
      setStatus("idle");
      return;
    }

    try {
      // The server identifies the user from the session and checks that
      // this call was started for them
      const data = await fetchJson<InquiryData>("/api/process-inquiry", {
        json: { callId, messages: messagesRef.current },
      });

      callIdRef.current = null;
      setExtractedData(data);
      setStatus("review");
      toast.success("Summary ready. Check it before sending.");
    } catch (error: unknown) {
      console.error(error);
      setStatus("idle");
      // 403 = this call can't be saved (already saved or not yours)
      if (error instanceof HttpError && error.status === 403) {
        callIdRef.current = null;
        toast.error(errorMessage(error, "This call can't be saved."));
        return;
      }
      // Anything else: the transcript is still here, so offer a retry
      toast.error(
        errorMessage(error, "An error occurred processing the call."),
        {
          duration: 15_000,
          action: {
            label: "Try again",
            onClick: () => {
              isProcessingRef.current = false;
              processCallRef.current();
            },
          },
        },
      );
    }
  };

  // Called when user clicks "Confirm & Send" in the Review form
  const handleUpdateAndSave = async (updatedData: InquiryData) => {
    try {
      // Calls a Server Action to save/update the record in NeonDB using Drizzle
      const result = await updateInquiry({
        id: updatedData.id ?? "",
        visitorName: updatedData.visitorName,
        email: updatedData.email,
        phoneNumber: updatedData.phoneNumber,
        purpose: updatedData.purpose,
        summary: updatedData.summary,
      });
      const error = getActionError(result);

      if (!error) {
        toast.success("Sent to John.");
        setStatus("idle");
        // Redirect back to the main contact page after success
        setTimeout(() => router.push("/contact"), 1000);
      } else {
        toast.error(error);
      }
    } catch (error) {
      console.error("Failed to update", error);
      toast.error("Couldn't save your changes. Please try again.");
    }
  };

  const toggleMic = () => {
    const newState = !isMicOn;
    setIsMicOn(newState);
    getActiveVapi()?.setMuted(!newState); // Tells Vapi to stop listening to the user's mic
  };

  useEffect(() => {
    processCallRef.current = handleProcessCall;
  });

  // --- CONDITIONAL RENDER 1: THE REVIEW FORM ---
  // If we have AI-extracted data, replace the call UI with the form
  if (status === "review" && extractedData) {
    return (
      <InquiryReview
        data={extractedData}
        onCancel={() => setStatus("idle")}
        onSave={handleUpdateAndSave}
      />
    );
  }

  // --- CONDITIONAL RENDER 2: THE CALL ---
  const connecting = status === "connecting";
  const statusLabel =
    status === "processing"
      ? "Saving your call…"
      : connecting
        ? "Connecting…"
        : status === "listening"
          ? "Listening"
          : status === "speaking"
            ? "Speaking"
            : isLive
              ? "Connected"
              : "Ready when you are";

  // Countdown ring around the orb: full at the start, empty at the limit
  const RING = 2 * Math.PI * 92;
  const ringOffset = isLive ? RING * (1 - secondsLeft / maxDuration) : 0;
  const warning = isLive && secondsLeft <= VOICE_CALL_WARN_SECONDS;
  const orbScale =
    status === "listening"
      ? 1 + volumeLevel * 0.25
      : status === "speaking"
        ? 1.03 + volumeLevel * 0.12
        : 1;

  return (
    <section
      aria-label="Voice call with JCM Assistant"
      className="flex flex-col overflow-hidden rounded-lg bg-card"
    >
      {/* Who is on the call, its state and the time left */}
      <header className="flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Bot className="size-5" aria-hidden />
            <span
              className={cn(
                "absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-card",
                isLive ? "bg-success" : "bg-muted-foreground",
              )}
              aria-hidden
            />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">JCM Assistant</p>
            <p
              className="flex items-center gap-1.5 truncate text-xs text-muted-foreground"
              aria-live="polite"
            >
              {(connecting || status === "processing") && (
                <Loader2 className="size-3 animate-spin" aria-hidden />
              )}
              {statusLabel}
            </p>
          </div>
        </div>

        <div
          role="timer"
          aria-label={
            isLive
              ? `${formatTime(secondsLeft)} left in this call`
              : `Calls last up to ${formatCallLimit(maxDuration)}`
          }
          className={cn(
            "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tabular-nums transition-colors",
            warning
              ? "border-destructive/40 bg-destructive/10 text-destructive motion-safe:animate-pulse"
              : "text-muted-foreground",
          )}
        >
          <Clock className="size-3.5" aria-hidden />
          {isLive ? `${formatTime(secondsLeft)} left` : formatTime(maxDuration)}
        </div>
        {/* Screen readers hear the warning once, not every second */}
        <p className="sr-only" aria-live="assertive">
          {warning && secondsLeft > 0
            ? `Less than ${VOICE_CALL_WARN_SECONDS} seconds left in the call.`
            : ""}
        </p>
      </header>

      {/* Stage */}
      <div
        className="relative flex min-h-96 flex-col items-center justify-center gap-8 px-4 py-10 sm:min-h-112"
        style={{
          backgroundImage:
            "radial-gradient(55% 55% at 50% 38%, color-mix(in oklch, var(--primary) 14%, transparent), transparent)",
        }}
      >
        {status === "processing" && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-card/90 p-6 text-center backdrop-blur-sm">
            <Loader2
              className="size-10 animate-spin text-primary"
              aria-hidden
            />
            <p className="text-base font-semibold">Saving your call</p>
            <p className="max-w-xs text-sm text-muted-foreground">
              JCM is turning the conversation into a short summary for you to
              check.
            </p>
          </div>
        )}

        {/* Orb with the countdown ring */}
        <div
          className="relative flex size-48 items-center justify-center transition-transform duration-150"
          style={{ transform: `scale(${orbScale})` }}
        >
          <svg
            viewBox="0 0 200 200"
            className="absolute inset-0 size-full -rotate-90"
            aria-hidden
          >
            <circle
              cx="100"
              cy="100"
              r="92"
              fill="none"
              strokeWidth="6"
              className="stroke-border"
            />
            <circle
              cx="100"
              cy="100"
              r="92"
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={RING}
              strokeDashoffset={ringOffset}
              className={cn(
                "transition-[stroke-dashoffset] duration-1000 ease-linear",
                warning ? "stroke-destructive" : "stroke-primary",
                !isLive && "opacity-40",
              )}
            />
          </svg>
          <span
            className={cn(
              "flex size-36 items-center justify-center rounded-full transition-colors",
              isLive
                ? "bg-primary text-primary-foreground"
                : "bg-primary-soft text-primary",
            )}
          >
            {isLive ? (
              <span className="flex h-12 items-center gap-1" aria-hidden>
                {[45, 80, 100, 70, 90, 55, 75].map((height, i) => (
                  <span
                    key={i}
                    className={cn(
                      "w-1.5 rounded-full bg-primary-foreground",
                      status === "speaking" && "voice-bar",
                    )}
                    style={{
                      height: status === "speaking" ? `${height}%` : "18%",
                      animationDelay: `${i * 0.1}s`,
                    }}
                  />
                ))}
              </span>
            ) : connecting ? (
              <Loader2 className="size-12 animate-spin" aria-hidden />
            ) : (
              <Phone className="size-12" aria-hidden />
            )}
          </span>
        </div>

        {status === "idle" ? (
          credits > 0 ? (
            <div className="flex flex-col items-center gap-3 text-center">
              <Button onClick={startCall} size="lg" className="h-12 px-8">
                <Mic />
                Start conversation
              </Button>
              <p className="text-sm text-muted-foreground">
                {plural(credits)} left · up to {formatCallLimit(maxDuration)}{" "}
                each
              </p>
            </div>
          ) : (
            <div className="max-w-xs space-y-3 text-center">
              <p className="font-semibold">You&apos;ve used all your calls</p>
              <p className="text-sm text-muted-foreground">
                Need more? Send John a message and he can add calls to your
                account.
              </p>
              <Button asChild variant="outline">
                <Link href="/contact">Message John</Link>
              </Button>
            </div>
          )
        ) : (
          /* Live captions */
          <p
            className={cn(
              "min-h-14 w-full max-w-xl text-center text-lg leading-relaxed font-medium text-balance sm:text-xl",
              status === "listening" && "text-muted-foreground",
            )}
          >
            {transcript}
          </p>
        )}
      </div>

      {/* Controls while connecting or on a call */}
      {(isLive || connecting) && (
        <div className="flex items-center justify-center gap-3 border-t px-4 py-4">
          {isLive && (
            <Button
              variant="secondary"
              size="icon-lg"
              onClick={toggleMic}
              aria-label={isMicOn ? "Mute microphone" : "Unmute microphone"}
              aria-pressed={!isMicOn}
              className={cn(
                "size-12",
                !isMicOn &&
                  "border-destructive/40 bg-destructive/10 text-destructive",
              )}
            >
              {isMicOn ? <Mic /> : <MicOff />}
            </Button>
          )}
          <Button variant="destructive" onClick={endCall} className="h-12 px-6">
            <PhoneOff />
            End call
          </Button>
        </div>
      )}
    </section>
  );
};

export default VoiceAgent;
