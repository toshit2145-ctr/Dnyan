"use client";

import { useEffect, useRef, useState } from "react";

const HISTORY_KEY = "dnyan-chats";
const API = "http://127.0.0.1:8000";

type Source = { id: string; file: string; page: number };
type Action = { id: string; tool: string; arguments: Record<string, unknown> };
type Message = { role: "user" | "ai"; text: string; sources?: Source[]; action?: Action };

const STARTERS = [
  { title: "Summarise", text: "Summarise the key points of this document.", tint: "bg-[#fff3b0]", icon: "M5 6h14M5 12h14M5 18h9" },
  { title: "Explain", text: "Explain the most important terms in simple language.", tint: "bg-[#cdeee0]", icon: "M12 3a6 6 0 0 0-3 11v3h6v-3a6 6 0 0 0-3-11ZM10 21h4" },
  { title: "Practise", text: "Give me five interview questions from this document.", tint: "bg-[#dbe4ff]", icon: "M4 5h16v11H9l-5 4V5ZM9 10h6" },
];

const SERIF = { fontFamily: "'Fraunces', Georgia, serif" };

type Chat = { id: string; title: string; messages: Message[] };

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [useDocs, setUseDocs] = useState(true);
  const [loading, setLoading] = useState(false);
  const [doc, setDoc] = useState("");
  const [notice, setNotice] = useState("");
  const [agent, setAgent] = useState(false);
  const [chats, setChats] = useState<Chat[]>([]);
  const [chatId, setChatId] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // History stays in this browser only
  useEffect(() => {
    try {
      setChats(JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"));
    } catch {}
  }, []);

  function saveChats(next: Chat[]) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {}
    return next;
  }

  useEffect(() => {
    if (!messages.length) return;
    const id = chatId || Date.now().toString();
    if (!chatId) setChatId(id);
    const chat = { id, title: messages[0].text.slice(0, 40), messages };
    setChats((old) =>
      saveChats(
        old.some((c) => c.id === id)
          ? old.map((c) => (c.id === id ? chat : c))
          : [chat, ...old].slice(0, 30)
      )
    );
  }, [messages]);

  function openChat(chat?: Chat) {
    setChatId(chat?.id ?? "");
    setMessages(chat?.messages ?? []);
  }

  function deleteChat(id: string) {
    setChats((old) => saveChats(old.filter((c) => c.id !== id)));
    if (id === chatId) openChat();
  }

  async function upload(file?: File) {
    if (!file) return;
    setNotice(`Reading ${file.name}…`);
    const body = new FormData();
    body.append("file", file);
    try {
      const res = await fetch(`${API}/upload`, { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      setDoc(data.file);
      setNotice("Ready. Ask a question about it.");
    } catch {
      setNotice("Upload failed. Check that the backend is running and the PDF has selectable text.");
    }
  }

  async function send(text: string) {
    const question = text.trim();
    if (!question || loading) return;
    setMessages((m) => [...m, { role: "user", text: question }]);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch(API + (agent ? "/agent/plan" : useDocs ? "/ask" : "/chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      setMessages((m) => [
        ...m,
        data.status === "needs_approval"
          ? { role: "ai", text: `Dnyan wants to use the ${data.tool} tool.`, action: data }
          : { role: "ai", text: data.answer, sources: data.sources },
      ]);
    } catch (err) {
      const reason = err instanceof Error ? err.message : "Unknown error";
      setMessages((m) => [...m, { role: "ai", text: `Could not get an answer: ${reason}` }]);
    }
    setLoading(false);
  }

  async function decide(index: number, action: Action, approved: boolean) {
    const update = (text: string) =>
      setMessages((m) => m.map((x, i) => (i === index ? { role: "ai", text } : x)));
    if (!approved) return update(`Rejected. The ${action.tool} tool was not run.`);
    setLoading(true);
    update(`Running ${action.tool}…`);
    try {
      const res = await fetch(`${API}/agent/run/${action.id}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      update(`${data.answer}\n\nTool used: ${data.tool}`);
    } catch (err) {
      update(`The tool could not run: ${err instanceof Error ? err.message : "Unknown error"}`);
    }
    setLoading(false);
  }

  const uploader = (
    <label className="block cursor-pointer rounded-lg bg-[#ffe45c] px-4 py-3 text-center text-sm font-semibold text-[#10332d] hover:bg-[#ffd91a] focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-[#1f7a63]">
      Add PDF
      <input type="file" accept=".pdf" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
    </label>
  );

  const modes = (
    <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#e6ece9] p-1 text-sm text-[#14231f]">
      {["My documents", "General", "Agent"].map((name) => {
        const current = agent ? "Agent" : useDocs ? "My documents" : "General";
        return (
          <button
            key={name}
            onClick={() => {
              setAgent(name === "Agent");
              setUseDocs(name === "My documents");
            }}
            aria-pressed={current === name}
            className={`rounded-md px-1 py-1.5 text-xs ${current === name ? "bg-white font-semibold shadow-sm" : "text-[#5b6478]"}`}
          >
            {name === "My documents" ? "Notes" : name}
          </button>
        );
      })}
    </div>
  );

  return (
    <main className="flex h-dvh bg-white text-[#14231f]" style={{ fontFamily: "'Instrument Sans', system-ui, sans-serif" }}>
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap" />

      <aside className="hidden w-72 shrink-0 flex-col gap-5 bg-[#10332d] p-6 text-white md:flex">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-[#ffe45c] text-xl text-[#10332d]" style={SERIF}>D</span>
          <h1 className="text-2xl" style={SERIF}>Dnyan</h1>
        </div>
        {modes}
        {uploader}
        {doc && <p className="break-words rounded-lg bg-white/10 p-3 text-sm font-medium">{doc}</p>}
        <p aria-live="polite" className="text-sm text-[#b9d3cb]">{notice}</p>
        <nav aria-label="Chat history" className="min-h-0 flex-1 space-y-1 overflow-y-auto">
          {chats.map((c) => (
            <div key={c.id} className={`flex items-center rounded-lg text-sm ${c.id === chatId ? "bg-white/15" : "hover:bg-white/10"}`}>
              <button disabled={loading} onClick={() => openChat(c)} className="min-w-0 flex-1 truncate px-3 py-2 text-left">
                {c.title}
              </button>
              <button disabled={loading} onClick={() => deleteChat(c.id)} aria-label={`Delete chat: ${c.title}`} className="px-3 py-2 text-[#b9d3cb]">
                ×
              </button>
            </div>
          ))}
        </nav>
        <button disabled={loading} onClick={() => openChat()} className="rounded-lg border border-white/25 py-2.5 text-sm hover:bg-white/10">
          New chat
        </button>
        <p className="border-t border-white/15 pt-4 text-center text-sm text-[#b9d3cb]">
          Built by <span className="font-semibold text-[#ffe45c]">Toshit</span>
        </p>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col bg-[#fbfcfb] bg-[radial-gradient(#dde5e1_1px,transparent_1px)] [background-size:22px_22px]">
        <header className="space-y-2 border-b border-[#e4e8f0] p-3 md:hidden">
          <h1 className="text-xl font-bold">Dnyan</h1>
          {modes}
          {uploader}
          <p className="text-xs text-[#5b6478]">{notice}</p>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-8">
          <div className="mx-auto max-w-2xl space-y-7">
            {messages.length === 0 && (
              <div className="pt-[10vh]">
                <h2 className="text-4xl leading-tight md:text-5xl" style={SERIF}>Turn your notes into answers.</h2>
                <svg viewBox="0 0 300 12" className="mt-2 h-3 w-64" aria-hidden="true">
                  <path d="M3 8C70 2 190 3 297 6" fill="none" stroke="#ffd91a" strokeWidth="6" strokeLinecap="round" />
                </svg>
                <p className="mt-4 max-w-lg text-[#52655f]">Upload a PDF and ask anything about it. Each answer lists the pages that were searched.</p>
                <div className="mt-8 grid gap-3 sm:grid-cols-3">
                  {STARTERS.map((s) => (
                    <button key={s.title} onClick={() => setInput(s.text)} className="rounded-2xl border border-[#dde5e1] bg-white p-4 text-left shadow-sm transition hover:border-[#1f7a63] hover:shadow-md">
                      <span className={`grid size-10 place-items-center rounded-full ${s.tint}`}>
                        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={s.icon} /></svg>
                      </span>
                      <span className="mt-3 block font-semibold">{s.title}</span>
                      <span className="mt-1 block text-sm text-[#52655f]">{s.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) =>
              m.role === "user" ? (
                <p key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl bg-[#10332d] px-4 py-2.5 text-white">
                  {m.text}
                </p>
              ) : (
                <article key={i} className="rounded-2xl border border-[#dde5e1] bg-white p-5 shadow-sm">
                  <p className="whitespace-pre-wrap leading-7">{m.text}</p>
                  {m.action && (
                    <div className="mt-3 rounded-xl border border-[#cbd8d2] bg-[#f4f8f6] p-4">
                      <code className="block break-words text-xs">{JSON.stringify(m.action.arguments)}</code>
                      <div className="mt-3 flex gap-2 text-sm font-semibold">
                        <button onClick={() => decide(i, m.action!, true)} className="rounded-lg bg-[#10332d] px-4 py-2 text-white">Approve</button>
                        <button onClick={() => decide(i, m.action!, false)} className="rounded-lg border border-[#cbd8d2] bg-white px-4 py-2">Reject</button>
                      </div>
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    {m.sources?.map((s) => (
                      <span key={s.id} title={s.file} className="rounded bg-[#ffe978] px-2 py-1 font-medium">
                        {s.id}, page {s.page}
                      </span>
                    ))}
                    <button onClick={() => navigator.clipboard.writeText(m.text)} className="px-1 text-[#5b6478] underline">
                      Copy
                    </button>
                  </div>
                </article>
              )
            )}
            {loading && <p className="animate-pulse text-[#5b6478] motion-reduce:animate-none">Writing an answer…</p>}
            <div ref={end} />
          </div>
        </div>

        <div className="px-4 pb-5">
          <div className="mx-auto flex max-w-2xl items-end gap-2 rounded-2xl border border-[#cbd8d2] bg-white p-2 shadow-lg focus-within:border-[#1f7a63]">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              aria-label="Your question"
              placeholder={agent ? "Give Dnyan a task" : useDocs ? "Ask a question about your document" : "Ask anything"}
              className="min-w-0 flex-1 resize-none bg-transparent px-2 py-1 outline-none"
            />
            <button
              onClick={() => send(input)}
              disabled={loading || !input.trim()}
              className="rounded-xl bg-[#10332d] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-30"
            >
              Ask
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
