import { NextResponse } from "next/server";
import { getCurrentUserId } from "./auth";

export async function getAuthUserId(): Promise<string | NextResponse> {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "No user selected" }, { status: 401 });
  }
  return userId;
}
