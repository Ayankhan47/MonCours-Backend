import enrollmentModel from "../models/enrollment.model.js";
import courseModel from "../models/course.model.js";
import lectureModel from "../models/lecture.model.js";

export const enrollCourse = async (req, res, next) => {
  const { courseId } = req.params;
  try {
    const course = await courseModel.findById(courseId);
    if (!course) {
      return res.status(404).json({
        message: "Course not found",
      });
    }
    const alreadyEnrolled = await enrollmentModel.findOne({
      studentId: req.user.id,
      courseId: courseId,
    });
    if (alreadyEnrolled) {
      return res.status(400).json({
        message: "You are already enrolled in this course",
      });
    }
    const enrollment = await enrollmentModel.create({
      studentId: req.user.id,
      courseId: courseId,
    });
    res.status(201).json({
      message: "Enrolled Successfully",
      data: enrollment,
    });
  } catch (error) {
    next(error);
  }
};
export const getEnrolledCourses = async (req, res, next) => {
  try {
    const enrollments = await enrollmentModel
      .find({ studentId: req.user.id })
      .populate({
        path: "courseId",
        select: "title description price category thumbnail createdBy",
        populate: {
          path: "createdBy",
          select: "name",
        },
      });

    res.status(200).json({
      count: enrollments.length,
      message: "Enrolled course fetched successfully",
      data: enrollments,
    });
  } catch (error) {
   if (error.code === 11000) {
     const duplicateEnrollmentError = new Error("You are already enrolled in this course");
     duplicateEnrollmentError.statusCode = 409;
     return next(duplicateEnrollmentError);
   }
   next(error);
  }
};
export const unenrollCourse = async (req, res, next) => {
  try {
    const course = await courseModel.findById(req.params.courseId);
    if (!course) {
      return res.status(404).json({
        message: "Course not found",
      });
    }
    const enrollment = await enrollmentModel.findOne({
      studentId: req.user.id,
      courseId: req.params.courseId,
    });
    if (!enrollment) {
      return res.status(400).json({
        message: "You are not enrolled in this course",
      });
    }
         await enrollment.deleteOne();
      res.status(200).json({
        message: "Unenrolled Successfully",
      });
  } catch (error) {
    next(error);
  }
};

export const completeLecture = async (req, res, next) => {
  const { courseId, lectureId } = req.params;

  try {
    const course = await courseModel.findById(courseId).select("_id");
    if (!course) {
      return res.status(404).json({ message: "Course not found" });
    }

    const lecture = await lectureModel
      .findOne({ _id: lectureId, courseId })
      .select("_id");
    if (!lecture) {
      return res.status(404).json({ message: "Lesson not found in this course" });
    }

    const enrollment = await enrollmentModel.findOne({
      studentId: req.user.id,
      courseId,
    });
    if (!enrollment) {
      return res.status(403).json({
        message: "Enroll in this course to save lesson progress.",
      });
    }

    const updatedEnrollment = await enrollmentModel.findOneAndUpdate(
      { _id: enrollment._id },
      { $addToSet: { completedLectureIds: lecture._id } },
      { returnDocument: "after" },
    ).select("completedLectureIds");
    if (!updatedEnrollment) {
      return res.status(403).json({
        message: "Enrollment is required to save lesson progress.",
      });
    }
    const [totalLessons, completedLessons] = await Promise.all([
      lectureModel.countDocuments({ courseId }),
      lectureModel.countDocuments({
        courseId,
        _id: { $in: updatedEnrollment.completedLectureIds },
      }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Lesson marked as completed.",
      data: {
        completedLectureIds: updatedEnrollment.completedLectureIds.map(
          (id) => id.toString(),
        ),
        completedLessons,
        totalLessons,
        progress: totalLessons
          ? Math.round((completedLessons / totalLessons) * 100)
          : 0,
      },
    });
  } catch (error) {
    next(error);
  }
};
