import { ChangeEvent, FormEvent, KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Building2, FileText, Globe, Handshake, Paperclip, Search, Send, X } from "lucide-react";
import { api, API_BASE_URL } from "../../lib/api";
import { Badge, Button, Card, cx, Empty, ErrorNote, Loading, PageHeader } from "../../components/ui";

// Support chat inbox: every conversation from businesses, affiliates and
// marketing-site visitors (aoudit-be/src/controllers/supportChatController.js).
// The list and the open thread both poll, so new messages show up on their own.

type Source = "business" | "affiliate" | "visitor";

interface Conversation {
  id: number;
  source: Source;
  status: "open" | "closed";
  name: string | null;
  email: string | null;
  unread: number;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  lastSender: "user" | "admin" | null;
  // Set once the person reset this chat (started a new one).
  endedAt: string | null;
  createdAt: string;
  business: { id: number; name: string; subdomain: string; status: string } | null;
  affiliate: { id: number; name: string; referral_code: string } | null;
}

interface Attachment {
  name: string;
  type: string;
  size: number;
  url: string; // relative to the API base
}

interface Message {
  id: number;
  sender: "user" | "admin";
  adminName: string | null;
  body: string | null;
  attachment: Attachment | null;
  createdAt: string;
}

// The same person's other chats (before or after a reset).
interface OtherChat {
  id: number;
  startedAt: string;
  lastMessageAt: string;
  preview: string | null;
  current: boolean;
}

// Matches the API (aoudit-be/src/services/supportChat.js FILE_TYPES).
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const FILE_TYPES: Record<string, string> = {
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
const ACCEPTED = Object.values(FILE_TYPES);

const fileSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const readFile = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Couldn't read that file."));
    reader.readAsDataURL(file);
  });

const LIST_POLL_MS = 8000;
const THREAD_POLL_MS = 3000;

const SOURCE: Record<Source, { label: string; icon: JSX.Element }> = {
  business: { label: "Business", icon: <Building2 size={12} /> },
  affiliate: { label: "Affiliate", icon: <Handshake size={12} /> },
  visitor: { label: "Website", icon: <Globe size={12} /> },
};

const when = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

const who = (c: Conversation) => c.name || c.email || "Unknown";

// Polls `fn` every `ms` while the tab is visible; re-runs when deps change.
function usePolling(fn: () => Promise<void> | void, ms: number, deps: unknown[]) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const tick = async () => {
      if (document.visibilityState === "visible") await ref.current();
      if (!stopped) timer = setTimeout(tick, ms);
    };
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export default function Chats() {
  const { id } = useParams();
  const selectedId = id ? Number(id) : null;
  const [status, setStatus] = useState<"open" | "closed" | "">("open");
  const [source, setSource] = useState<Source | "">("");
  const [q, setQ] = useState("");
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    const qs = new URLSearchParams();
    if (status) qs.set("status", status);
    if (source) qs.set("source", source);
    if (q.trim()) qs.set("q", q.trim());
    try {
      const data = await api<{ conversations: Conversation[] }>("admin", `/platform-admin/chats?${qs}`);
      setConversations(data.conversations);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [status, source, q]);

  usePolling(loadList, LIST_POLL_MS, [loadList]);

  const chip = (active: boolean) =>
    cx("rounded-full px-3 py-1 text-xs font-medium", active ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-600");

  return (
    <>
      <PageHeader title="Support chat" subtitle="Messages from businesses, affiliates and website visitors" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_1fr]">
        <Card className={cx("!p-0", !!selectedId && "hidden lg:block")}>
          <div className="space-y-3 border-b border-gray-100 p-4">
            <div className="flex flex-wrap gap-2">
              {(["open", "closed", ""] as const).map((s) => (
                <button key={s || "all"} type="button" aria-pressed={status === s} onClick={() => setStatus(s)} className={chip(status === s)}>
                  {s === "open" ? "Open" : s === "closed" ? "Closed" : "All"}
                </button>
              ))}
              <span className="mx-1 w-px bg-gray-200" aria-hidden />
              {(["", "business", "affiliate", "visitor"] as const).map((s) => (
                <button key={s || "any"} type="button" aria-pressed={source === s} onClick={() => setSource(s)} className={chip(source === s)}>
                  {s ? SOURCE[s].label : "Everyone"}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-1.5 text-sm">
              <Search size={14} className="text-gray-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Name, email or message"
                aria-label="Search chats"
                className="min-w-0 flex-1 outline-none"
              />
            </label>
          </div>
          {error && <div className="p-4"><ErrorNote message={error} /></div>}
          {!conversations ? (
            <Loading />
          ) : !conversations.length ? (
            <Empty>No chats here.</Empty>
          ) : (
            <ul className="max-h-[calc(100vh-280px)] divide-y divide-gray-50 overflow-y-auto">
              {conversations.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/admin/chats/${c.id}`}
                    className={cx("block px-4 py-3 hover:bg-gray-50", selectedId === c.id && "bg-indigo-50/60")}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={cx("truncate text-sm", c.unread ? "font-semibold text-gray-900" : "font-medium text-gray-700")}>
                        {who(c)}
                      </span>
                      <span className="flex-none text-xs text-gray-400">{when(c.lastMessageAt)}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-500">
                      {SOURCE[c.source].icon}
                      <span className="truncate">{c.business?.name ?? c.affiliate?.referral_code ?? SOURCE[c.source].label}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className={cx("truncate text-xs", c.unread ? "text-gray-800" : "text-gray-500")}>
                        {c.lastSender === "admin" && "You: "}
                        {c.lastMessagePreview}
                      </span>
                      {c.unread > 0 && (
                        <span className="flex h-5 min-w-5 flex-none items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[10px] font-bold text-white">
                          {c.unread}
                        </span>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {selectedId ? (
          <Thread key={selectedId} id={selectedId} onChanged={loadList} />
        ) : (
          <Card className="hidden lg:flex lg:items-center lg:justify-center">
            <Empty>Choose a chat to read and reply.</Empty>
          </Card>
        )}
      </div>
    </>
  );
}

function AttachmentView({ file, ours, onLoad }: { file: Attachment; ours: boolean; onLoad?: () => void }) {
  const href = `${API_BASE_URL}${file.url}`;
  if (file.type.startsWith("image/")) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className="block">
        <img src={href} alt={file.name} loading="lazy" onLoad={onLoad} className="max-h-56 rounded-xl object-cover" />
      </a>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cx("flex items-center gap-2.5 rounded-xl px-3 py-2", ours ? "bg-white/15 text-white" : "bg-gray-100 text-gray-800")}
    >
      <FileText size={16} className="flex-none" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{file.name}</span>
        <span className={cx("block text-xs", ours ? "text-white/70" : "text-gray-500")}>{fileSize(file.size)} · Download</span>
      </span>
    </a>
  );
}

function Thread({ id, onChanged }: { id: number; onChanged: () => void }) {
  const navigate = useNavigate();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [otherChats, setOtherChats] = useState<OtherChat[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState<{ name: string; type: string; size: number; data: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [toggling, setToggling] = useState(false);
  const lastId = useRef<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const merge = (incoming: Message[]) => {
    if (!incoming.length) return;
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const next = [...prev, ...incoming.filter((m) => !seen.has(m.id))].sort((a, b) => a.id - b.id);
      lastId.current = next[next.length - 1]?.id ?? lastId.current;
      return next;
    });
  };

  usePolling(
    async () => {
      try {
        const first = lastId.current === null;
        const qs = lastId.current ? `?after=${lastId.current}` : "";
        const data = await api<{ conversation: Conversation; messages: Message[]; otherChats?: OtherChat[] }>(
          "admin",
          `/platform-admin/chats/${id}${qs}`
        );
        setConversation(data.conversation);
        if (data.otherChats) setOtherChats(data.otherChats);
        merge(data.messages);
        setError(null);
        if (data.messages.length || first) onChanged();
      } catch (e) {
        setError((e as Error).message);
      }
    },
    THREAD_POLL_MS,
    [id]
  );

  // Newest message in view, also once images load — unless scrolled up.
  const stickToBottom = useRef(true);
  const scrollToBottom = () => {
    if (listRef.current && stickToBottom.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  };
  const onListScroll = () => {
    const el = listRef.current;
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };
  useEffect(scrollToBottom, [messages.length]);

  const pickFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    const type = ACCEPTED.includes(picked.type) ? picked.type : FILE_TYPES[picked.name.split(".").pop()?.toLowerCase() ?? ""];
    if (!type) return setError("That file type can't be shared. Send an image, PDF, Word, Excel, CSV or text file.");
    if (picked.size > MAX_FILE_BYTES) return setError("Files can be up to 5 MB.");
    try {
      setFile({ name: picked.name, type, size: picked.size, data: await readFile(picked) });
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
    return undefined;
  };

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    const body = draft.trim();
    if ((!body && !file) || sending) return;
    setSending(true);
    setError(null);
    try {
      const { message } = await api<{ message: Message }>("admin", `/platform-admin/chats/${id}/messages`, {
        method: "POST",
        body: { body, attachment: file ? { name: file.name, type: file.type, data: file.data } : undefined },
      });
      setDraft("");
      setFile(null);
      merge([message]);
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const toggle = async () => {
    if (!conversation) return;
    setToggling(true);
    try {
      const next = await api<Conversation>("admin", `/platform-admin/chats/${id}`, {
        method: "PATCH",
        body: { status: conversation.status === "open" ? "closed" : "open" },
      });
      setConversation(next);
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setToggling(false);
    }
  };

  if (!conversation) return error ? <ErrorNote message={error} /> : <Card><Loading /></Card>;
  const c = conversation;
  const current = otherChats.find((o) => o.current);

  return (
    <Card className="flex h-[calc(100vh-200px)] min-h-[420px] flex-col !p-0">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 p-4">
        <div className="min-w-0">
          <button type="button" onClick={() => navigate("/admin/chats")} className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-900 lg:hidden">
            <ArrowLeft size={13} /> All chats
          </button>
          <div className="flex items-center gap-2">
            <h2 className="truncate text-base font-semibold text-gray-900">{who(c)}</h2>
            <Badge status={c.status === "open" ? "active" : "registered"} />
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
            <span className="inline-flex items-center gap-1">{SOURCE[c.source].icon} {SOURCE[c.source].label}</span>
            {c.email && (
              <a href={`mailto:${c.email}`} className="hover:text-indigo-600">{c.email}</a>
            )}
            {c.business && (
              <Link to={`/admin/businesses/${c.business.id}`} className="font-medium text-indigo-600 hover:underline">
                {c.business.name} ({c.business.subdomain}){c.business.status === "suspended" && " · suspended"}
              </Link>
            )}
            {c.affiliate && (
              <Link to={`/admin/affiliates/${c.affiliate.id}`} className="font-medium text-indigo-600 hover:underline">
                {c.affiliate.name} · {c.affiliate.referral_code}
              </Link>
            )}
          </div>
          {otherChats.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-gray-500">Their other chats:</span>
              {otherChats.map((o) => (
                <Link
                  key={o.id}
                  to={`/admin/chats/${o.id}`}
                  title={o.preview ?? undefined}
                  className="rounded-full bg-gray-100 px-2 py-0.5 text-gray-700 hover:bg-gray-200"
                >
                  {new Date(o.startedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  {o.current && " · current"}
                </Link>
              ))}
            </div>
          )}
        </div>
        <Button variant="secondary" loading={toggling} onClick={toggle}>
          {c.status === "open" ? "Mark resolved" : "Reopen"}
        </Button>
      </div>

      {c.endedAt && (
        <div className="border-b border-amber-100 bg-amber-50 px-4 py-2 text-xs text-amber-800">
          {who(c)} reset this chat on {new Date(c.endedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}. Replies here only
          show in their chat history.{" "}
          {current ? (
            <Link to={`/admin/chats/${current.id}`} className="font-semibold underline">
              Go to their current chat
            </Link>
          ) : (
            "They haven't started a new one yet."
          )}
        </div>
      )}

      <div ref={listRef} onScroll={onListScroll} className="flex-1 space-y-2 overflow-y-auto bg-gray-50 px-4 py-4">
        {messages.map((m) => {
          const ours = m.sender === "admin";
          return (
            <div key={m.id} className={cx("flex", ours ? "justify-end" : "justify-start")}>
              <div className={cx("flex max-w-[75%] flex-col", ours ? "items-end" : "items-start")}>
                <div
                  className={cx(
                    "space-y-2 break-words rounded-2xl text-sm",
                    m.attachment && !m.body ? "p-1" : "px-3 py-2",
                    ours ? "rounded-br-md bg-indigo-600 text-white" : "rounded-bl-md bg-white text-gray-800 shadow-sm"
                  )}
                >
                  {m.attachment && <AttachmentView file={m.attachment} ours={ours} onLoad={scrollToBottom} />}
                  {m.body && <p className="whitespace-pre-wrap">{m.body}</p>}
                </div>
                <span className="mt-0.5 px-1 text-[10px] text-gray-400">
                  {ours ? m.adminName ?? "aoudit" : who(c)} · {new Date(m.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <form onSubmit={send} className="border-t border-gray-100 p-3">
        {error && <p className="pb-2 text-xs text-red-600">{error}</p>}
        {c.source === "visitor" && (
          <p className="pb-2 text-xs text-gray-500">
            Website visitors only see replies while they have the chat open. If they've left, email them at {c.email}.
          </p>
        )}
        {file && (
          <div className="mb-2 flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-1.5 text-sm">
            <FileText size={15} className="text-gray-400" />
            <span className="min-w-0 flex-1 truncate">{file.name}</span>
            <span className="text-xs text-gray-400">{fileSize(file.size)}</span>
            <button type="button" aria-label="Remove file" onClick={() => setFile(null)} className="text-gray-400 hover:text-gray-700">
              <X size={14} />
            </button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            rows={2}
            maxLength={2000}
            placeholder="Write a reply… (Enter to send, Shift+Enter for a new line)"
            aria-label="Reply"
            className="max-h-40 flex-1 resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
          />
          <input ref={fileInput} type="file" accept={ACCEPTED.join(",")} onChange={pickFile} className="hidden" aria-hidden tabIndex={-1} />
          <Button type="button" variant="secondary" aria-label="Attach a file" title="Attach a file (up to 5 MB)" onClick={() => fileInput.current?.click()}>
            <Paperclip size={15} />
          </Button>
          <Button type="submit" loading={sending} disabled={!draft.trim() && !file} aria-label="Send reply">
            <Send size={15} /> Send
          </Button>
        </div>
      </form>
    </Card>
  );
}
