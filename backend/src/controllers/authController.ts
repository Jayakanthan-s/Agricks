import { Request, Response } from "express";
import { prisma } from "../config/db.js";
import { uploadImage } from "../config/cloudinary.js";

// Helper to determine the email and profile from credentialToken
async function verifyGoogleToken(credentialToken: string) {
  // If it's a mock local developer token, return simulated details
  if (credentialToken.startsWith("mock-google-token-")) {
    const usernamePart = credentialToken.replace("mock-google-token-", "");
    const email = usernamePart.includes("@") ? usernamePart : `${usernamePart}@gmail.com`;
    const name = email.split("@")[0].charAt(0).toUpperCase() + email.split("@")[0].slice(1);
    return { email, name, avatar: "" };
  }

  // Real Google Sign-In verification endpoint lookup
  const googleResponse = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${credentialToken}`);
  if (!googleResponse.ok) {
    throw new Error("Invalid id_token from Google verification endpoint");
  }
  const data = await googleResponse.json() as any;
  return {
    email: data.email as string,
    name: (data.name || data.given_name || (data.email as string).split("@")[0]) as string,
    avatar: (data.picture || "") as string,
  };
}

export async function login(req: Request, res: Response): Promise<void> {
  const { username, password, role } = req.body;
  const dbRole = role === "Admin" ? "Admin" : "Researcher";

  try {
    // Hardcoded Admin Bypass
    if (username === "Rat" && password === "Ratfucker" && dbRole === "Admin") {
      let ratUser = await prisma.user.findFirst({
        where: { name: "Rat", role: "Admin" }
      });

      if (!ratUser) {
        ratUser = await prisma.user.create({
          data: {
            name: "Rat",
            email: "rat@agricks.admin.local",
            role: "Admin",
            avatar: "",
          }
        });
        // Set raw password
        await prisma.$runCommandRaw({
          update: "User",
          updates: [{ q: { _id: { $oid: ratUser.id } }, u: { $set: { password: "Ratfucker" } } }]
        });
      }

      // Generate standard project wrapper
      let membership = await prisma.projectMember.findFirst({
        where: { userId: ratUser.id },
        include: { project: true }
      });
      if (!membership) {
        const project = await prisma.project.create({
          data: { name: "Admin Dashboard", inviteCode: "admin-rat-override" }
        });
        await prisma.projectMember.create({
          data: { projectId: project.id, userId: ratUser.id, role: "Owner" }
        });
      }

      const token = `mock-jwt-token-for-admin-${ratUser.id}`;

      let ratProject = membership ? membership.project : null;
      if (!ratProject) {
        ratProject = await prisma.project.findFirst({
          where: { members: { some: { userId: ratUser.id } } }
        });
      }

      res.status(200).json({
        success: true,
        message: "Login successful",
        user: {
          id: ratUser.id,
          username: ratUser.name,
          email: ratUser.email,
          role: ratUser.role,
          activeProjectId: ratProject?.id,
          activeProjectName: ratProject?.name,
          hasPassword: true,
        },
        token,
      });
      return;
    }
    let user = await prisma.user.findFirst({
      where: {
        name: { equals: username, mode: 'insensitive' },
        role: dbRole,
      },
    });

    let isValid = false;

    if (user) {
      const rawUserDoc = await prisma.$runCommandRaw({
        find: "User",
        filter: { _id: { $oid: user.id } }
      }) as any;
      const userPassword = rawUserDoc?.cursor?.firstBatch?.[0]?.password;

      if (userPassword) {
        isValid = (userPassword === password);
      } else {
        if (dbRole === "Admin" && username.toLowerCase() === "admin" && password === "admin123") {
          isValid = true;
          await prisma.$runCommandRaw({
            update: "User",
            updates: [
              {
                q: { _id: { $oid: user.id } },
                u: { $set: { password: "admin123" } }
              }
            ]
          });
        } else if (dbRole === "Researcher" && username.toLowerCase() === "researcher" && password === "research123") {
          isValid = true;
          await prisma.$runCommandRaw({
            update: "User",
            updates: [
              {
                q: { _id: { $oid: user.id } },
                u: { $set: { password: "research123" } }
              }
            ]
          });
        }
      }
    } else {
      const isAdminDefault = dbRole === "Admin" && username.toLowerCase() === "admin" && password === "admin123";
      const isResearcherDefault = dbRole === "Researcher" && username.toLowerCase() === "researcher" && password === "research123";

      if (isAdminDefault || isResearcherDefault) {
        isValid = true;
        const email = `${username.toLowerCase()}@agricks.com`;

        user = await prisma.user.findUnique({
          where: { email }
        });

        if (!user) {
          user = await prisma.user.create({
            data: {
              email,
              name: username.charAt(0).toUpperCase() + username.slice(1),
              role: dbRole,
            },
          });
        }

        await prisma.$runCommandRaw({
          update: "User",
          updates: [
            {
              q: { _id: { $oid: user.id } },
              u: { $set: { password: password } }
            }
          ]
        });
      }
    }

    if (isValid && user) {
      let membership = await prisma.projectMember.findFirst({
        where: { userId: user.id },
        include: { project: true },
      });

      let project;
      if (!membership) {
        project = await prisma.project.create({
          data: {
            name: `${user.name}'s Project`,
            inviteCode: `invite-${Math.random().toString(36).substring(2, 9)}`,
          },
        });
        membership = await prisma.projectMember.create({
          data: {
            projectId: project.id,
            userId: user.id,
            role: "Owner",
          },
          include: { project: true },
        });
      } else {
        project = membership.project;
      }

      const rawUserDoc = await prisma.$runCommandRaw({
        find: "User",
        filter: { _id: { $oid: user.id } }
      }) as any;
      const dbPassword = rawUserDoc?.cursor?.firstBatch?.[0]?.password;

      res.status(200).json({
        success: true,
        message: "Login successful",
        user: {
          id: user.id,
          username: user.name,
          email: user.email,
          role: user.role,
          activeProjectId: project.id,
          activeProjectName: project.name,
          hasPassword: !!dbPassword,
        },
        token: `mock-jwt-token-for-${role.toLowerCase().replace(" ", "-")}-${user.id}`,
      });
      return;
    }

    res.status(401).json({
      success: false,
      message: "Invalid credentials. Use admin/admin123 for Admin or researcher/research123 for Research Team.",
    });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ success: false, message: err.message || "Failed to log in" });
  }
}

export async function googleLogin(req: Request, res: Response): Promise<void> {
  const { credentialToken } = req.body;

  if (!credentialToken) {
    res.status(400).json({ success: false, message: "Credential token is required" });
    return;
  }

  try {
    const { email, name, avatar } = await verifyGoogleToken(credentialToken);

    if (!email) {
      res.status(400).json({ success: false, message: "Could not retrieve email from Google token" });
      return;
    }

    // Find or create the user in the database
    let user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          name,
          avatar,
          role: "Researcher",
        },
      });
    }

    // Ensure user belongs to at least one project
    let membership = await prisma.projectMember.findFirst({
      where: { userId: user.id },
      include: { project: true },
    });

    let project;
    if (!membership) {
      const inviteCode = `invite-${Math.random().toString(36).substring(2, 9)}`;
      project = await prisma.project.create({
        data: {
          name: `${name}'s Project`,
          inviteCode,
        },
      });

      membership = await prisma.projectMember.create({
        data: {
          projectId: project.id,
          userId: user.id,
          role: "Owner",
        },
        include: { project: true },
      });
    } else {
      project = membership.project;
    }

    const rawUserDoc = await prisma.$runCommandRaw({
      find: "User",
      filter: { _id: { $oid: user.id } }
    }) as any;
    const dbPassword = rawUserDoc?.cursor?.firstBatch?.[0]?.password;

    res.status(200).json({
      success: true,
      message: "Google login successful",
      user: {
        id: user.id,
        username: user.name,
        email: user.email,
        avatar: user.avatar,
        role: user.role,
        activeProjectId: project.id,
        activeProjectName: project.name,
        hasPassword: !!dbPassword,
      },
      token: `mock-jwt-token-for-google-${user.id}`,
    });
  } catch (error: any) {
    console.error("Google Auth error:", error);
    res.status(500).json({ success: false, message: error.message || "Failed to authenticate Google user" });
  }
}

export async function updateProfile(req: Request, res: Response): Promise<void> {
  const { userId, username } = req.body;
  if (!userId) {
    res.status(400).json({ success: false, message: "User ID is required" });
    return;
  }

  try {
    if (username) {
      const existing = await prisma.user.findFirst({
        where: {
          name: { equals: username, mode: 'insensitive' },
          id: { not: userId }
        }
      });

      if (existing) {
        res.status(400).json({ success: false, message: "Username is not available. Please choose another." });
        return;
      }
    }

    let avatarUrl: string | undefined;

    if ((req as any).file) {
      try {
        const resultUrl = await uploadImage((req as any).file);
        avatarUrl = resultUrl;
      } catch (uploadObjError: any) {
        console.error("Failed to upload avatar:", uploadObjError);
        res.status(500).json({ success: false, message: "Failed to upload avatar" });
        return;
      }
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(username && { name: username }),
        ...(avatarUrl && { avatar: avatarUrl })
      },
    });

    const rawUserDoc = await prisma.$runCommandRaw({
      find: "User",
      filter: { _id: { $oid: updatedUser.id } }
    }) as any;
    const dbPassword = rawUserDoc?.cursor?.firstBatch?.[0]?.password;

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: {
        id: updatedUser.id,
        username: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        avatar: updatedUser.avatar,
        hasPassword: !!dbPassword,
      }
    });
  } catch (err: any) {
    console.error("updateProfile error:", err);
    res.status(500).json({ success: false, message: err.message || "Failed to update profile" });
  }
}

export async function updatePassword(req: Request, res: Response): Promise<void> {
  const { userId, currentPassword, newPassword } = req.body;
  if (!userId || !newPassword) {
    res.status(400).json({ success: false, message: "User ID and new password are required" });
    return;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      res.status(404).json({ success: false, message: "User not found" });
      return;
    }

    const rawUserDoc = await prisma.$runCommandRaw({
      find: "User",
      filter: { _id: { $oid: userId } }
    }) as any;
    const dbPassword = rawUserDoc?.cursor?.firstBatch?.[0]?.password;

    if (dbPassword) {
      if (!currentPassword) {
        res.status(400).json({ success: false, message: "Current password is required to change password" });
        return;
      }

      let isMatch = (dbPassword === currentPassword);
      if (!isMatch) {
        if (user.role === "Admin" && user.name === "admin" && currentPassword === "admin123") {
          isMatch = true;
        } else if (user.role === "Researcher" && user.name === "researcher" && currentPassword === "research123") {
          isMatch = true;
        }
      }

      if (!isMatch) {
        res.status(401).json({ success: false, message: "Current password does not match" });
        return;
      }
    }

    await prisma.$runCommandRaw({
      update: "User",
      updates: [
        {
          q: { _id: { $oid: userId } },
          u: { $set: { password: newPassword } }
        }
      ]
    });

    res.status(200).json({
      success: true,
      message: "Password updated successfully"
    });
  } catch (err: any) {
    console.error("updatePassword error:", err);
    res.status(500).json({ success: false, message: err.message || "Failed to update password" });
  }
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const { email } = req.body;
  if (!email) {
    res.status(400).json({ success: false, message: "Email is required" });
    return;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user) {
      res.status(404).json({ success: false, message: "User not found with this email" });
      return;
    }

    const token = `reset-${user.id}-${Date.now()}`;

    console.log("\n==========================================");
    console.log(`=== SIMULATED RESET LINK FOR GMAIL: ${email} ===`);
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    console.log(`Link: ${frontendUrl}/reset-password?token=${token}`);
    console.log("==========================================\n");

    res.status(200).json({
      success: true,
      message: "Verification reset link details simulated in system server logs.",
      token
    });
  } catch (err: any) {
    console.error("forgotPassword error:", err);
    res.status(500).json({ success: false, message: err.message || "Failed to initiate password reset" });
  }
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const { token, newPassword } = req.body;
  if (!token || !newPassword) {
    res.status(400).json({ success: false, message: "Token and new password are required" });
    return;
  }

  try {
    const parts = token.split("-");
    if (parts.length < 3 || parts[0] !== "reset") {
      res.status(400).json({ success: false, message: "Invalid reset token format" });
      return;
    }

    const userId = parts[1];
    const timestamp = parseInt(parts[2], 10);

    if (Date.now() - timestamp > 60 * 60 * 1000) {
      res.status(400).json({ success: false, message: "Reset token has expired" });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      res.status(404).json({ success: false, message: "User not found" });
      return;
    }

    await prisma.$runCommandRaw({
      update: "User",
      updates: [
        {
          q: { _id: { $oid: userId } },
          u: { $set: { password: newPassword } }
        }
      ]
    });

    res.status(200).json({
      success: true,
      message: "Password reset successfully"
    });
  } catch (err: any) {
    console.error("resetPassword error:", err);
    res.status(500).json({ success: false, message: err.message || "Failed to reset password" });
  }
}
