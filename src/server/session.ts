import { createHmac, timingSafeEqual } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { canUsePlanner, type User } from "@/domain/roles";
import { recordAudit } from "./audit";
import { getDb } from "./db/client";
import { users } from "./db/schema";
import { forbidden, notSignedIn } from "./errors";

/**
 * Sign-in for the demo: a cookie holding the user's ID and an expiry, signed so
 * it can't be edited. The role is never in the cookie. It is read from the
 * database on every request, so a role change takes effect at once.
 */

export const SESSION_COOKIE = "planner_session";
const SESSION_HOURS = 12;

function secret(): string {
  const { SESSION_SECRET, NODE_ENV } = process.env;
  if (SESSION_SECRET) return SESSION_SECRET;
  if (NODE_ENV === "production") throw new Error("SESSION_SECRET is not set.");
  return "development-only-secret";
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function createSessionToken(userId: string, now = Date.now()): string {
  const payload = `${userId}.${now + SESSION_HOURS * 3_600_000}`;
  return `${payload}.${sign(payload)}`;
}

/** Returns the user ID, or null if the token is missing, edited or expired. */
export function readSessionToken(token: string | undefined, now = Date.now()): string | null {
  const [userId, expiry, signature] = token?.split(".") ?? [];
  if (!userId || !expiry || !signature) return null;
  const expected = Buffer.from(sign(`${userId}.${expiry}`));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  return Number(expiry) > now ? userId : null;
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_HOURS * 3600,
} as const;

export async function findUser(userId: string): Promise<User | null> {
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  return user ?? null;
}

export async function listUsers(): Promise<User[]> {
  const db = await getDb();
  return db.select().from(users).orderBy(desc(users.role), users.name);
}

/** The signed-in user for a session token, or null. */
export async function getUser(token: string | undefined): Promise<User | null> {
  const userId = readSessionToken(token);
  return userId ? findUser(userId) : null;
}

declare const plannerAccess: unique symbol;

/**
 * A user whose role has been checked. Every planner operation asks for one, and
 * authorizePlanner() is the only way to get one, so code that forgets the role
 * check does not compile.
 */
export type PlannerUser = User & { readonly [plannerAccess]: true };

/** Lets marketing users in. Signed-in users who are turned away are logged with what they tried. */
export async function authorizePlanner(user: User | null, attempt: string): Promise<PlannerUser> {
  if (!user) throw notSignedIn();
  if (!canUsePlanner(user.role)) {
    const summary = `Was refused access to ${attempt}`;
    await recordAudit(await getDb(), user, null, [{ action: "access.denied", summary }]);
    throw forbidden();
  }
  return user as PlannerUser;
}
