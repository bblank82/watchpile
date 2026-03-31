import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generateLetterboxdCsv } from "@/lib/letterboxd";
import { getAuthUserId } from "@/lib/auth-utils";

export async function GET() {
  const userIdOrErr = await getAuthUserId();
  if (userIdOrErr instanceof NextResponse) return userIdOrErr;
  const userId = userIdOrErr;

  const items = await prisma.watchlistItem.findMany({
    where: { watched: true, userId },
    orderBy: { watchedAt: "desc" },
  });

  const csv = generateLetterboxdCsv(items);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="letterboxd-import.csv"',
    },
  });
}
