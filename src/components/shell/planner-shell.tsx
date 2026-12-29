"use client";

import { LayoutList, MessageSquareText, ScrollText, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ChatProvider, useChat } from "@/components/chat/chat-context";
import { ChatPanel } from "@/components/chat/chat-panel";
import { ROLE_LABELS, type User } from "@/domain/roles";
import { Avatar } from "./avatar";
import { Brand } from "./brand";
import { SwitchUserButton } from "./session-buttons";

const PAGES = [
  { href: "/plans", label: "Plans", icon: LayoutList },
  { href: "/audit", label: "Audit log", icon: ScrollText },
];

/** The frame around every planner page: navigation, the page itself and the chat. */
export function PlannerShell({ user, children }: { user: User; children: ReactNode }) {
  return (
    <ChatProvider>
      <div className="min-h-dvh lg:flex">
        <header className="flex items-center gap-4 border-b border-line bg-surface px-4 py-3 lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:flex-col lg:items-stretch lg:border-r lg:border-b-0 lg:p-5">
          <Link href="/plans" className="mr-auto text-plum lg:mr-0 lg:mb-6">
            <Brand />
          </Link>
          <Navigation />
          <div className="hidden lg:mt-auto lg:block">
            <SignedInAs user={user} />
          </div>
        </header>
        <main className="@container min-w-0 flex-1">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">{children}</div>
        </main>
        {/* Small screens have no room for this in the top bar. */}
        <footer className="border-t border-line px-4 py-5 sm:px-8 lg:hidden">
          <SignedInAs user={user} />
        </footer>
        <ChatPanel />
      </div>
    </ChatProvider>
  );
}

function SignedInAs({ user }: { user: User }) {
  return (
    <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-start">
      <div className="flex items-center gap-3">
        <Avatar name={user.name} />
        <div className="min-w-0">
          <p className="truncate font-semibold">{user.name}</p>
          <p className="text-sm text-muted">{ROLE_LABELS[user.role]}</p>
        </div>
      </div>
      <SwitchUserButton />
    </div>
  );
}

function Navigation() {
  const pathname = usePathname();
  const { open, setOpen } = useChat();
  return (
    <nav aria-label="Planner" className="flex gap-1 lg:flex-col">
      {PAGES.map(({ href, label, icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname.startsWith(href) ? "page" : undefined}
          className={`${itemStyle} ${pathname.startsWith(href) ? "bg-lilac text-plum" : idleStyle}`}
        >
          <NavigationContent icon={icon} label={label} />
        </Link>
      ))}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`${itemStyle} ${open ? "text-plum" : idleStyle}`}
      >
        <NavigationContent icon={MessageSquareText} label="Chat" />
      </button>
    </nav>
  );
}

const itemStyle = "flex items-center gap-3 rounded-lg px-3 py-2 font-semibold transition-colors";
const idleStyle = "text-muted hover:bg-canvas hover:text-ink";

function NavigationContent({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <>
      <Icon aria-hidden className="size-5" />
      <span className="max-sm:sr-only">{label}</span>
    </>
  );
}
