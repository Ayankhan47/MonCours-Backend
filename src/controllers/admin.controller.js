
import userModel from "../models/user.model.js";
import sendEmail from "../utils/sendEmail.js";
import mongoose from "mongoose";
import courseModel from "../models/course.model.js";
import enrollmentModel from "../models/enrollment.model.js";

export const getDashboardOverview = async (req, res, next) => {
  try {
    const [
      totalUsers,
      students,
      instructors,
      pendingInstructors,
      courses,
      enrollments,
    ] = await Promise.all([
      userModel.countDocuments(),
      userModel.countDocuments({ role: "student" }),
      userModel.countDocuments({ role: "instructor" }),
      userModel.countDocuments({ role: "pending_instructor" }),
      courseModel.countDocuments(),
      enrollmentModel.countDocuments(),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        totalUsers,
        students,
        instructors,
        pendingInstructors,
        courses,
        enrollments,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getUsers = async (req, res, next) => {
  try {
    const validRoles = ["student", "pending_instructor", "instructor", "admin"];
    const filter = {};
    const { role, search } = req.query;

    if (role && role !== "all") {
      if (!validRoles.includes(role)) {
        return res.status(400).json({ message: "Invalid user role filter" });
      }
      filter.role = role;
    }

    if (typeof search === "string" && search.trim()) {
      const escapedSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { name: { $regex: escapedSearch, $options: "i" } },
        { email: { $regex: escapedSearch, $options: "i" } },
      ];
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const [users, totalUsers] = await Promise.all([
      userModel
        .find(filter)
        .select("name email role")
        .sort({ _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      userModel.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: users,
      currentPage: page,
      totalPages: Math.ceil(totalUsers / limit),
    });
  } catch (error) {
    next(error);
  }
};

export const getPendingInstructors = async (req, res) => {
  try {
    const instructors = await userModel
      .find({ role: "pending_instructor" })
      .select("-password");

    return res.status(200).json({
      success: true,
      count: instructors.length,
      data: instructors,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Approve instructor
export const approveInstructor = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const user = await userModel.findById(userId);

    if (!user || user.role !== "pending_instructor") {
      return res.status(404).json({
        success: false,
        message: "Pending instructor not found",
      });
    }

    user.role = "instructor";
    await user.save();

    await sendEmail(
      user.email,
      "MonCours - Instructor Account Approved",
      `<h2>Congratulations, ${user.name}!</h2>
       <p>Your instructor account has been approved.</p>
       <p>You can now log in and start creating courses on MonCours.</p>`
    );

    return res.status(200).json({
      success: true,
      message: "Instructor approved and email sent successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Reject instructor
export const rejectInstructor = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const user = await userModel.findById(userId);

    if (!user || user.role !== "pending_instructor") {
      return res.status(404).json({
        success: false,
        message: "Pending instructor not found",
      });
    }

    user.role = "student";
    await user.save();

    await sendEmail(
      user.email,
      "MonCours - Instructor Application Update",
      `<h2>Hello, ${user.name}</h2>
       <p>Unfortunately, your instructor application has not been approved.</p>
       <p>You can continue using MonCours as a student.</p>`
    );

    return res.status(200).json({
      success: true,
      message: "Instructor rejected and email sent successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
