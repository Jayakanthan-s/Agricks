import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

// Global PrismaClient instance singleton
export const prisma: PrismaClient = global.prisma || new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  global.prisma = prisma;
}

import { Request } from "express";

// Ensure we surface initialization/connect problems (e.g., DATABASE_URL / Mongo auth)
// so 500s on routes like /api/materials include actionable backend logs.
let didAttemptConnect = false;
export async function ensurePrismaConnected() {
  if (didAttemptConnect) return;
  didAttemptConnect = true;
  try {
    await prisma.$connect();
  } catch (err) {
    console.error("[prisma] $connect() failed:", err);
    throw err;
  }
}

export async function getActiveProjectId(req: Request): Promise<string> {
  const headerId = req.headers["x-project-id"];
  if (headerId && typeof headerId === "string") return headerId;

  // Fallback: see if there is already a project
  const firstProject = await prisma.project.findFirst();
  if (firstProject) return firstProject.id;

  // Create default project if none exists (self-healing db fallback)
  const code = `invite-${Math.random().toString(36).substring(2, 9)}`;
  const defaultProj = await prisma.project.create({
    data: {
      name: "Default Agricks Project",
      inviteCode: code,
    },
  });
  return defaultProj.id;
}

export function getActiveUserId(req: Request): string | undefined {
  const authHeader = req.headers["authorization"];
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.substring(7);
    // Token structure: "mock-jwt-token-for-role-user.id"
    const match = token.match(/mock-jwt-token-for-.*-(.*)$/);
    if (match && match[1]) {
      return match[1];
    }
  }
  return undefined;
}
