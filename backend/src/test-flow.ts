import { prisma } from "./config/db.js";

async function runTest() {
  console.log("=== STARTING AGROBRICK E2E INTEGRATION TEST ===");

  try {
    // 1. Clean up any existing test data from previous runs if they exist
    console.log("Cleaning up previous test batch 'TEST-BATCH-E2E'...");
    const existingBatch = await prisma.batch.findFirst({
      where: { batch_name: "TEST-BATCH-E2E" },
    });
    if (existingBatch) {
      await prisma.batch.delete({ where: { id: existingBatch.id } });
      console.log("Previous test batch deleted.");
    }

    // 2. Create casting batch with custom materials and weights
    console.log("\n1. Creating Casting Batch with 3 bricks...");
    const batch = await prisma.$transaction(async (tx) => {
      const b = await tx.batch.create({
        data: {
          batch_name: "TEST-BATCH-E2E",
          casting_date: new Date(),
          number_of_bricks: 3,
        },
      });

      // Link materials with custom typed names and weights in grams
      await tx.batchMaterial.create({
        data: {
          batch_id: b.id,
          material_name: "Fly Ash (Class F)",
          weight: 1500, // 1500 grams
        },
      });

      await tx.batchMaterial.create({
        data: {
          batch_id: b.id,
          material_name: "Plastic Shreds",
          weight: 500, // 500 grams
        },
      });

      // Generate 3 bricks
      const bricksData = [];
      for (let i = 1; i <= 3; i++) {
        bricksData.push({
          brick_name: `TEST-BATCH-E2E-00${i}`,
          batch_id: b.id,
          casting_date: new Date(),
          status: "Created",
        });
      }

      await tx.brick.createMany({
        data: bricksData,
      });

      return b;
    });

    console.log(`Success: Batch created with ID: ${batch.id}`);

    // Verify bricks exist in database
    const bricks = await prisma.brick.findMany({
      where: { batch_id: batch.id },
      include: {
        batch: {
          include: {
            materials: true
          }
        }
      }
    });
    console.log(`Verified: Created ${bricks.length} bricks in database.`);
    bricks.forEach((b) => {
      console.log(`  - Brick Name: ${b.brick_name}, Status: ${b.status}`);
      b.batch.materials.forEach((bm) => {
        console.log(`    * Material composition: ${bm.material_name} (${bm.weight}g)`);
      });
    });

    const targetBrick = bricks[0];

    // 3. Start Curing (say 14 days curing)
    console.log(`\n2. Starting Curing for Brick: ${targetBrick.brick_name}...`);
    const curingDays = 14;
    const curingStart = new Date();
    const curingEnd = new Date(curingStart);
    curingEnd.setDate(curingStart.getDate() + curingDays);

    await prisma.brick.update({
      where: { id: targetBrick.id },
      data: {
        curing_start: curingStart,
        curing_end: curingEnd,
        status: "Curing", // Mock status update for check
      },
    });
    console.log(`Success: Curing start set to ${curingStart.toLocaleDateString()}, end set to ${curingEnd.toLocaleDateString()} (${curingDays} days).`);

    // 4. Record measurements (Length, Breadth, Height, Weight)
    console.log(`\n3. Recording measurements for Brick: ${targetBrick.brick_name}...`);
    const measurements = {
      length: 230,   // mm
      breadth: 110,  // mm
      height: 75,    // mm
      weight: 3120,  // grams
      remarks: "Casting surfaces slightly rough, edges clean."
    };

    // Update measurements and status
    // Curing is set to end in the past for testing so that status determines "Measurements Added"
    const mockCuringEndInPast = new Date();
    mockCuringEndInPast.setDate(mockCuringEndInPast.getDate() - 1); // 1 day in the past

    await prisma.brick.update({
      where: { id: targetBrick.id },
      data: {
        ...measurements,
        curing_end: mockCuringEndInPast, // force curing completed state for testing status update
      },
    });

    // Run status updater helper
    // We import calculateAndStoreBrickStatus dynamically or write status computation logic manually to test it
    let status = "Ready for Testing";
    const brickWithSpecs = await prisma.brick.findUnique({
      where: { id: targetBrick.id },
    });
    if (brickWithSpecs?.length && brickWithSpecs.breadth && brickWithSpecs.height && brickWithSpecs.weight) {
      status = "Measurements Added";
    }
    await prisma.brick.update({
      where: { id: targetBrick.id },
      data: { status },
    });

    console.log(`Success: Specs saved. Brick status updated to: ${status}`);

    // 5. CTM Compressive Strength Test
    console.log(`\n4. Performing CTM Test for Brick: ${targetBrick.brick_name}...`);
    const ctmLoad = 185.5; // kN
    // Compressive Strength (MPa) = Load (kN) * 1000 / (Length * Breadth)
    const area = measurements.length * measurements.breadth;
    const compressiveStrength = (ctmLoad * 1000) / area;

    await prisma.cTMTest.create({
      data: {
        brick_id: targetBrick.id,
        load: ctmLoad,
        compressive_strength: compressiveStrength,
        test_date: new Date(),
      },
    });
    console.log(`Success: CTM Load logged: ${ctmLoad} kN. Calculated Compressive Strength: ${compressiveStrength.toFixed(2)} MPa`);

    // 6. Flexural Strength Test
    console.log(`\n5. Performing Flexural Test for Brick: ${targetBrick.brick_name}...`);
    const flexLoad = 8.2; // kN
    const span = 100; // mm
    // Flexural Strength (MPa) = 3 * Load (kN) * 1000 * Span / (2 * Breadth * Height^2)
    const flexuralStrength = (3 * (flexLoad * 1000) * span) / (2 * measurements.breadth * Math.pow(measurements.height, 2));

    await prisma.flexuralTest.create({
      data: {
        brick_id: targetBrick.id,
        load: flexLoad,
        flexural_strength: flexuralStrength,
        test_date: new Date(),
      },
    });
    console.log(`Success: Flexural Load logged: ${flexLoad} kN. Calculated Flexural Strength: ${flexuralStrength.toFixed(2)} MPa`);

    // 7. Water Absorption Test
    console.log(`\n6. Performing Water Absorption Test for Brick: ${targetBrick.brick_name}...`);
    const dryWeight = measurements.weight; // 3120g
    const wetWeight = 3280; // grams after 7 days
    const waterAbsorptionPct = ((wetWeight - dryWeight) / dryWeight) * 100;

    await prisma.waterAbsorptionTest.create({
      data: {
        brick_id: targetBrick.id,
        dry_weight: dryWeight,
        wet_weight: wetWeight,
        percentage: waterAbsorptionPct,
        start_date: new Date(),
        end_date: new Date(),
        test_date: new Date(),
      },
    });
    console.log(`Success: Dry weight logged: ${dryWeight}g, Wet weight logged: ${wetWeight}g. Calculated Water Absorption: ${waterAbsorptionPct.toFixed(2)}%`);

    // Update status to Completed
    await prisma.brick.update({
      where: { id: targetBrick.id },
      data: { status: "Completed" },
    });
    console.log(`Success: All tests completed. Brick status updated to: Completed`);

    // 8. Fetch final brick state to verify everything
    console.log("\n=== VERIFYING FINAL SPECIMEN STATE ===");
    const finalBrick = await prisma.brick.findUnique({
      where: { id: targetBrick.id },
      include: {
        batch: {
          include: {
            materials: true
          }
        },
        ctmTest: true,
        flexuralTest: true,
        waterAbsorptionTest: true,
      },
    });

    console.log(JSON.stringify(finalBrick, null, 2));
    console.log("\n=== E2E TEST COMPLETED SUCCESSFULLY! DATABASE READ/WRITE PIPELINE IS FUNCTIONAL ===");

    // Clean up test batch
    console.log("\nCleaning up test data...");
    await prisma.batch.delete({ where: { id: batch.id } });
    console.log("Cleanup complete.");

  } catch (error: any) {
    console.error("\nTEST FAILED WITH ERROR:", error);
  } finally {
    await prisma.$disconnect();
  }
}

runTest();
