import { useState, useRef, useEffect } from "react";
import { api } from "../lib/api";
import type { ChatMessage } from "../lib/types";

const ICSend = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/></svg>;
const ICClose = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>;
const ICSparkle = <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v5M12 16v5M3 12h5M16 12h5M5.6 5.6l3.5 3.5M14.9 14.9l3.5 3.5M5.6 18.4l3.5-3.5M14.9 9.1l3.5-3.5"/></svg>;

const GREETING: ChatMessage = {
  role: "assistant",
  content: "¡Hola! Soy tu asistente de viajes. 🌎\n\nPuedo ayudarte con destinos, visas para pasaporte paraguayo, actividades, presupuestos y más. ¿En qué puedo ayudarte?",
};

export default function ChatPanel({ context }: { context?: unknown }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  async function send() {
    if (!input.trim() || loading) return;
    const userMsg: ChatMessage = { role: "user", content: input.trim() };
    const apiMessages = messages.filter(m => m !== GREETING);
    setMessages(m => [...m, userMsg]);
    setInput("");
    setLoading(true);
    try {
      const { content } = await api.chat([...apiMessages, userMsg], context);
      setMessages(m => [...m, { role: "assistant", content }]);
    } catch {
      setMessages(m => [...m, { role: "assistant", content: "Hubo un error. Intentá de nuevo." }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {open && (
        <div className="vj-chat-panel">
          <div className="vj-chat-head">
            <div className="vj-chat-av">A</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text)" }}>Asistente de viaje</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 5 }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--accent)", display: "inline-block" }} />
                en línea · pasaporte paraguayo
              </div>
            </div>
            <button
              className="vj-icon-btn"
              style={{ border: "none", background: "transparent", width: 32, height: 32 }}
              onClick={() => setOpen(false)}
            >
              {ICClose}
            </button>
          </div>

          <div className="vj-chat-body">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`vj-bubble ${m.role === "user" ? "user" : "bot"}`}
                style={{ whiteSpace: "pre-wrap" }}
                dangerouslySetInnerHTML={{
                  __html: m.content.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>"),
                }}
              />
            ))}
            {loading && (
              <div className="vj-bubble bot" style={{ color: "var(--text-muted)" }}>
                <span>Pensando</span>
                <span style={{ animation: "pulse 1.5s infinite" }}>…</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="vj-chat-foot">
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), send())}
              placeholder="Preguntá lo que quieras…"
            />
            <button
              className="vj-chat-send"
              onClick={send}
              disabled={!input.trim() || loading}
              style={{ opacity: !input.trim() || loading ? 0.4 : 1 }}
            >
              {ICSend}
            </button>
          </div>
        </div>
      )}

      <button className="vj-chat-fab" onClick={() => setOpen(o => !o)} aria-label="Asistente de viajes">
        {ICSparkle}
        {!open && <span className="vj-chat-pulse" />}
      </button>
    </>
  );
}
