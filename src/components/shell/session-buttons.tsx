"use client";

import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { api, toErrorBody } from "@/client/api";
import { Button } from "@/components/ui/button";
import { ErrorNotice } from "@/components/ui/error-notice";
import { canUsePlanner, type User } from "@/domain/roles";
import type { ErrorBody } from "@/server/http";
import { Avatar } from "./avatar";

// Both use a full page load, which clears anything the previous person had on screen.

export function SignInChoices({ users }: { users: User[] }) {
  const [error, setError] = useState<ErrorBody | null>(null);

  async function signIn(user: User) {
    try {
      await api("POST", "/api/session", { userId: user.id });
      window.location.assign(canUsePlanner(user.role) ? "/plans" : "/no-access");
    } catch (failure) {
      setError(toErrorBody(failure));
    }
  }

  return (
    <div className="space-y-3">
      {users.map((user) => (
        <button
          key={user.id}
          type="button"
          onClick={() => signIn(user)}
          className="group flex w-full items-center gap-4 rounded-xl border border-line bg-surface p-4 text-left transition-colors hover:border-plum"
        >
          <Avatar name={user.name} />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{user.name}</span>
            <span className="block text-sm text-muted">{user.title}</span>
            <span className="mt-1 block text-sm">
              {canUsePlanner(user.role) ? "Can plan, approve and launch" : "Has no access to the planner"}
            </span>
          </span>
          <ArrowRight aria-hidden className="size-5 text-muted transition-transform group-hover:translate-x-1 group-hover:text-plum" />
        </button>
      ))}
      <ErrorNotice error={error} />
    </div>
  );
}

export function SwitchUserButton() {
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    await api("DELETE", "/api/session").catch(() => undefined);
    window.location.assign("/");
  }

  return (
    <Button size="sm" busy={busy} onClick={signOut}>
      Switch user
    </Button>
  );
}
