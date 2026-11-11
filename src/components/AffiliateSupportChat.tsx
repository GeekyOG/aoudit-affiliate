import { useMemo } from "react";
import { api, API_BASE_URL } from "../lib/api";
import SupportChatWidget, { ChatTransport } from "./SupportChatWidget";

// The affiliate's chat with aoudit support (/api/affiliates/chat).

// The marketing site, for the Terms / Privacy links.
const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) || "https://aoudit.com").replace(/\/$/, "");

export default function AffiliateSupportChat() {
  const transport = useMemo<ChatTransport>(
    () => ({
      load: (after, read) => {
        const qs = new URLSearchParams();
        if (after) qs.set("after", String(after));
        if (read) qs.set("read", "1");
        return api("affiliate", `/affiliates/chat?${qs}`);
      },
      send: ({ body, attachment }) => api("affiliate", "/affiliates/chat/messages", { method: "POST", body: { body, attachment } }),
      reset: () => api("affiliate", "/affiliates/chat/reset", { method: "POST" }),
      history: () => api("affiliate", "/affiliates/chat/history"),
      historyThread: (id) => api("affiliate", `/affiliates/chat/history/${id}`),
    }),
    []
  );
  return (
    <SupportChatWidget
      transport={transport}
      apiBase={API_BASE_URL}
      greeting="Hi there! 👋 How can we help with your partnership today? Pick a topic or type your question."
      topics={["Commissions", "Payouts", "My referral link", "Something else"]}
      termsUrl={`${SITE_URL}/terms`}
      privacyUrl={`${SITE_URL}/privacy`}
    />
  );
}
