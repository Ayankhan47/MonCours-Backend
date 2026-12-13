import express from "express";
import {
  registerUser,
  loginUser,
  getProfile,
  logoutUser,
  updateProfilePicture,
} from "../controllers/user.controller.js";
import verifyToken from "../middleware/verifyToken.js";

const router = express.Router();

router.post('/register', registerUser);
router.post('/login', loginUser);
router.get('/profile', verifyToken, getProfile);
router.put("/profile/picture", verifyToken, updateProfilePicture);
router.post("/logout", logoutUser);

export default router;