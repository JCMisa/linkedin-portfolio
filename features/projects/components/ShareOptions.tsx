"use client";

import {
  CheckIcon,
  LinkIcon,
  MailIcon,
  MoreHorizontalIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FaLinkedin } from "react-icons/fa";
import { SiFacebook, SiTelegram, SiWhatsapp, SiX } from "react-icons/si";
import { toast } from "sonner";
import { SHARE_CHANNEL_LABELS, type ShareChannel } from "../constants";
import { useRecordShare } from "../hooks";
import { shareLinks, shareText, type LinkChannel } from "../lib/share";

const LINKS: { channel: LinkChannel; icon: ReactNode }[] = [
  {
    channel: "linkedin",
    icon: <FaLinkedin className="text-brand-linkedin" />,
  },
  {
    channel: "facebook",
    icon: <SiFacebook className="text-brand-facebook" />,
  },
  { channel: "x", icon: <SiX /> },
  {
    channel: "whatsapp",
    icon: <SiWhatsapp className="text-brand-whatsapp" />,
  },
  {
    channel: "telegram",
    icon: <SiTelegram className="text-brand-telegram" />,
  },
  { channel: "email", icon: <MailIcon /> },
];

const itemClass =
  "flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-semibold text-foreground transition-colors hover:bg-accent focus-visible:-outline-offset-2 [&>svg]:size-5 [&>svg]:shrink-0";

type Project = { id: string; title: string };

/** The share menu's list; mounted only while open, so `window` exists. */
export default function ShareOptions({
  project,
  onDone,
}: {
  project: Project;
  onDone: () => void;
}) {
  const record = useRecordShare(project.id);
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const url = `${window.location.origin}/projects/${project.id}`;
  const links = shareLinks(url, project.title);

  const done = (channel: ShareChannel) => {
    record(channel);
    onDone();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      toast.error("Couldn't copy the link.");
      return;
    }
    record("copy");
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  };

  const openShareSheet = async () => {
    try {
      await navigator.share({
        title: project.title,
        text: shareText(project.title),
        url,
      });
      done("native");
    } catch (error) {
      // AbortError = the visitor closed the share sheet; not a failure
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("Couldn't share this project.");
    }
  };

  return (
    <ul className="flex flex-col">
      <li>
        <button type="button" onClick={copy} className={itemClass}>
          {copied ? <CheckIcon className="text-success" /> : <LinkIcon />}
          <span aria-live="polite">
            {copied ? "Link copied" : SHARE_CHANNEL_LABELS.copy}
          </span>
        </button>
      </li>
      {LINKS.map(({ channel, icon }) => (
        <li key={channel}>
          <a
            href={links[channel]}
            {...(channel !== "email" && {
              target: "_blank",
              rel: "noopener noreferrer",
            })}
            onClick={() => done(channel)}
            className={itemClass}
          >
            {icon}
            {SHARE_CHANNEL_LABELS[channel]}
          </a>
        </li>
      ))}
      {"share" in navigator && (
        <li>
          <button type="button" onClick={openShareSheet} className={itemClass}>
            <MoreHorizontalIcon />
            {SHARE_CHANNEL_LABELS.native}
          </button>
        </li>
      )}
    </ul>
  );
}
