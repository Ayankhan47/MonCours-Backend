import userModel from "../models/user.model.js";
import bcrypt from "bcryptjs";
import generateToken from "../utils/generateToken.js";

const getAuthCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  path: "/",
});

const toSafeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  gender: user.gender || "prefer_not_to_say",
  profilePicture:
    user.profilePicture?.length && user.profilePictureContentType
      ? `data:${user.profilePictureContentType};base64,${user.profilePicture.toString("base64")}`
      : null,
});

const maxProfilePictureBytes = 2 * 1024 * 1024;

const isImageContent = (buffer, contentType) => {
  if (contentType === "image/png") {
    return buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
  }
  if (contentType === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  return (
    contentType === "image/webp" &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  );
};

export const registerUser = async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      role,
      gender = "prefer_not_to_say",
      termsAccepted,
    } = req.body;
    if (!["student", "instructor"].includes(role)) {
      return res.status(400).json({
        message: "Invalid registration role",
      });
    }
    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        message: "Name, email, and password are required",
      });
    }
    if (
      !["male", "female", "non_binary", "prefer_not_to_say"].includes(gender)
    ) {
      return res.status(400).json({
        message: "Choose a valid gender option.",
      });
    }
    if (termsAccepted !== true) {
      return res.status(400).json({
        message: "You must accept the Terms and Conditions to register.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const isUserExist = await userModel.findOne({ email: normalizedEmail });
    if (isUserExist) {
      return res.status(400).json({
        message: "User already exists",
      });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const userRole = role === "instructor" ? "pending_instructor" : "student";
    const user = await userModel.create({
      name: name.trim(),
      role: userRole,
      email: normalizedEmail,
      password: hashedPassword,
      gender,
      termsAcceptedAt: new Date(),
    });
    const safeUser = toSafeUser(user);
    const token = generateToken(user);
    res.cookie("token", token, getAuthCookieOptions());
    res.status(201).json({
      message:
        userRole === "pending_instructor"
          ? "Registration successful. Awaiting admin approval."
          : "User registered successfully",
      user: safeUser,
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfilePicture = async (req, res, next) => {
  try {
    const dataUrl = req.body?.profilePicture;
    const match =
      typeof dataUrl === "string"
        ? /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(
            dataUrl,
          )
        : null;

    if (!match) {
      return res.status(400).json({
        message: "Upload a JPEG, PNG, or WebP profile picture.",
      });
    }

    const [, contentType, encodedImage] = match;
    const imageBuffer = Buffer.from(encodedImage, "base64");
    if (
      !imageBuffer.length ||
      imageBuffer.length > maxProfilePictureBytes ||
      imageBuffer.toString("base64") !== encodedImage ||
      !isImageContent(imageBuffer, contentType)
    ) {
      return res.status(400).json({
        message:
          "The profile picture is invalid or exceeds the 2 MB size limit.",
      });
    }

    const user = await userModel.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    user.profilePicture = imageBuffer;
    user.profilePictureContentType = contentType;
    await user.save();

    return res.status(200).json({
      message: "Profile picture updated successfully.",
      user: toSafeUser(user),
    });
  } catch (error) {
    next(error);
  }
};

export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const user = await userModel.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        message: "Invalid password",
      });
    }

    const token = generateToken(user);
    res.cookie("token", token, getAuthCookieOptions());
    res.status(200).json({
      message: "Login successful",
      user: toSafeUser(user),
    });
  } catch (error) {
    next(error);
  }
};

export const getProfile = async (req, res, next) => {
  try {
    const user = await userModel.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        message: "user not found",
      });
    }
    res.status(200).json({
      message: "authorized User!",
      user: toSafeUser(user),
    });
  } catch (error) {
    next(error);
  }
};

export const logoutUser = (req, res) => {
  try {
    res.clearCookie("token", getAuthCookieOptions());

    return res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Logout failed",
    });
  }
};