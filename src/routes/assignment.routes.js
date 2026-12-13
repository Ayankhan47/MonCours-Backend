import express from "express";
import verifyToken from "../middleware/verifyToken.js";
import identifyRole from "../middleware/identifyRole.js";
import validateObjectId from "../middleware/validateObjectId.js";
import {
  createAssignment,
  getAssignmentSubmissions,
  getCourseAssignments,
  getMyAssignments,
  reviewAssignmentSubmission,
  submitAssignment,
} from "../controllers/assignment.controller.js";

const router = express.Router();

router.get(
  "/mine",
  verifyToken,
  identifyRole("student", "instructor"),
  getMyAssignments,
);
router.get(
  "/courses/:courseId",
  verifyToken,
  identifyRole("student", "instructor", "admin"),
  validateObjectId("courseId"),
  getCourseAssignments,
);
router.post(
  "/courses/:courseId",
  verifyToken,
  identifyRole("instructor", "admin"),
  validateObjectId("courseId"),
  createAssignment,
);
router.post(
  "/courses/:courseId/:assignmentId/submission",
  verifyToken,
  identifyRole("student", "instructor"),
  validateObjectId("courseId", "assignmentId"),
  submitAssignment,
);
router.get(
  "/courses/:courseId/:assignmentId/submissions",
  verifyToken,
  identifyRole("instructor", "admin"),
  validateObjectId("courseId", "assignmentId"),
  getAssignmentSubmissions,
);
router.patch(
  "/courses/:courseId/:assignmentId/submissions/:submissionId",
  verifyToken,
  identifyRole("instructor", "admin"),
  validateObjectId("courseId", "assignmentId", "submissionId"),
  reviewAssignmentSubmission,
);

export default router;
