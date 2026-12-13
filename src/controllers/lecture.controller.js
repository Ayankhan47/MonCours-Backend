import lectureModel from "../models/lecture.model.js";
import courseModel from "../models/course.model.js";
import enrollmentModel from "../models/enrollment.model.js";

export const getAllLectures = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const course = await courseModel.findById(courseId);
    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course Not found",
      });
    }
    if (
      req.user.role !== "admin" &&
      course.createdBy.toString() !== req.user.id
    ) {
      const enrollment = await enrollmentModel.findOne({
        studentId: req.user.id,
        courseId,
      });
      if (!enrollment) {
        return res.status(403).json({
          success: false,
          message: "Enroll in this course to access its lectures.",
        });
      }
    }

    const Lectures = await lectureModel
      .find({ courseId })
      .sort({ createdAt: 1, _id: 1 });
    res.status(200).json({
      success: true,
      message: "Lectures fetched successfully",
      Lectures,
    });
  } catch (error) {
    next(error);
  }
};

export const createLecture = async (req, res, next) => {
  try {
    const { title, description, videoURL } = req.body;
    const moduleTitle =
      typeof req.body.moduleTitle === "string"
        ? req.body.moduleTitle.trim()
        : "Course Lectures";
    const { courseId } = req.params;

    if (
      typeof title !== "string" ||
      !title.trim() ||
      typeof description !== "string" ||
      !description.trim() ||
      typeof videoURL !== "string" ||
      !videoURL.trim() ||
      !moduleTitle
    ) {
      return res.status(400).json({
        success: false,
        message: "Module, title, description, and video URL are required.",
      });
    }

    const course = await courseModel.findById(courseId);
    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }
    if (
      req.user.role !== "admin" &&
      course.createdBy.toString() !== req.user.id
    ) {
      return res.status(403).json({
        message: "Unauthorized : You can only add lectures to your own course.",
      });
    }
    const lecture = await lectureModel.create({
      title: title.trim(),
      moduleTitle,
      description: description.trim(),
      videoURL: videoURL.trim(),
      courseId,
    });
    res.status(201).json({
      success: true,
      message: "Lecture created successfully",
      data: lecture,
    });
  } catch (error) {
    next(error);
  }
};

export const updateLecture = async (req, res, next) => {
  try {
    const { lectureId } = req.params;
    const { title, moduleTitle, description, videoURL } = req.body;
    const updates = {};
    for (const [field, value] of Object.entries({
      title,
      moduleTitle,
      description,
      videoURL,
    })) {
      if (value !== undefined) {
        if (typeof value !== "string" || !value.trim()) {
          return res.status(400).json({
            success: false,
            message: `${field} cannot be empty.`,
          });
        }
        updates[field] = value.trim();
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one lecture field to update.",
      });
    }

    const lecture = await lectureModel.findById(lectureId);
    if (!lecture) {
      return res.status(404).json({
        success: false,
        message: "Lecture not Found",
      });
    }
    const course = await courseModel.findById(lecture.courseId);
    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }
    if (
      req.user.role !== "admin" &&
      course.createdBy.toString() !== req.user.id
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Unauthorized : You can only update your own course's lectures",
      });
    }
    const UpdatedLecture = await lectureModel.findByIdAndUpdate(
      lectureId,
      updates,
      { returnDocument: "after", runValidators: true },
    );

    res.status(200).json({
      success: true,
      message: "Lecture updated successfully",
      data: UpdatedLecture,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteLecture = async (req, res, next) => {
  try {
    const { lectureId } = req.params;
    const lecture = await lectureModel.findById(lectureId);
    if (!lecture) {
      return res.status(404).json({
        success: false,
        message: "Lecture not Found",
      });
    }
    const course = await courseModel.findById(lecture.courseId);
    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }
    if (
      req.user.role !== "admin" &&
      course.createdBy.toString() !== req.user.id
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Unauthorized : You can only delete your own course's lectures",
      });
    }
    await lectureModel.findByIdAndDelete(lectureId);
    await enrollmentModel.updateMany(
      { courseId: lecture.courseId },
      { $pull: { completedLectureIds: lecture._id } },
    );
    res.status(200).json({
      success: true,
      message: "Lecture deleted successfully",
      data: lecture,
    });
  } catch (error) {
    next(error);
  }
};
