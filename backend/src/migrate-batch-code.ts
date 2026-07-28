import { prisma } from "./config/db.js";

async function migrate() {
  console.log("Migrating Batch records to set unique batch_code...");
  try {
    const batches = await prisma.batch.findMany({
      include: { bricks: true }
    });

    console.log(`Found ${batches.length} batches in the database.`);

    for (let i = 0; i < batches.length; i++) {
      const b = batches[i];
      // Check if it doesn't have batch_code
      let code = (b as any).batch_code;
      if (!code || code.trim() === "") {
        // Generate a code from index: A, B, C...
        const prefix = String.fromCharCode(65 + (i % 26)); // A-Z
        const suffix = i >= 26 ? Math.floor(i / 26) : "";
        code = `${prefix}${suffix}`;
        
        await prisma.batch.update({
          where: { id: b.id },
          data: {
            batch_code: code
          }
        });
        console.log(`Updated Batch '${b.batch_name}' with code: '${code}'`);

        // Also rename all bricks in this batch to match the new naming format: `${batch_code}${brickIndex}`
        // e.g. A1, A2, A3...
        for (let j = 0; j < b.bricks.length; j++) {
          const brick = b.bricks[j];
          const newBrickName = `${code}${j + 1}`;
          await prisma.brick.update({
            where: { id: brick.id },
            data: {
              brick_name: newBrickName
            }
          });
          console.log(`  -> Renamed Brick ID ${brick.id} from '${brick.brick_name}' to '${newBrickName}'`);
        }
      }
    }

    console.log("Migration of batch_code and brick names completed successfully!");
  } catch (error) {
    console.error("Migration failed:", error);
  } finally {
    await prisma.$disconnect();
  }
}

migrate();
