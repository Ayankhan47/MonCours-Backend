import express from "express";
import courseRoutes from "./routes/course.route.js";
import userRoutes from "./routes/user.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import assignmentRoutes from "./routes/assignment.routes.js";
import cookieParser from "cookie-parser";
import errorHandler from "./middleware/errorHandler.js";
import cors from "cors";
const app = express();
const defaultJsonParser = express.json();
const profilePictureJsonParser = express.json({ limit: "3mb" });
app.use((req, res, next) => {
    const parser =
        req.method === "PUT" && req.path === "/auth/profile/picture"
            ? profilePictureJsonParser
            : defaultJsonParser;
    parser(req, res, next);
});
app.use(cookieParser());
app.use(cors({
    origin: "https://moncours-frontend.onrender.com",
    credentials: true,
  }),
);
app.use("/courses", courseRoutes);
app.use("/assignments", assignmentRoutes);
app.use("/auth", userRoutes);
app.use("/admin", adminRoutes);
app.use(errorHandler);
export default app;
