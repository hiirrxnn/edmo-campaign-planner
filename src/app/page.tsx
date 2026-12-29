import { redirect } from "next/navigation";
import { Brand } from "@/components/shell/brand";
import { SignInChoices } from "@/components/shell/session-buttons";
import { canUsePlanner } from "@/domain/roles";
import { UNIVERSITY } from "@/domain/university";
import { currentUser } from "@/server/page-access";
import { listUsers } from "@/server/session";

const STEPS = [
  ["Brief", "Describe the event, its goal and its budget."],
  ["Campaigns", "Choose from four to six recommended options."],
  ["Drafts", "Review the ads, the landing page and the form."],
  ["Launch", "Confirm once, when every draft is approved."],
];

export default async function SignInPage() {
  const user = await currentUser();
  if (user) redirect(canUsePlanner(user.role) ? "/plans" : "/no-access");
  const users = await listUsers();

  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="flex flex-col justify-between gap-12 bg-plum p-8 text-white sm:p-12">
        <Brand />
        <div>
          <h1 className="max-w-md text-3xl leading-tight sm:text-4xl">
            From event brief to live campaigns, approved by people
          </h1>
          <ol className="mt-8 max-w-md space-y-4">
            {STEPS.map(([name, description], i) => (
              <li key={name} className="flex gap-4">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white/15 text-sm font-semibold">
                  {i + 1}
                </span>
                <span>
                  <span className="font-semibold">{name}. </span>
                  {description}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <p className="max-w-md text-sm text-white/80">
          A prototype for {UNIVERSITY.name}. The people, programs and events are fictional, and launches are simulated.
        </p>
      </section>

      <section className="flex items-center p-6 sm:p-12">
        <div className="mx-auto w-full max-w-md">
          <h2 className="text-2xl">Who is signing in?</h2>
          <p className="mt-2 mb-6 text-muted">This demo has no passwords. Choose a person to see what their role can do.</p>
          <SignInChoices users={users} />
        </div>
      </section>
    </main>
  );
}
