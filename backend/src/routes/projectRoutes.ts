import { Router } from "express";
import {
    getUserProjects,
    createProject,
    joinProjectByInviteCode,
    getProjectMembers,
    deleteProject,
    leaveProject,
    updateProjectName,
} from "../controllers/projectController.js";

const router = Router();

router.get("/user/:userId", getUserProjects);
router.post("/", createProject);
router.post("/join/:inviteCode", joinProjectByInviteCode);
router.get("/:id/members", getProjectMembers);
router.delete("/:id", deleteProject);
router.post("/:id/leave", leaveProject);
router.put("/:id", updateProjectName);

export default router;
