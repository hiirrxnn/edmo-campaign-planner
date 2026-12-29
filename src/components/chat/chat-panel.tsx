"use client";

import { X } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { ChatInput } from "./chat-input";
import { useChat, type ChatMessage } from "./chat-context";
import { DecisionCard } from "./decision-card";

export function ChatPanel() {
  const { open, setOpen, messages, busy } = useChat();
  const { planId } = useParams<{ planId?: string }>();
  const log = useRef<HTMLDivElement>(null);

  // Scrolls the messages only. scrollIntoView() would move the page behind them as well.
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages, busy, open]);

  if (!open) return null;
  return (
    <aside
      aria-label="Chat"
      className="fixed inset-0 z-10 flex flex-col border-l border-line bg-surface lg:sticky lg:inset-auto lg:top-0 lg:h-dvh lg:w-96 lg:shrink-0"
    >
      <header className="flex items-center justify-between border-b border-line px-5 py-3.5">
        <h2 className="text-base">Chat</h2>
        <button
          type="button"
          aria-label="Close chat"
          onClick={() => setOpen(false)}
          className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink"
        >
          <X aria-hidden className="size-5" />
        </button>
      </header>

      <div ref={log} role="log" aria-label="Messages" className="flex-1 space-y-5 overflow-y-auto overscroll-contain p-5">
        <Greeting planOpen={planId !== undefined} />
        {messages.map((message, index) => (
          <Message key={index} message={message} latest={index === messages.length - 1} />
        ))}
        {busy && <p className="text-sm text-muted">Working on it…</p>}
      </div>

      <div className="border-t border-line p-4">
        <ChatInput autoFocus placeholder={planId ? "Ask what’s next, or ask for a change" : "Describe an event"} />
      </div>
    </aside>
  );
}

function Greeting({ planOpen }: { planOpen: boolean }) {
  return (
    <div>
      <p>
        {planOpen
          ? "I can take you through this plan step by step. Nothing is changed, approved or launched until you press its button."
          : "Tell me about an event and I’ll plan the campaigns for it. Nothing is changed, approved or launched until you press its button."}
      </p>
      <Suggestions
        suggestions={planOpen ? ["What’s next?", "Help"] : ["Plan a webinar for the Online MBA with $4,000", "Help"]}
      />
    </div>
  );
}

function Message({ message, latest }: { message: ChatMessage; latest: boolean }) {
  const { confirm, busy } = useChat();
  if (message.from === "user") {
    return (
      <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-plum px-4 py-2.5 wrap-anywhere text-white">
        {message.text}
      </p>
    );
  }
  const { text, proposal, confirmed = false, suggestions = [] } = message;
  return (
    <div>
      <p>{text}</p>
      {proposal && (
        <DecisionCard
          proposal={proposal}
          active={latest}
          confirmed={confirmed}
          busy={busy}
          onConfirm={() => confirm(proposal)}
        />
      )}
      {latest && <Suggestions suggestions={suggestions} />}
    </div>
  );
}

function Suggestions({ suggestions }: { suggestions: string[] }) {
  const { ask, busy } = useChat();
  if (suggestions.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {suggestions.map((suggestion) => (
        <button
          key={suggestion}
          type="button"
          disabled={busy}
          onClick={() => ask(suggestion)}
          className="rounded-full bg-lilac px-3 py-1.5 text-left text-sm font-semibold text-plum transition-colors hover:bg-lilac-deep disabled:cursor-not-allowed disabled:text-muted"
        >
          {suggestion}
        </button>
      ))}
    </div>
  );
}
