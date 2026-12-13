import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    enum: ["student", "pending_instructor", "instructor", "admin"],
    default: "student",
  },
  email: {
    type: String,
    required: true,
    unique: [true, "Email already exists"],
  },
  gender: {
    type: String,
    enum: ["male", "female", "non_binary", "prefer_not_to_say"],
    default: "prefer_not_to_say",
  },
  termsAcceptedAt: {
    type: Date,
    default: null,
  },
  password: {
    type: String,
    required: true,
  },
  profilePicture: {
    type: Buffer,
    default: null,
  },
  profilePictureContentType: {
    type: String,
    enum: ["image/jpeg", "image/png", "image/webp", null],
    default: null,
  },
});

const User = mongoose.model("User", userSchema);
export default User;
