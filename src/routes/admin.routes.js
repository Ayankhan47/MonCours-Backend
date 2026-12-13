
import express from "express";
import verifyToken from "../middleware/verifyToken.js";
import identifyRole from "../middleware/identifyRole.js";

import {
  getDashboardOverview,
  getPendingInstructors,
  approveInstructor,
  rejectInstructor,
  getUsers,
} from "../controllers/admin.controller.js";

const router = express.Router();

router.get("/overview", verifyToken, identifyRole("admin"), getDashboardOverview);
router.get("/users", verifyToken, identifyRole("admin"), getUsers);

router.get(
  "/instructors/pending",
  verifyToken,
  identifyRole("admin"),
  getPendingInstructors
);

router.patch(
  "/instructors/:userId/approve",
  verifyToken,
  identifyRole("admin"),
  approveInstructor
);

router.patch(
  "/instructors/:userId/reject",
  verifyToken,
  identifyRole("admin"),
  rejectInstructor
);

export default router;
