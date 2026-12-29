"use client";

import { ArrowUp } from "lucide-react";
import { useState, type FormEvent } from "react";
import { inputStyle } from "@/components/ui/field";
import { useChat } from "./chat-context";

export function ChatInput({ placeholder, autoFocus }: { placeholder: string; autoFocus?: boolean }) {
  const { ask, busy } = useChat();
  const [text, setText] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || text.trim() === "") return;
    setText("");
    void ask(text.trim());
  }

  return (
    <form onSubmit={submit} className="relative">
      <input
        type="text"
        value={text}
        maxLength={500}
        autoFocus={autoFocus}
        aria-label="Message the planner"
        placeholder={placeholder}
        onChange={(event) => setText(event.target.value)}
        className={`${inputStyle} h-12 pr-13`}
      />
      <button
        type="submit"
        aria-label="Send"
        disabled={busy || text.trim() === ""}
        className="absolute top-1.5 right-1.5 flex size-9 items-center justify-center rounded-md bg-plum text-white transition-colors hover:bg-plum-dark disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
      >
        <ArrowUp aria-hidden className="size-5" />
      </button>
    </form>
  );
}
