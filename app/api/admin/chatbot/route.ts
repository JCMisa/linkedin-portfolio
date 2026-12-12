import { getChatbotLogsPage } from "@/features/admin/chatbot-queries";
import { adminListRoute } from "@/features/admin/list-route";
import { adminChatbotQuerySchema } from "@/features/admin/schemas";

export const GET = adminListRoute(adminChatbotQuerySchema, getChatbotLogsPage);
