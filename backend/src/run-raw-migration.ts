import { prisma } from "./config/db.js";

async function run() {
  console.log("Running raw MongoDB migration via Prisma $runCommandRaw...");
  try {
    // 1. Update missing or null material_name to a default value
    const res1 = await prisma.$runCommandRaw({
      update: "BatchMaterial",
      updates: [
        {
          q: {
            $or: [
              { material_name: { $exists: false } },
              { material_name: null }
            ]
          },
          u: { $set: { material_name: "Legacy Material" } },
          multi: true
        }
      ]
    });
    console.log("Migration result (material_name):", res1);

    // 2. Also set a default weight if weight is missing or null
    const res2 = await prisma.$runCommandRaw({
      update: "BatchMaterial",
      updates: [
        {
          q: {
            $or: [
              { weight: { $exists: false } },
              { weight: null }
            ]
          },
          u: { $set: { weight: 0.0 } },
          multi: true
        }
      ]
    });
    console.log("Migration result (weight):", res2);

    console.log("Raw MongoDB migration completed successfully!");
  } catch (error) {
    console.error("Migration failed:", error);
  } finally {
    await prisma.$disconnect();
  }
}

run();
