import { Request, Response } from "express";
import { prisma } from "../config/db.js";

export async function getUserProjects(req: Request, res: Response): Promise<void> {
    try {
        const userId = req.params.userId as string;
        if (!userId) {
            res.status(400).json({ error: "UserId is required" });
            return;
        }

        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (user?.role === "Admin") {
            const projects = await prisma.project.findMany({
                include: {
                    members: {
                        include: {
                            user: true,
                        },
                    },
                },
            });
            res.json(projects);
            return;
        }

        const memberships = await prisma.projectMember.findMany({
            where: { userId },
            include: {
                project: {
                    include: {
                        members: {
                            include: {
                                user: true,
                            },
                        },
                    },
                },
            },
        });

        const projects = memberships.map((m: any) => m.project);
        res.json(projects);
    } catch (error: any) {
        res.status(500).json({ error: "Failed to fetch projects", details: error.message });
    }
}

export async function createProject(req: Request, res: Response): Promise<void> {
    try {
        const { name, userId } = req.body;
        if (!name || !userId) {
            res.status(400).json({ error: "Project name and userId are required" });
            return;
        }

        const inviteCode = `invite-${Math.random().toString(36).substring(2, 9)}`;
        const project = await prisma.project.create({
            data: {
                name,
                inviteCode,
            },
        });

        await prisma.projectMember.create({
            data: {
                projectId: project.id,
                userId,
                role: "Owner",
            },
        });

        res.status(201).json(project);
    } catch (error: any) {
        res.status(500).json({ error: "Failed to create project", details: error.message });
    }
}

export async function joinProjectByInviteCode(req: Request, res: Response): Promise<void> {
    try {
        const inviteCode = req.params.inviteCode as string;
        const { userId } = req.body;

        if (!inviteCode || !userId) {
            res.status(400).json({ error: "Invite code and userId are required" });
            return;
        }

        const project = await prisma.project.findUnique({
            where: { inviteCode },
        });

        if (!project) {
            res.status(404).json({ error: "Project not found with this invite code" });
            return;
        }

        // Check if user is already a member
        const existingMember = await prisma.projectMember.findFirst({
            where: {
                projectId: project.id,
                userId,
            },
        });

        if (existingMember) {
            res.status(200).json({ message: "Already a member of this project", project });
            return;
        }

        await prisma.projectMember.create({
            data: {
                projectId: project.id,
                userId,
                role: "Member",
            },
        });

        res.status(200).json({ message: "Successfully joined project", project });
    } catch (error: any) {
        res.status(500).json({ error: "Failed to join project", details: error.message });
    }
}

export async function getProjectMembers(req: Request, res: Response): Promise<void> {
    try {
        const projectId = req.params.id as string;
        if (!projectId) {
            res.status(400).json({ error: "Project id is required" });
            return;
        }

        const members = await prisma.projectMember.findMany({
            where: { projectId },
            include: {
                user: true,
            },
        });

        res.json(members);
    } catch (error: any) {
        res.status(500).json({ error: "Failed to fetch project members", details: error.message });
    }
}

export async function deleteProject(req: Request, res: Response): Promise<void> {
    try {
        const projectId = req.params.id as string;
        const { userId } = req.body;

        if (!projectId || !userId) {
            res.status(400).json({ error: "Project id and userId are required" });
            return;
        }

        const user = await prisma.user.findUnique({ where: { id: userId } });
        const isAdmin = user?.role === "Admin";

        if (!isAdmin) {
            const member = await prisma.projectMember.findFirst({
                where: {
                    projectId,
                    userId,
                    role: "Owner",
                },
            });

            if (!member) {
                res.status(403).json({ error: "Only the project owner can delete this workspace" });
                return;
            }
        }

        await prisma.project.delete({
            where: { id: projectId },
        });

        res.json({ message: "Workspace deleted successfully" });
    } catch (error: any) {
        res.status(500).json({ error: "Failed to delete workspace", details: error.message });
    }
}

export async function leaveProject(req: Request, res: Response): Promise<void> {
    try {
        const projectId = req.params.id as string;
        const { userId } = req.body;

        if (!projectId || !userId) {
            res.status(400).json({ error: "Project id and userId are required" });
            return;
        }

        const member = await prisma.projectMember.findFirst({
            where: {
                projectId,
                userId,
            },
        });

        if (!member) {
            res.status(404).json({ error: "You are not a member of this project" });
            return;
        }

        if (member.role === "Owner") {
            res.status(400).json({ error: "As owner, you cannot leave this project. You must delete it instead." });
            return;
        }

        await prisma.projectMember.delete({
            where: { id: member.id },
        });

        res.json({ message: "Successfully left the workspace" });
    } catch (error: any) {
        res.status(500).json({ error: "Failed to leave workspace", details: error.message });
    }
}

export async function updateProjectName(req: Request, res: Response): Promise<void> {
    try {
        const projectId = req.params.id as string;
        const { name, userId } = req.body;

        if (!projectId || !name || !userId) {
            res.status(400).json({ error: "Project id, name, and userId are required" });
            return;
        }

        const user = await prisma.user.findUnique({ where: { id: userId } });
        const isAdmin = user?.role === "Admin";

        if (!isAdmin) {
            const member = await prisma.projectMember.findFirst({
                where: {
                    projectId,
                    userId,
                    role: "Owner",
                },
            });

            if (!member) {
                res.status(403).json({ error: "Only the project owner can edit this workspace name" });
                return;
            }
        }

        const project = await prisma.project.update({
            where: { id: projectId },
            data: { name },
        });

        res.json(project);
    } catch (error: any) {
        res.status(500).json({ error: "Failed to update workspace name", details: error.message });
    }
}

export async function getProjectActivity(req: Request, res: Response): Promise<void> {
    try {
        const projectId = req.params.id as string;
        if (!projectId) {
            res.status(400).json({ error: "Project id is required" });
            return;
        }

        const activities = await prisma.activityLog.findMany({
            where: { projectId },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        avatar: true,
                        role: true,
                    },
                },
            },
            orderBy: { createdAt: "desc" },
            take: 50, // Limit to last 50 events to prevent massive payload loading
        });

        res.json(activities);
    } catch (error: any) {
        res.status(500).json({ error: "Failed to fetch project activities", details: error.message });
    }
}
