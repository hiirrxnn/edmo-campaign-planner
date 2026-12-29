"use client";

import { DoorOpen, MapPinned, PencilLine, Presentation, Video, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { ZodError } from "zod";
import { usePlanRequest } from "@/client/use-plan";
import { Button, buttonStyle } from "@/components/ui/button";
import { ErrorNotice } from "@/components/ui/error-notice";
import { Field, inputStyle } from "@/components/ui/field";
import { parseBrief, type Brief } from "@/domain/brief";
import {
  AUDIENCE_IDS,
  AUDIENCES,
  EVENT_TYPE_IDS,
  EVENT_TYPES,
  PROGRAM_IDS,
  PROGRAMS,
  UNIVERSITY,
  type EventTypeId,
} from "@/domain/university";
import { changeDraft, toBriefInput, type BriefDraft } from "./brief-draft";
import { BudgetForecast } from "./budget-forecast";

const EVENT_ICONS: Record<EventTypeId, LucideIcon> = {
  webinar: Video,
  info_session: Presentation,
  open_house: DoorOpen,
  campus_tour: MapPinned,
  workshop: PencilLine,
};

interface BriefFormProps {
  initial: BriefDraft;
  /** Fills the form when the user asks for an example. */
  example?: BriefDraft;
  /** The plan being edited. Without one, the form creates a new plan. */
  planId?: string;
  /** The server's clock, so the page renders the same on both sides. */
  now: string;
  today: string;
}

type FieldErrors = Partial<Record<string, string>>;

export function BriefForm({ initial, example, planId, now, today }: BriefFormProps) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const { send, pending, error } = usePlanRequest();
  const serverErrors = Object.fromEntries((error?.fields ?? []).map(({ field, message }) => [field, message]));

  function change(changes: Partial<BriefDraft>) {
    setDraft((current) => changeDraft(current, changes));
    setErrors((current) => ({ ...current, ...Object.fromEntries(Object.keys(changes).map((key) => [key, undefined])) }));
  }

  function fillIn(brief: BriefDraft) {
    setDraft(brief);
    setErrors({});
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const problems = findProblems(draft, new Date());
    setErrors(problems);
    const [firstProblem] = Object.keys(problems);
    if (firstProblem) {
      form.current?.querySelector<HTMLElement>(`[name="${firstProblem}"]`)?.focus();
      return;
    }
    const plan = planId
      ? await send("PUT", `/api/plans/${planId}/brief`, toBriefInput(draft))
      : await send("POST", "/api/plans", toBriefInput(draft));
    if (plan) router.push(`/plans/${plan.id}`);
  }

  /** Everything an input needs to show its value, hint and error. */
  const input = (name: keyof BriefDraft) => {
    const message = errors[name] ?? serverErrors[name];
    return {
      field: { id: name, error: message },
      control: {
        id: name,
        name,
        value: draft[name],
        "aria-invalid": message ? true : undefined,
        "aria-describedby": `${name}-note`,
        className: inputStyle,
      },
    };
  };
  const title = input("title");
  const program = input("programId");
  const date = input("date");
  const time = input("time");
  const audience = input("audience");
  const goal = input("registrationGoal");
  const budget = input("paidBudget");
  const eventTypeError = errors.eventType ?? serverErrors.eventType;

  return (
    <div className="grid gap-6 @4xl:grid-cols-[minmax(0,1fr)_20rem] @4xl:items-start">
      <form
        ref={form}
        onSubmit={submit}
        noValidate
        className="relative rounded-2xl border border-line bg-surface p-5 sm:p-7"
      >
        {example && (
          <Button size="sm" variant="quiet" className="absolute top-4 right-4 sm:top-6" onClick={() => fillIn(example)}>
            Fill in an example
          </Button>
        )}
        <div className="space-y-6">
          <fieldset aria-describedby="eventType-note">
            <legend className="mb-1.5 font-semibold">Event type</legend>
            <div className="grid grid-cols-2 gap-2 @lg:grid-cols-3 @2xl:grid-cols-5">
              {EVENT_TYPE_IDS.map((id) => {
                const Icon = EVENT_ICONS[id];
                return (
                  <label
                    key={id}
                    className="flex cursor-pointer flex-col gap-2 rounded-lg border border-field p-3 text-sm font-medium transition-colors hover:border-plum has-checked:border-plum has-checked:bg-lilac has-checked:text-plum has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-plum"
                  >
                    <input
                      type="radio"
                      name="eventType"
                      value={id}
                      checked={draft.eventType === id}
                      onChange={() => change({ eventType: id })}
                      className="sr-only"
                    />
                    <Icon aria-hidden className="size-5" />
                    {EVENT_TYPES[id].label}
                  </label>
                );
              })}
            </div>
            {eventTypeError && (
              <p id="eventType-note" className="mt-1.5 text-sm font-medium text-danger">
                {eventTypeError}
              </p>
            )}
          </fieldset>

          <div className="grid gap-6 @xl:grid-cols-2">
            <Field {...program.field} label="Program">
              <select
                {...program.control}
                onChange={(event) => change({ programId: event.target.value as BriefDraft["programId"] })}
              >
                <option value="">Choose a program</option>
                {PROGRAM_IDS.map((id) => (
                  <option key={id} value={id}>
                    {PROGRAMS[id].name}
                  </option>
                ))}
              </select>
            </Field>
            <Field {...audience.field} label="Audience">
              <select
                {...audience.control}
                onChange={(event) => change({ audience: event.target.value as BriefDraft["audience"] })}
              >
                <option value="">Choose an audience</option>
                {AUDIENCE_IDS.map((id) => (
                  <option key={id} value={id}>
                    {AUDIENCES[id].label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field {...title.field} label="Event title" hint="Shown on the landing page and in the ads.">
            <input {...title.control} type="text" onChange={(event) => change({ title: event.target.value })} />
          </Field>

          <div className="grid gap-6 @xl:grid-cols-2">
            <Field {...date.field} label="Date">
              <input {...date.control} type="date" min={today} onChange={(event) => change({ date: event.target.value })} />
            </Field>
            <Field {...time.field} label={`Start time (${UNIVERSITY.timeZoneLabel})`}>
              <input {...time.control} type="time" onChange={(event) => change({ time: event.target.value })} />
            </Field>
          </div>

          <div className="grid gap-6 @xl:grid-cols-2">
            <Field {...goal.field} label="Registration goal" hint="How many people should sign up?">
              <input
                {...goal.control}
                type="number"
                inputMode="numeric"
                min={1}
                onChange={(event) => change({ registrationGoal: event.target.value })}
              />
            </Field>
            <Field {...budget.field} label="Paid budget (US dollars)" hint="The most you want to spend on all campaigns.">
              <input
                {...budget.control}
                type="number"
                inputMode="numeric"
                min={0}
                step={50}
                onChange={(event) => change({ paidBudget: event.target.value })}
              />
            </Field>
          </div>
        </div>

        <ErrorNotice error={error} className="mt-6" />

        <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-line pt-6">
          <Button type="submit" variant="primary" busy={pending}>
            {planId ? "Save and refresh recommendations" : "Recommend campaigns"}
          </Button>
          <Link href={planId ? `/plans/${planId}` : "/plans"} className={buttonStyle({ variant: "quiet" })}>
            Cancel
          </Link>
        </div>
      </form>

      <aside className="rounded-2xl bg-lilac p-5 sm:p-6" aria-live="polite">
        <BudgetForecast brief={readBrief(draft, new Date(now))} now={new Date(now)} />
      </aside>
    </div>
  );
}

function readBrief(draft: BriefDraft, now: Date): Brief | null {
  try {
    return parseBrief(toBriefInput(draft), now);
  } catch {
    return null;
  }
}

function findProblems(draft: BriefDraft, now: Date): FieldErrors {
  try {
    parseBrief(toBriefInput(draft), now);
    return {};
  } catch (error) {
    if (!(error instanceof ZodError)) throw error;
    const problems: FieldErrors = {};
    for (const { path, message } of error.issues) problems[path.join(".")] ??= message;
    return problems;
  }
}
