import Assignment from "../models/assignment.model.js";
import Submission from "../models/submission.model.js";
import courseModel from "../models/course.model.js";
import enrollmentModel from "../models/enrollment.model.js";

const getCourseAccess = async (courseId, req, res, ownerOnly = false) => {
  const course = await courseModel.findById(courseId);
  if (!course) {
    res.status(404).json({ message: "Course not found" });
    return null;
  }

  const isOwner =
    req.user.role === "admin" ||
    course.createdBy?.toString() === req.user.id;

  if (ownerOnly && !isOwner) {
    res.status(403).json({ message: "Only the course instructor can manage assignments." });
    return null;
  }

  if (
    !ownerOnly &&
    !isOwner &&
    !(await enrollmentModel.exists({
      studentId: req.user.id,
      courseId,
    }))
  ) {
    res.status(403).json({ message: "Enroll in this course to access assignments." });
    return null;
  }

  return { course, isOwner };
};

const isLateSubmission = (dueAt, submittedAt) =>
  Boolean(dueAt && submittedAt.getTime() > new Date(dueAt).getTime());

const isPastDue = (dueAt) =>
  Boolean(dueAt && new Date(dueAt).getTime() < Date.now());

export const getMyAssignments = async (req, res, next) => {
  try {
    const enrollments = await enrollmentModel
      .find({ studentId: req.user.id })
      .select("courseId");
    const courseIds = enrollments.map((enrollment) => enrollment.courseId);
    const assignments = await Assignment.find({ courseId: { $in: courseIds } })
      .populate("courseId", "title")
      .sort({ dueAt: 1, createdAt: -1 })
      .lean();
    const assignmentIds = assignments.map((assignment) => assignment._id);
    const submissions = assignmentIds.length
      ? await Submission.find({
          assignmentId: { $in: assignmentIds },
          studentId: req.user.id,
        }).lean()
      : [];
    const submissionByAssignment = new Map(
      submissions.map((submission) => [
        submission.assignmentId.toString(),
        submission,
      ]),
    );

    return res.status(200).json({
      success: true,
      data: assignments.map((assignment) => {
        const submission = submissionByAssignment.get(
          assignment._id.toString(),
        );
        return {
          ...assignment,
          isPastDue: isPastDue(assignment.dueAt),
          courseTitle: assignment.courseId?.title || "Course",
          courseId: assignment.courseId?._id,
          submission: submission
            ? {
                ...submission,
                late: isLateSubmission(
                  assignment.dueAt,
                  submission.submittedAt,
                ),
              }
            : null,
        };
      }),
    });
  } catch (error) {
    next(error);
  }
};

export const getCourseAssignments = async (req, res, next) => {
  try {
    const access = await getCourseAccess(req.params.courseId, req, res);
    if (!access) return;

    const assignments = await Assignment.find({
      courseId: req.params.courseId,
    })
      .sort({ dueAt: 1, createdAt: -1 })
      .lean();
    const assignmentIds = assignments.map((assignment) => assignment._id);

    if (!assignmentIds.length) {
      return res.status(200).json({ success: true, data: [] });
    }

    if (access.isOwner) {
      const counts = await Submission.aggregate([
        { $match: { assignmentId: { $in: assignmentIds } } },
        { $group: { _id: "$assignmentId", count: { $sum: 1 } } },
      ]);
      const countByAssignment = new Map(
        counts.map(({ _id, count }) => [_id.toString(), count]),
      );
      return res.status(200).json({
        success: true,
        data: assignments.map((assignment) => ({
          ...assignment,
          isPastDue: isPastDue(assignment.dueAt),
          submissionCount:
            countByAssignment.get(assignment._id.toString()) || 0,
        })),
      });
    }

    const submissions = await Submission.find({
      assignmentId: { $in: assignmentIds },
      studentId: req.user.id,
    }).lean();
    const submissionByAssignment = new Map(
      submissions.map((submission) => [
        submission.assignmentId.toString(),
        submission,
      ]),
    );

    return res.status(200).json({
      success: true,
      data: assignments.map((assignment) => {
        const submission = submissionByAssignment.get(
          assignment._id.toString(),
        );
        return {
          ...assignment,
          isPastDue: isPastDue(assignment.dueAt),
          submission: submission
            ? {
                ...submission,
                late: isLateSubmission(
                  assignment.dueAt,
                  submission.submittedAt,
                ),
              }
            : null,
        };
      }),
    });
  } catch (error) {
    next(error);
  }
};

export const createAssignment = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const access = await getCourseAccess(courseId, req, res, true);
    if (!access) return;

    const { title, description, dueAt, points = 100 } = req.body;
    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 140 ||
      typeof description !== "string" ||
      !description.trim() ||
      description.trim().length > 5000
    ) {
      return res.status(400).json({
        message:
          "Provide an assignment title (140 characters max) and instructions (5,000 characters max).",
      });
    }

    const numericPoints = Number(points);
    if (!Number.isFinite(numericPoints) || numericPoints < 0) {
      return res.status(400).json({ message: "Points must be zero or more." });
    }

    let parsedDueAt = null;
    if (dueAt !== undefined && dueAt !== null && dueAt !== "") {
      parsedDueAt = new Date(dueAt);
      if (Number.isNaN(parsedDueAt.getTime())) {
        return res.status(400).json({ message: "Please provide a valid due date." });
      }
    }

    const assignment = await Assignment.create({
      courseId,
      createdBy: req.user.id,
      title: title.trim(),
      description: description.trim(),
      dueAt: parsedDueAt,
      points: numericPoints,
    });

    return res.status(201).json({
      success: true,
      message: "Assignment created successfully.",
      data: assignment,
    });
  } catch (error) {
    next(error);
  }
};

export const submitAssignment = async (req, res, next) => {
  try {
    const { courseId, assignmentId } = req.params;
    const assignment = await Assignment.findOne({ _id: assignmentId, courseId });
    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found." });
    }

    const enrollment = await enrollmentModel.exists({
      studentId: req.user.id,
      courseId,
    });
    if (!enrollment) {
      return res.status(403).json({
        message: "Enroll in this course before submitting assignments.",
      });
    }

    if (typeof req.body.content !== "string" || !req.body.content.trim()) {
      return res.status(400).json({ message: "Submission text is required." });
    }
    if (req.body.content.trim().length > 10000) {
      return res.status(400).json({
        message: "Submission text must be 10,000 characters or fewer.",
      });
    }

    const submittedAt = new Date();
    let submission;
    try {
      submission = await Submission.findOneAndUpdate(
        {
          assignmentId,
          studentId: req.user.id,
          gradedAt: null,
        },
        {
          $set: {
            courseId,
            content: req.body.content.trim(),
            submittedAt,
          },
        },
        {
          upsert: true,
          returnDocument: "after",
          runValidators: true,
          setDefaultsOnInsert: true,
        },
      );
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({
          message:
            "This submission was changed in another session. Refresh and try again.",
        });
      }
      throw error;
    }

    return res.status(200).json({
      success: true,
      message: "Assignment submitted successfully.",
      data: {
        ...submission.toObject(),
        late: isLateSubmission(assignment.dueAt, submittedAt),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAssignmentSubmissions = async (req, res, next) => {
  try {
    const access = await getCourseAccess(
      req.params.courseId,
      req,
      res,
      true,
    );
    if (!access) return;

    const assignment = await Assignment.findOne({
      _id: req.params.assignmentId,
      courseId: req.params.courseId,
    });
    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found." });
    }

    const submissions = await Submission.find({
      assignmentId: assignment._id,
    })
      .populate("studentId", "name email")
      .sort({ submittedAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: submissions.map((submission) => ({
        ...submission,
        late: isLateSubmission(assignment.dueAt, submission.submittedAt),
      })),
    });
  } catch (error) {
    next(error);
  }
};

export const reviewAssignmentSubmission = async (req, res, next) => {
  try {
    const access = await getCourseAccess(
      req.params.courseId,
      req,
      res,
      true,
    );
    if (!access) return;

    const assignment = await Assignment.findOne({
      _id: req.params.assignmentId,
      courseId: req.params.courseId,
    });
    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found." });
    }

    const gradeInput = req.body.grade;
    const grade = Number(gradeInput);
    if (
      (typeof gradeInput !== "number" &&
        (typeof gradeInput !== "string" || !gradeInput.trim())) ||
      !Number.isFinite(grade) ||
      grade < 0 ||
      grade > assignment.points
    ) {
      return res.status(400).json({
        message: `Grade must be between 0 and ${assignment.points}.`,
      });
    }
    if (
      req.body.feedback !== undefined &&
      (typeof req.body.feedback !== "string" ||
        req.body.feedback.length > 5000)
    ) {
      return res.status(400).json({
        message: "Feedback must be text with 5,000 characters or fewer.",
      });
    }

    const submission = await Submission.findOne({
      _id: req.params.submissionId,
      assignmentId: assignment._id,
    });
    if (!submission) {
      return res.status(404).json({ message: "Submission not found." });
    }

    submission.grade = grade;
    submission.feedback = (req.body.feedback || "").trim();
    submission.gradedAt = new Date();
    await submission.save();

    return res.status(200).json({
      success: true,
      message: "Submission reviewed successfully.",
      data: submission,
    });
  } catch (error) {
    next(error);
  }
};
