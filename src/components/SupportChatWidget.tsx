import React, { ChangeEvent, FormEvent, KeyboardEvent, useCallback, useEffect, useId, useRef, useState } from "react";

// aoudit support chat: a floating launcher and chat panel, talking to the
// aoudit team (aoudit-be/src/services/supportChat.js).
//
// THE SAME FILE lives in three apps — keep them identical:
//   aoudit/src/components/support/SupportChatWidget.tsx      (business app)
//   affiliates/src/components/SupportChatWidget.tsx          (affiliate portal)
//   aoudit-web/components/SupportChatWidget.tsx              (marketing site)
// (The marketing site's copy also starts with "use client".)
// Each app supplies its own ChatTransport. No icon library or other
// dependency, so it drops into any of them.
//
// No socket server: the panel polls every few seconds while open, slowly
// while closed (for the unread badge), and not at all while the tab is hidden.

// ─── Types ──────────────────────────────────────────────────────────────────

export interface ChatAttachment {
  name: string;
  type: string;
  size: number;
  url: string; // relative to the API base
}
export interface ChatMessage {
  id: number;
  sender: "user" | "admin";
  adminName: string | null;
  body: string | null;
  attachment: ChatAttachment | null;
  createdAt: string;
}
export interface ChatThread {
  conversation: { id: number; status: "open" | "closed"; unread: number } | null;
  messages: ChatMessage[];
}
export interface ChatHistoryItem {
  id: number;
  startedAt: string;
  lastMessageAt: string;
  preview: string | null;
  current: boolean;
}
export interface OutgoingFile {
  name: string;
  type: string;
  data: string; // data: URL
}
export interface SendInput {
  body: string;
  attachment?: OutgoingFile;
  // Only for a visitor's first message (askDetails).
  name?: string;
  email?: string;
}
export interface ChatTransport {
  load: (after: number | null, read: boolean) => Promise<ChatThread>;
  send: (input: SendInput) => Promise<{ message: ChatMessage }>;
  reset: () => Promise<unknown>;
  history: () => Promise<{ conversations: ChatHistoryItem[] }>;
  historyThread: (id: number) => Promise<{ messages: ChatMessage[] }>;
  // False until a visitor has given their name and email (askDetails).
  hasIdentity?: () => boolean;
}

export interface SupportChatWidgetProps {
  transport: ChatTransport;
  apiBase: string;
  greeting: string;
  topics: string[];
  termsUrl: string;
  privacyUrl: string;
  // Website visitors: ask for name and email with the first message.
  askDetails?: boolean;
}

// ─── Constants ──────────────────────────────────────────────────────────────

const OPEN_POLL_MS = 3000;
const CLOSED_POLL_MS = 30000;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
// Matches the API's list (services/supportChat.js FILE_TYPES).
const FILE_ACCEPT = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];
// Some systems report CSVs etc. without a type; go by extension then.
const TYPE_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
  txt: "text/plain",
  csv: "text/csv",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

// ─── Helpers ────────────────────────────────────────────────────────────────

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }).toLowerCase();
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const fileSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

function mergeMessages(prev: ChatMessage[], incoming: ChatMessage[]) {
  if (!incoming.length) return prev;
  const seen = new Set(prev.map((m) => m.id));
  return [...prev, ...incoming.filter((m) => !seen.has(m.id))].sort((a, b) => a.id - b.id);
}

const readFile = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Couldn't read that file."));
    reader.readAsDataURL(file);
  });

// ─── Icons (inline, so there's no icon dependency) ──────────────────────────

const Svg = ({ children, size = 20 }: { children: React.ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);
const ResetIcon = () => (
  <Svg>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </Svg>
);
const HistoryIcon = () => (
  <Svg>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Svg>
);
const CloseIcon = ({ size = 20 }: { size?: number }) => (
  <Svg size={size}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Svg>
);
const BackIcon = () => (
  <Svg size={16}>
    <path d="m15 18-6-6 6-6" />
  </Svg>
);
const ClipIcon = () => (
  <Svg>
    <path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" />
  </Svg>
);
const SendIcon = () => (
  <Svg size={18}>
    <path d="m22 2-7 20-4-9-9-4Z" />
    <path d="M22 2 11 13" />
  </Svg>
);
const FileIcon = () => (
  <Svg size={18}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <path d="M14 2v6h6" />
  </Svg>
);
const ChatIcon = () => (
  <Svg size={22}>
    <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
  </Svg>
);

// The aoudit mark (same as aoudit-web/components/Logo.tsx).
function LogoMark({ size = 26 }: { size?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={(size * 60) / 68} viewBox="0 0 68 60" aria-hidden="true">
      <defs>
        <linearGradient id={`a${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E9A93E" />
          <stop offset="1" stopColor="#DE5A92" />
        </linearGradient>
        <linearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#D2427A" />
          <stop offset=".5" stopColor="#A030B0" />
          <stop offset="1" stopColor="#2A10C8" />
        </linearGradient>
        <linearGradient id={`c${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#EEE2DC" />
          <stop offset="1" stopColor="#E0A6D6" />
        </linearGradient>
      </defs>
      <path d="M22 4h13c3 0 4 1 6 4l2 4h19c3 0 5 2 5 5v6H18V9c0-3 2-5 4-5z" fill={`url(#a${id})`} />
      <rect x="20" y="13" width="45" height="9" rx="2" fill="#E8D6CB" />
      <rect x="18" y="19" width="50" height="38" rx="5" fill={`url(#b${id})`} />
      <ellipse cx="14" cy="23" rx="12" ry="4.5" fill={`url(#c${id})`} />
      <path d="M2 30q12 6 24 0v6q-12 6-24 0z" fill={`url(#c${id})`} />
      <path d="M2 40q12 6 24 0v6q-12 6-24 0z" fill={`url(#c${id})`} />
      <path d="M2 50q12 6 24 0v4q-12 6-24 0z" fill={`url(#c${id})`} />
    </svg>
  );
}

const Avatar = () => (
  <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-black/5">
    <LogoMark size={17} />
  </span>
);

// ─── Message list ───────────────────────────────────────────────────────────

function Attachment({ file, apiBase, mine, onMediaLoad }: { file: ChatAttachment; apiBase: string; mine: boolean; onMediaLoad?: () => void }) {
  const href = `${apiBase}${file.url}`;
  if (file.type.startsWith("image/")) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className="block">
        <img src={href} alt={file.name} className="max-h-52 w-full rounded-xl object-cover" loading="lazy" onLoad={onMediaLoad} />
      </a>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 ${mine ? "bg-white/15 text-white" : "bg-gray-100 text-gray-800"}`}
    >
      <FileIcon />
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{file.name}</span>
        <span className={`block text-xs ${mine ? "text-white/70" : "text-gray-500"}`}>{fileSize(file.size)} · Download</span>
      </span>
    </a>
  );
}

function Messages({ messages, apiBase, onMediaLoad }: { messages: ChatMessage[]; apiBase: string; onMediaLoad?: () => void }) {
  return (
    <>
      {messages.map((m) => {
        const mine = m.sender === "user";
        const bubble = (m.body || m.attachment) && (
          <div
            className={`space-y-2 break-words text-[15px] leading-relaxed ${
              m.attachment && !m.body ? "p-1" : "px-4 py-2.5"
            } ${mine ? "rounded-2xl rounded-br-md bg-indigo-600 text-white" : "rounded-2xl rounded-tl-md bg-white text-gray-900 shadow-sm"}`}
          >
            {m.attachment && <Attachment file={m.attachment} apiBase={apiBase} mine={mine} onMediaLoad={onMediaLoad} />}
            {m.body && <p className={`whitespace-pre-wrap ${m.attachment ? "px-1 pb-1" : ""}`}>{m.body}</p>}
          </div>
        );
        if (mine) {
          return (
            <div key={m.id} className="flex flex-col items-end">
              <div className="max-w-[80%]">{bubble}</div>
              <span className="mt-1 px-1 text-xs text-gray-400">{time(m.createdAt)}</span>
            </div>
          );
        }
        return (
          <div key={m.id} className="flex flex-col items-start">
            <div className="mb-1.5 flex items-center gap-2">
              <Avatar />
              <span className="text-sm font-medium text-gray-700">{m.adminName ? `${m.adminName} · aoudit` : "aoudit support"}</span>
            </div>
            <div className="ml-9 max-w-[80%]">{bubble}</div>
            <span className="ml-9 mt-1 px-1 text-xs text-gray-400">{time(m.createdAt)}</span>
          </div>
        );
      })}
    </>
  );
}

// ─── Widget ─────────────────────────────────────────────────────────────────

type View = { kind: "chat" } | { kind: "history" } | { kind: "past"; id: number; startedAt: string };

export default function SupportChatWidget({
  transport,
  apiBase,
  greeting,
  topics,
  termsUrl,
  privacyUrl,
  askDetails = false,
}: SupportChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>({ kind: "chat" });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unread, setUnread] = useState(0);
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState<(OutgoingFile & { size: number }) | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [history, setHistory] = useState<ChatHistoryItem[] | null>(null);
  const [past, setPast] = useState<ChatMessage[] | null>(null);
  const [identified, setIdentified] = useState(!askDetails);

  const lastId = useRef<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const transportRef = useRef(transport);
  transportRef.current = transport;
  // Bumped by reset, so a poll that started before it can't bring old messages back.
  const epoch = useRef(0);

  useEffect(() => {
    if (askDetails) setIdentified(!!transport.hasIdentity?.());
  }, [askDetails, transport]);

  const merge = useCallback((incoming: ChatMessage[]) => {
    setMessages((prev) => {
      const next = mergeMessages(prev, incoming);
      lastId.current = next[next.length - 1]?.id ?? null;
      return next;
    });
  }, []);

  const poll = useCallback(
    async (read: boolean) => {
      if (!identified) return;
      const started = epoch.current;
      try {
        const thread = await transportRef.current.load(lastId.current, read);
        if (started !== epoch.current) return;
        merge(thread.messages);
        setUnread(read ? 0 : thread.conversation?.unread ?? 0);
      } catch {
        // A missed poll is retried on the next tick.
      }
    },
    [identified, merge]
  );

  // Poll: fast while the chat is on screen, slow otherwise, never while hidden.
  useEffect(() => {
    const live = open && view.kind === "chat";
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const tick = async () => {
      if (document.visibilityState === "visible") await poll(live);
      if (!stopped) timer = setTimeout(tick, live ? OPEN_POLL_MS : CLOSED_POLL_MS);
    };
    tick();
    const onVisible = () => document.visibilityState === "visible" && poll(live);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [open, view.kind, poll]);

  // Keep the newest message in view: on new messages, and again when an
  // image finishes loading and pushes them down — unless the reader has
  // scrolled up to read older messages.
  const stickToBottom = useRef(true);
  const scrollToBottom = useCallback(() => {
    if (listRef.current && stickToBottom.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, []);
  const onListScroll = () => {
    const el = listRef.current;
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };
  useEffect(() => {
    stickToBottom.current = true;
    scrollToBottom();
  }, [open, view, messages.length, past, scrollToBottom]);

  // ── Actions ──

  const send = async (text: string) => {
    const body = text.trim();
    if ((!body && !file) || sending) return;
    if (!identified && (!name.trim() || !email.trim())) {
      setError("Add your name and email first, so we can reply.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      const { message } = await transportRef.current.send({
        body,
        attachment: file ? { name: file.name, type: file.type, data: file.data } : undefined,
        ...(identified ? {} : { name: name.trim(), email: email.trim() }),
      });
      setDraft("");
      setFile(null);
      setIdentified(true);
      merge([message]);
    } catch (err) {
      setError((err as Error).message || "Couldn't send. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(draft);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(draft);
    }
  };

  const pickFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    const type = FILE_ACCEPT.includes(picked.type) ? picked.type : TYPE_BY_EXT[picked.name.split(".").pop()?.toLowerCase() ?? ""];
    if (!type) {
      setError("That file type can't be shared. Send an image, PDF, Word, Excel, CSV or text file.");
      return;
    }
    if (picked.size > MAX_FILE_BYTES) {
      setError("Files can be up to 5 MB.");
      return;
    }
    try {
      setFile({ name: picked.name, type, size: picked.size, data: await readFile(picked) });
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const doReset = async () => {
    setResetting(true);
    setError(null);
    try {
      await transportRef.current.reset();
      epoch.current += 1;
      lastId.current = null;
      setMessages([]);
      setUnread(0);
      setDraft("");
      setFile(null);
      setConfirmReset(false);
      setView({ kind: "chat" });
    } catch (err) {
      setError((err as Error).message || "Couldn't reset the chat.");
    } finally {
      setResetting(false);
    }
  };

  const openHistory = async () => {
    setConfirmReset(false);
    setView({ kind: "history" });
    setHistory(null);
    if (!identified) {
      setHistory([]);
      return;
    }
    try {
      setHistory((await transportRef.current.history()).conversations);
    } catch (err) {
      setError((err as Error).message);
      setHistory([]);
    }
  };

  const openPast = async (item: ChatHistoryItem) => {
    if (item.current) {
      setView({ kind: "chat" });
      return;
    }
    setView({ kind: "past", id: item.id, startedAt: item.startedAt });
    setPast(null);
    try {
      setPast((await transportRef.current.historyThread(item.id)).messages);
    } catch (err) {
      setError((err as Error).message);
      setPast([]);
    }
  };

  // ── Render ──

  const iconButton = "rounded-lg p-2 text-white/90 transition-colors hover:bg-white/15 hover:text-white";
  const field =
    "w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100";
  const canSend = (!!draft.trim() || !!file) && !sending;

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label="aoudit support chat"
          className="fixed bottom-[5.5rem] right-4 z-[80] w-[calc(100vw-2rem)] max-w-[400px] rounded-[28px] bg-white p-1.5 shadow-2xl ring-1 ring-black/5"
        >
          <div className="flex h-[min(620px,calc(100vh-8rem))] flex-col overflow-hidden rounded-[22px] bg-gray-100">
            {/* Header */}
            <div className="flex flex-none items-center justify-between bg-indigo-600 px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white">
                  <LogoMark size={26} />
                </span>
                <span className="text-xl font-bold tracking-tight text-white">aoudit</span>
              </div>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  className={iconButton}
                  aria-label="Reset chat"
                  title="Reset chat"
                  onClick={() => {
                    setView({ kind: "chat" });
                    setConfirmReset((v) => !v);
                  }}
                  disabled={!messages.length}
                  style={!messages.length ? { opacity: 0.45, cursor: "default" } : undefined}
                >
                  <ResetIcon />
                </button>
                <button type="button" className={iconButton} aria-label="Chat history" title="Chat history" onClick={openHistory}>
                  <HistoryIcon />
                </button>
                <button type="button" className={iconButton} aria-label="Close chat" title="Close" onClick={() => setOpen(false)}>
                  <CloseIcon />
                </button>
              </div>
            </div>

            {confirmReset && (
              <div className="flex flex-none flex-wrap items-center justify-between gap-2 border-b border-indigo-100 bg-indigo-50 px-4 py-2.5 text-sm text-indigo-900">
                <span>Start a new chat? This one is saved in your history.</span>
                <span className="flex gap-2">
                  <button type="button" onClick={() => setConfirmReset(false)} className="rounded-lg px-2.5 py-1 font-medium text-indigo-700 hover:bg-indigo-100">
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={doReset}
                    disabled={resetting}
                    className="rounded-lg bg-indigo-600 px-2.5 py-1 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {resetting ? "Starting…" : "Start new"}
                  </button>
                </span>
              </div>
            )}

            {/* Body */}
            {view.kind === "history" ? (
              <div className="flex-1 overflow-y-auto px-4 py-4">
                <button type="button" onClick={() => setView({ kind: "chat" })} className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800">
                  <BackIcon /> Back to chat
                </button>
                <h3 className="mb-2 text-sm font-semibold text-gray-900">Chat history</h3>
                {history === null ? (
                  <p className="py-6 text-center text-sm text-gray-500">Loading…</p>
                ) : history.length === 0 ? (
                  <p className="py-6 text-center text-sm text-gray-500">No past chats yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {history.map((h) => (
                      <li key={h.id}>
                        <button
                          type="button"
                          onClick={() => openPast(h)}
                          className="w-full rounded-2xl bg-white px-4 py-3 text-left shadow-sm transition-shadow hover:shadow-md"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-gray-900">{day(h.startedAt)}</span>
                            {h.current ? (
                              <span className="rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-medium text-green-700">Current</span>
                            ) : (
                              <span className="text-xs text-gray-400">{time(h.lastMessageAt)}</span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-sm text-gray-500">{h.preview}</p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : view.kind === "past" ? (
              <div ref={listRef} onScroll={onListScroll} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
                <div className="flex items-center justify-between">
                  <button type="button" onClick={openHistory} className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800">
                    <BackIcon /> All chats
                  </button>
                  <span className="text-xs text-gray-500">{day(view.startedAt)}</span>
                </div>
                {past === null ? (
                  <p className="py-6 text-center text-sm text-gray-500">Loading…</p>
                ) : (
                  <Messages messages={past} apiBase={apiBase} onMediaLoad={scrollToBottom} />
                )}
                <p className="pt-2 text-center text-xs text-gray-400">This chat has ended. Go back to chat to send a message.</p>
              </div>
            ) : (
              <div ref={listRef} onScroll={onListScroll} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
                {messages.length === 0 && (
                  <>
                    <div className="flex flex-col items-start">
                      <div className="mb-1.5 flex items-center gap-2">
                        <Avatar />
                        <span className="text-sm font-medium text-gray-700">aoudit support</span>
                      </div>
                      <div className="ml-9 max-w-[85%] rounded-2xl rounded-tl-md bg-white px-4 py-2.5 text-[15px] leading-relaxed text-gray-900 shadow-sm">
                        {greeting}
                      </div>
                    </div>
                    {!identified && (
                      <div className="ml-9 space-y-2 rounded-2xl bg-white p-3 shadow-sm">
                        <p className="text-xs text-gray-500">So we can reply if you leave:</p>
                        <input className={field} placeholder="Your name" aria-label="Your name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
                        <input className={field} type="email" placeholder="Email address" aria-label="Email address" value={email} maxLength={200} onChange={(e) => setEmail(e.target.value)} />
                      </div>
                    )}
                    <div className="flex flex-wrap justify-end gap-2.5 pt-1">
                      {topics.map((t) => (
                        <button
                          key={t}
                          type="button"
                          disabled={sending}
                          onClick={() => send(t)}
                          className="rounded-xl border border-indigo-500 bg-white px-4 py-2 text-sm font-medium text-indigo-600 transition-colors hover:bg-indigo-50 disabled:opacity-50"
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <Messages messages={messages} apiBase={apiBase} onMediaLoad={scrollToBottom} />
              </div>
            )}

            {/* Composer */}
            {view.kind !== "history" && view.kind !== "past" && (
              <form onSubmit={onSubmit} className="flex-none px-4 pb-2 pt-1">
                {error && <p className="mb-2 rounded-lg bg-red-50 px-3 py-1.5 text-xs text-red-700">{error}</p>}
                {file && (
                  <div className="mb-2 flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm shadow-sm">
                    <span className="text-gray-400">
                      <FileIcon />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-gray-800">{file.name}</span>
                    <span className="text-xs text-gray-400">{fileSize(file.size)}</span>
                    <button type="button" aria-label="Remove file" onClick={() => setFile(null)} className="rounded p-0.5 text-gray-400 hover:text-gray-700">
                      <CloseIcon size={14} />
                    </button>
                  </div>
                )}
                <div className="flex items-end gap-1 rounded-2xl bg-white py-1.5 pl-4 pr-1.5 shadow-sm">
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={onKeyDown}
                    rows={1}
                    maxLength={2000}
                    placeholder="Enter message here"
                    aria-label="Message"
                    className="max-h-28 min-h-[44px] flex-1 resize-none bg-transparent py-2.5 text-[15px] text-gray-900 outline-none placeholder:text-gray-400"
                  />
                  <input ref={fileInput} type="file" accept={FILE_ACCEPT.join(",")} onChange={pickFile} className="hidden" aria-hidden tabIndex={-1} />
                  <button
                    type="button"
                    aria-label="Attach a file"
                    title="Attach a file (up to 5 MB)"
                    onClick={() => fileInput.current?.click()}
                    className="mb-0.5 rounded-full p-2.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
                  >
                    <ClipIcon />
                  </button>
                  <button
                    type="submit"
                    aria-label="Send"
                    disabled={!canSend}
                    className={`flex h-11 w-11 flex-none items-center justify-center rounded-full text-white transition-colors ${
                      canSend ? "bg-indigo-600 hover:bg-indigo-700" : "bg-gray-300"
                    }`}
                  >
                    <SendIcon />
                  </button>
                </div>
              </form>
            )}
            <p className="flex-none pb-3 pt-1 text-center text-xs text-gray-400">
              Read our{" "}
              <a href={termsUrl} target="_blank" rel="noreferrer" className="underline hover:text-gray-600">
                Terms
              </a>{" "}
              and{" "}
              <a href={privacyUrl} target="_blank" rel="noreferrer" className="underline hover:text-gray-600">
                Privacy Policy
              </a>
            </p>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close support chat" : "Chat with aoudit support"}
        className="fixed bottom-4 right-4 z-[80] flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg transition-colors hover:bg-indigo-700"
      >
        {open ? <CloseIcon size={22} /> : <ChatIcon />}
        {!open && unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
    </>
  );
}
