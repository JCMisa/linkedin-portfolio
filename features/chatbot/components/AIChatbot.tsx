"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useUser } from "@clerk/nextjs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { SignInLink } from "@/features/auth/components/SignInLink";

const SignedInChatbot = dynamic(() => import("./SignedInChatbot"), {
  ssr: false,
});

function BotAvatarImage({ signedIn }: { signedIn: boolean }) {
  return (
    <Image
      src="/machine.webp"
      alt=""
      width={50}
      height={50}
      // Animated WebP: the optimizer would freeze it, so serve as-is
      unoptimized
      loading="lazy"
      className={
        signedIn ? "image-pixelated" : "image-pixelated opacity-50 grayscale"
      }
      style={{ maxWidth: "100%", height: "auto" }}
    />
  );
}

const AIChatbot = () => {
  const { user } = useUser();
  const [opened, setOpened] = useState(false);

  if (!user) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          {/* Signed out: the robot links to sign-in instead of doing nothing */}
          <SignInLink
            aria-label="Sign in to chat with JCM AI"
            className="block rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <BotAvatarImage signedIn={false} />
          </SignInLink>
        </TooltipTrigger>
        <TooltipContent side="left" className="border bg-card text-foreground">
          <p>Sign in to unlock JCM AI</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  const triggerButton = (
    <button
      type="button"
      aria-label="Chat with JCM AI"
      onClick={() => setOpened(true)}
      className="block cursor-pointer rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <BotAvatarImage signedIn />
    </button>
  );

  if (!opened) return triggerButton;

  return (
    <SignedInChatbot
      key={user.id}
      userImageUrl={user.imageUrl}
      trigger={triggerButton}
    />
  );
};

export default AIChatbot;
