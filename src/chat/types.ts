import type { Brief } from "@/domain/brief";

/** What the chat remembers between messages. The browser keeps it and sends it along, so the server stays stateless. */
export interface ChatMemory {
  /** A brief that is still missing something. */
  brief?: Partial<Brief>;
  /** The draft we were just talking about, for "regenerate it". */
  assetId?: string;
}

/**
 * Something the chat suggests doing. The request goes to the same API the
 * screens use, and only when the user presses the confirm button.
 */
export interface Proposal {
  title: string;
  details: { label: string; value: string }[];
  confirmLabel: string;
  /** Approvals and launches get the green button. */
  tone: "approve" | "primary";
  request: { method: "POST" | "PUT" | "PATCH"; url: string; body?: unknown };
  /** What to say once it has worked: "Approved the Email." */
  done: string;
}

export interface ChatReply {
  text: string;
  proposal?: Proposal;
  /** Things the user might say next. */
  suggestions?: string[];
  memory?: ChatMemory;
}
