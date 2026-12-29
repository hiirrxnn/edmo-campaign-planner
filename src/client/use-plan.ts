"use client";

import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import type { PlanView } from "@/domain/plan";
import type { ErrorBody } from "@/server/http";
import { api, ApiError, get, toErrorBody } from "./api";

const planUrl = (planId: string) => `/api/plans/${planId}`;

/**
 * The plan as last seen from the server. The workspace and the chat read the
 * same cached copy, so a change made in one shows up in the other. It also
 * refreshes when the window regains focus, in case a colleague changed it.
 */
export function usePlan(initial: PlanView): PlanView {
  const { data } = useSWR<PlanView>(planUrl(initial.id), get, { fallbackData: initial });
  return data ?? initial;
}

/** Sends a change to the API. The answer is always the whole updated plan, which replaces the cached copy. */
export function usePlanChange() {
  const { mutate } = useSWRConfig();
  return async (method: string, url: string, body?: unknown): Promise<PlanView> => {
    try {
      const plan = await api<PlanView>(method, url, body);
      await mutate(planUrl(plan.id), plan, { revalidate: false });
      void mutate("/api/plans");
      return plan;
    } catch (failure) {
      // Someone else changed the plan first, so load their version.
      if (failure instanceof ApiError && failure.status === 409) {
        void mutate((key) => String(key).startsWith("/api/plans"));
      }
      throw failure;
    }
  };
}

/** The same, for a component that shows progress and errors next to its button. */
export function usePlanRequest() {
  const change = usePlanChange();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ErrorBody | null>(null);

  /** Resolves to the updated plan, or to null if it failed and `error` says why. */
  async function send(method: string, url: string, body?: unknown): Promise<PlanView | null> {
    setPending(true);
    setError(null);
    try {
      return await change(method, url, body);
    } catch (failure) {
      setError(toErrorBody(failure));
      return null;
    } finally {
      setPending(false);
    }
  }

  return { send, pending, error, clearError: () => setError(null) };
}
