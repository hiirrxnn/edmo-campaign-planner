import Link from "next/link";
import { buttonStyle } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-6 py-24">
      <h1 className="text-3xl">This page doesn’t exist</h1>
      <p className="mt-4 mb-8 text-muted">The link may be old, or the plan may belong to another copy of the planner.</p>
      <Link href="/plans" className={buttonStyle({ variant: "primary" })}>
        Go to your plans
      </Link>
    </main>
  );
}
