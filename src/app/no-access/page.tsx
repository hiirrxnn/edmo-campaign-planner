import { Lock } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Brand } from "@/components/shell/brand";
import { SwitchUserButton } from "@/components/shell/session-buttons";
import { canUsePlanner, ROLE_LABELS } from "@/domain/roles";
import { currentUser } from "@/server/page-access";

export const metadata: Metadata = { title: "No access" };

export default async function NoAccessPage() {
  const user = await currentUser();
  if (!user) redirect("/");
  if (canUsePlanner(user.role)) redirect("/plans");

  return (
    <main className="flex min-h-dvh flex-col p-8 sm:p-12">
      <Brand className="text-plum" />
      <div className="m-auto max-w-lg py-16">
        <span className="flex size-12 items-center justify-center rounded-full bg-lilac text-plum">
          <Lock aria-hidden className="size-6" />
        </span>
        <h1 className="mt-6 text-3xl">The planner is for the marketing team</h1>
        <p className="mt-4 text-muted">
          You’re signed in as {user.name}, {ROLE_LABELS[user.role].toLowerCase()}. Your role can’t open plans, drafts or the
          audit log. If you need something promoted, ask someone in Marketing to plan it.
        </p>
        <div className="mt-8">
          <SwitchUserButton />
        </div>
      </div>
    </main>
  );
}
