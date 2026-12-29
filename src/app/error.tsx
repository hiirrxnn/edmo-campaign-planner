"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-6 py-24">
      <h1 className="text-3xl">This page couldn’t load</h1>
      <p className="mt-4 mb-8 text-muted">Your saved work is safe. Try again, and if it keeps happening, check the server log.</p>
      <Button variant="primary" onClick={reset}>
        Try again
      </Button>
    </main>
  );
}
