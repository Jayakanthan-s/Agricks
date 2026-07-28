import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";

// Load environment variables
dotenv.config();

// Auto-copy logo from Downloads on startup if any download*.png/jpg/jpeg/webp changes
(() => {
  try {
    const logoSource = "C:\\Users\\91809\\.gemini\\antigravity\\brain\\6e8090eb-1ac6-4eb6-a8a3-b7f3b932e11b\\media__1784572219381.png";
    const targetPath = path.join(__dirname, "../../frontend/public/logo.png");

    if (fs.existsSync(logoSource)) {
      console.log(`[Logo-Sync] Copying uploaded logo: ${logoSource} to ${targetPath}`);
      fs.copyFileSync(logoSource, targetPath);

      // Also copy to frontend/dist/logo.png in case the build/cache serves from dist
      const distPath = path.join(__dirname, "../../frontend/dist/logo.png");
      const distDir = path.dirname(distPath);
      if (fs.existsSync(distDir)) {
        fs.copyFileSync(logoSource, distPath);
      }
    } else {
      console.warn(`[Logo-Sync] Logo source does not exist: ${logoSource}`);
    }
  } catch (err: any) {
    console.warn("[Logo-Sync] Failed automatically copying logo:", err.message);
  }
})();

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
