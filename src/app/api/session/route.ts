import { NextResponse } from "next/server";
import { z } from "zod";
import { notFound } from "@/server/errors";
import { errorResponse, readJson } from "@/server/http";
import { createSessionToken, findUser, SESSION_COOKIE, sessionCookieOptions } from "@/server/session";

const bodySchema = z.object({ userId: z.string() });

/** Demo sign-in: choose one of the seeded people. Single sign-on would replace this file. */
export async function POST(request: Request) {
  try {
    const { userId } = bodySchema.parse(await readJson(request));
    const user = await findUser(userId);
    if (!user) throw notFound("user");
    const response = NextResponse.json(user);
    response.cookies.set(SESSION_COOKIE, createSessionToken(user.id), sessionCookieOptions);
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}

export function DELETE() {
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
  return response;
}
