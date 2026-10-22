import { v2 as cloudinary } from "cloudinary";
import fs from "fs";
import path from "path";
import crypto from "crypto";

// Detect if Cloudinary is configured
const isCloudinaryConfigured =
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET;

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
} else {
  console.log("Cloudinary not configured. Falling back to local storage uploads.");
}

/**
 * Uploads a file either to Cloudinary or saves it locally.
 * Returns the public URL of the uploaded image.
 */
export async function uploadImage(file: Express.Multer.File): Promise<string> {
  if (isCloudinaryConfigured) {
    return new Promise((resolve, reject) => {
      // Upload using Streamifier or temp file path
      cloudinary.uploader.upload(
        file.path,
        {
          folder: "agrobrick",
          resource_type: "auto",
        },
        (error, result) => {
          // Remove local temporary file
          if (fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
          }
          if (error || !result) {
            reject(error || new Error("Cloudinary upload failed"));
          } else {
            resolve(result.secure_url);
          }
        }
      );
    });
  } else {
    // Local storage fallback
    const publicUploadsDir = path.join(process.cwd(), "public", "uploads");
    if (!fs.existsSync(publicUploadsDir)) {
      fs.mkdirSync(publicUploadsDir, { recursive: true });
    }

    const fileExt = path.extname(file.originalname) || "";
    const randomName = crypto.randomBytes(8).toString("hex");
    const newFilename = `${Date.now()}-${randomName}${fileExt}`;
    const destinationPath = path.join(publicUploadsDir, newFilename);

    // Move from temp path to public uploads
    fs.copyFileSync(file.path, destinationPath);
    if (fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }

    // Return static serve path using Render's native remote URL if available
    const baseUrl = process.env.RENDER_EXTERNAL_URL || process.env.API_BASE_URL || `http://localhost:${process.env.PORT || 5000}`;
    return `${baseUrl}/uploads/${newFilename}`;
  }
}
