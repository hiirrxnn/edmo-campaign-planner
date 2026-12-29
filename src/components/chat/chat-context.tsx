"use client";

import { useParams, useRouter } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import { api, get, toErrorBody } from "@/client/api";
import { usePlanChange } from "@/client/use-plan";
import { nextStep } from "@/chat/next-step";
import type { ChatReply, Proposal } from "@/chat/types";
import type { Brief } from "@/domain/brief";
import type { PlanView } from "@/domain/plan";

export type ChatMessage =
  | { from: "user"; text: string }
  | ({ from: "planner"; confirmed?: boolean } & ChatReply);

interface ChatState {
  open: boolean;
  setOpen: (open: boolean) => void;
  messages: ChatMessage[];
  busy: boolean;
  /** Sends a message, opening the panel if it is closed. */
  ask: (text: string) => Promise<void>;
  /** Carries out the proposal on the latest message. */
  confirm: (proposal: Proposal) => Promise<void>;
  /** The draft that is open on screen. It is also the one the chat means by "it". */
  draftId: string | undefined;
  openDraft: (assetId: string) => void;
}

const ChatContext = createContext<ChatState | null>(null);

export function ChatProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { planId } = useParams<{ planId?: string }>();
  const change = usePlanChange();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [brief, setBrief] = useState<Partial<Brief>>();
  const [draftId, openDraft] = useState<string>();

  function answer(reply: ChatReply) {
    setMessages((current) => [...current, { from: "planner", ...reply }]);
    setBrief(reply.memory?.brief);
    if (reply.memory?.assetId) openDraft(reply.memory.assetId);
  }

  async function ask(text: string) {
    setOpen(true);
    setBusy(true);
    setMessages((current) => [...current, { from: "user", text }]);
    try {
      const memory = { brief, assetId: draftId };
      answer(await api<ChatReply>("POST", "/api/chat", { message: text, planId, memory }));
    } catch (failure) {
      const { message, fields } = toErrorBody(failure);
      answer({ text: fields[0]?.message ?? message, memory: { brief } });
    }
    setBusy(false);
  }

  async function confirm({ request, done }: Proposal) {
    setBusy(true);
    try {
      const plan = await change(request.method, request.url, request.body);
      setMessages((current) => current.with(-1, { ...current.at(-1)!, confirmed: true } as ChatMessage));
      const next = nextStep(plan, draftId);
      answer({ ...next, text: `${done} ${next.text}` });
      router.push(`/plans/${plan.id}`);
    } catch (failure) {
      const { message, reasons } = toErrorBody(failure);
      // The card no longer fits the plan, so follow the reason with a fresh one.
      const latest = planId ? await get<PlanView>(`/api/plans/${planId}`).catch(() => null) : null;
      const next = latest ? nextStep(latest, draftId) : { text: "", memory: { brief } };
      answer({ ...next, text: [message, ...reasons, next.text].join(" ").trim() });
    }
    setBusy(false);
  }

  return (
    <ChatContext value={{ open, setOpen, messages, busy, ask, confirm, draftId, openDraft }}>{children}</ChatContext>
  );
}

export function useChat(): ChatState {
  const chat = useContext(ChatContext);
  if (!chat) throw new Error("useChat needs a ChatProvider above it.");
  return chat;
}
