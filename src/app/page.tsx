"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

type Message = {
  role: "user" | "agent";
  content: string;
};

const INTRO_MESSAGE: Message = {
  role: "agent",
  content:
    "Namaste. I am your guide through the epics, dynasties, and sages of ancient Bharat. Ask me about timelines, cultural context, or the philosophical undercurrents of Hindu civilisation, and I will anchor the answer with primary sources and historiographical notes.",
};

export default function HomePage() {
  const [messages, setMessages] = useState<Message[]>([INTRO_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const chatRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage: Message = { role: "user", content: input.trim() };
    const optimistic = [...messages, userMessage];
    setMessages(optimistic);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: optimistic }),
      });

      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }

      const data = (await response.json()) as { message: string };
      setMessages((prev) => [...prev, { role: "agent", content: data.message }]);
    } catch (error) {
      console.error(error);
      setMessages((prev) => [
        ...prev,
        {
          role: "agent",
          content:
            "I encountered a difficulty interpreting that. Please refine your question with more detail or try again in a moment.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main>
      <div className="chat-shell">
        <header className="header">
          <h1>Saptarishi Guide</h1>
          <p>
            Explore the tapestry of ancient Hindu history. Trace Vedic lineages, dynastic
            transitions, philosophical schools, and the interplay between mythic narrative and
            archaeological record.
          </p>
        </header>
        <div className="chat-window" ref={chatRef}>
          {messages.map((message, index) => (
            <article key={index} className={`message ${message.role}`}>
              <span className="role">{message.role === "user" ? "You" : "Guide"}</span>
              <div className="content">{message.content}</div>
            </article>
          ))}
          {loading && (
            <article className="message agent">
              <span className="role">Guide</span>
              <div className="content">Consulting chronicles...</div>
            </article>
          )}
        </div>
        <form onSubmit={handleSubmit}>
          <textarea
            placeholder="Ask about Vedic rituals, Gupta polity, or how epics align with inscriptions..."
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
          <button type="submit" disabled={loading}>
            Pose Question
          </button>
        </form>
      </div>
    </main>
  );
}
