import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { setCurrentUserId } from "@/lib/auth";

// GET /api/users — list all users
export async function GET() {
  const users = await prisma.user.findMany({
    orderBy: { name: "asc" },
    select: { id: true, email: true, name: true },
  });
  return NextResponse.json(users);
}

// POST /api/users — create a new user
export async function POST(request: NextRequest) {
  const { email, name } = await request.json();
  if (!email) {
    return NextResponse.json({ error: "email required" }, { status: 400 });
  }

  const user = await prisma.user.upsert({
    where: { email },
    update: { name: name ?? undefined },
    create: { email, name: name ?? null },
  });

  return NextResponse.json(user, { status: 201 });
}

// PATCH /api/users — switch current user (sets cookie)
export async function PATCH(request: NextRequest) {
  const { userId } = await request.json();
  if (!userId) {
    return NextResponse.json({ error: "userId required" }, { status: 400 });
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  await setCurrentUserId(userId);
  return NextResponse.json({ id: user.id, email: user.email, name: user.name });
}
