import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";

// Load environment variables
dotenv.config();

// Initialize Express
const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS for frontend requests
app.use(cors());
app.use(express.json());

// Create public/uploads directory for local fallback storage if it doesn't exist
const publicUploadsDir = path.join(process.cwd(), "public", "uploads");
if (!fs.existsSync(publicUploadsDir)) {
  fs.mkdirSync(publicUploadsDir, { recursive: true });
}

// Serve locally uploaded files statically
app.use("/uploads", express.static(publicUploadsDir));

// Import routes
import { prisma } from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import materialRoutes from "./routes/materialRoutes.js";
import batchRoutes from "./routes/batchRoutes.js";
import brickRoutes from "./routes/brickRoutes.js";
import testRoutes from "./routes/testRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";

// Register routes
app.use("/api/auth", authRoutes);
app.use("/api/materials", materialRoutes);
app.use("/api/batches", batchRoutes);
app.use("/api/bricks", brickRoutes);
app.use("/api/tests", testRoutes);
app.use("/api/projects", projectRoutes);

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({ status: "healthy", timestamp: new Date() });
});

// Start listening
app.listen(PORT, async () => {
  console.log(`AgroBrick Backend listening on port ${PORT}`);
  try {
    console.log("Connecting to MongoDB...");
    await prisma.$connect();
    console.log("✅ MongoDB connection is established successfully via Prisma Client.");
  } catch (error) {
    console.error("❌ MongoDB connection failed on startup:", error);
  }
});
// Force watch restart with new env configs
