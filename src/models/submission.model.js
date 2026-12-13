import mongoose from "mongoose";

const submissionSchema = new mongoose.Schema(
  {
    assignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Assignment",
      required: true,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    grade: {
      type: Number,
      min: 0,
      default: null,
    },
    feedback: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: "",
    },
    gradedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

submissionSchema.index(
  { assignmentId: 1, studentId: 1 },
  { unique: true },
);

const Submission = mongoose.model("Submission", submissionSchema);
export default Submission;
