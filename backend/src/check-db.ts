import { prisma } from "./config/db.js";

async function check() {
  console.log("=== INSPECTING CURRENT DATABASE ENTRIES ===");
  try {
    const batches = await prisma.batch.findMany({
      include: {
        materials: true,
        bricks: {
          include: {
            ctmTest: true,
            flexuralTest: true,
            waterAbsorptionTest: true
          }
        }
      }
    });

    console.log(`Total batches found: ${batches.length}`);
    for (const b of batches) {
      console.log(`\nBatch: ${b.batch_name} (ID: ${b.id})`);
      console.log(`  Bricks count: ${b.bricks.length}`);
      console.log("  Materials:");
      b.materials.forEach((m) => {
        console.log(`    - ${m.material_name}: ${m.weight}g`);
      });
      console.log("  Bricks:");
      b.bricks.forEach((br) => {
        console.log(`    * ${br.brick_name} [Status: ${br.status}]`);
        if (br.ctmTest) console.log(`      - CTM: ${br.ctmTest.compressive_strength.toFixed(2)} MPa`);
        if (br.flexuralTest) console.log(`      - Flexural: ${br.flexuralTest.flexural_strength.toFixed(2)} MPa`);
        if (br.waterAbsorptionTest) console.log(`      - H2O Absorption: ${br.waterAbsorptionTest.percentage.toFixed(2)}%`);
      });
    }
  } catch (error) {
    console.error("Database check failed:", error);
  } finally {
    await prisma.$disconnect();
  }
}

check();
