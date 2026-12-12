import {
  BotIcon,
  MailIcon,
  MessageCircleIcon,
  ReplyIcon,
  SendIcon,
  StarIcon,
  ThumbsUpIcon,
  UserPlusIcon,
  type LucideIcon,
} from "lucide-react";
import type { ActivityKind } from "./constants";

/** The small badge on an activity row's avatar (client-safe). */
export const ACTIVITY_ICONS: Record<ActivityKind, LucideIcon> = {
  member: UserPlusIcon,
  reaction: ThumbsUpIcon,
  comment: MessageCircleIcon,
  reply: ReplyIcon,
  share: SendIcon,
  message: MailIcon,
  voice: BotIcon,
  feedback: StarIcon,
};
