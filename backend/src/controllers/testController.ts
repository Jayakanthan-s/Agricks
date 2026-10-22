import { Request, Response } from "express";
import { prisma } from "../config/db.js";
import { calculateAndStoreBrickStatus } from "./brickController.js";
import { notifyTestResultCompleted } from "./notificationController.js";

function getBrickId(req: Request): string {
  const id = req.params.id;
  return Array.isArray(id) ? id[0] : id;
}

/**
 * 1. CTM Test
 * Compressive Strength (MPa) = Load (kN) * 1000 / (Length * Breadth)
 */
export async function addOrUpdateCtmTest(req: Request, res: Response): Promise<void> {
  const brick_id = getBrickId(req);
  const { load, test_date } = req.body;

  if (load === undefined || !test_date) {
    res.status(400).json({ error: "Load (kN) and Test Date are required" });
    return;
  }

  const loadVal = parseFloat(load);
  if (isNaN(loadVal) || loadVal <= 0) {
    res.status(400).json({ error: "Load must be a positive number" });
    return;
  }

  try {
    const brick = await prisma.brick.findUnique({
      where: { id: brick_id },
    });

    if (!brick) {
      res.status(404).json({ error: "Brick not found" });
      return;
    }

    if (!brick.length || !brick.breadth) {
      res.status(400).json({
        error: "Physical measurements (Length and Breadth) are required to calculate Compressive Strength.",
      });
      return;
    }

    // Calculate Compressive Strength in MPa
    const area = brick.length * brick.breadth;
    const compressive_strength = (loadVal * 1000) / area;

    // Create or update CTM Test
    await prisma.cTMTest.upsert({
      where: { brick_id },
      create: {
        brick_id,
        load: loadVal,
        compressive_strength,
        test_date: new Date(test_date),
      },
      update: {
        load: loadVal,
        compressive_strength,
        test_date: new Date(test_date),
      },
    });

    await calculateAndStoreBrickStatus(brick_id);

    notifyTestResultCompleted({
      brickId: brick_id,
      testName: "CTM Compressive Strength",
      summary: `Compressive Strength: ${compressive_strength.toFixed(2)} MPa (Load: ${loadVal} kN)`,
    });

    const updatedBrick = await prisma.brick.findUnique({
      where: { id: brick_id },
      include: { ctmTest: true, flexuralTest: true, waterAbsorptionTest: true },
    });

    res.json(updatedBrick);
  } catch (error: any) {
    res.status(500).json({ error: "Failed to save CTM test: " + error.message });
  }
}

/**
 * 2. Flexural Test
 * Flexural Strength (MPa) = 3 * Load (kN) * 1000 * Span (mm) / (2 * Breadth * Height^2)
 */
export async function addOrUpdateFlexuralTest(req: Request, res: Response): Promise<void> {
  const brick_id = getBrickId(req);
  const { load, test_date, span } = req.body;

  if (load === undefined || !test_date) {
    res.status(400).json({ error: "Load (kN) and Test Date are required" });
    return;
  }

  const loadVal = parseFloat(load);
  const spanVal = span ? parseFloat(span) : 100.0; // default span to 100mm

  if (isNaN(loadVal) || loadVal <= 0) {
    res.status(400).json({ error: "Load must be a positive number" });
    return;
  }
  if (isNaN(spanVal) || spanVal <= 0) {
    res.status(400).json({ error: "Span must be a positive number" });
    return;
  }

  try {
    const brick = await prisma.brick.findUnique({
      where: { id: brick_id },
    });

    if (!brick) {
      res.status(404).json({ error: "Brick not found" });
      return;
    }

    if (!brick.breadth || !brick.height) {
      res.status(400).json({
        error: "Physical measurements (Breadth and Height) are required to calculate Flexural Strength.",
      });
      return;
    }

    // Calculate Flexural Strength: 3 * P * L / (2 * b * d^2)
    const flexural_strength = (3 * (loadVal * 1000) * spanVal) / (2 * brick.breadth * Math.pow(brick.height, 2));

    await prisma.flexuralTest.upsert({
      where: { brick_id },
      create: {
        brick_id,
        load: loadVal,
        flexural_strength,
        test_date: new Date(test_date),
      },
      update: {
        load: loadVal,
        flexural_strength,
        test_date: new Date(test_date),
      },
    });

    await calculateAndStoreBrickStatus(brick_id);

    notifyTestResultCompleted({
      brickId: brick_id,
      testName: "Flexural Strength",
      summary: `Flexural Strength: ${flexural_strength.toFixed(2)} MPa (Load: ${loadVal} kN, Span: ${spanVal} mm)`,
    });

    const updatedBrick = await prisma.brick.findUnique({
      where: { id: brick_id },
      include: { ctmTest: true, flexuralTest: true, waterAbsorptionTest: true },
    });

    res.json(updatedBrick);
  } catch (error: any) {
    res.status(500).json({ error: "Failed to save Flexural test: " + error.message });
  }
}

/**
 * 3. Water Absorption Test - Start
 * Set dry weight and calculate end_date (+7 days)
 */
export async function startWaterAbsorptionTest(req: Request, res: Response): Promise<void> {
  const brick_id = getBrickId(req);
  const { dry_weight, start_date } = req.body;

  if (dry_weight === undefined || !start_date) {
    res.status(400).json({ error: "Dry weight (g) and Start Date are required" });
    return;
  }

  const dryVal = parseFloat(dry_weight);
  if (isNaN(dryVal) || dryVal <= 0) {
    res.status(400).json({ error: "Dry weight must be a positive number" });
    return;
  }

  try {
    const brick = await prisma.brick.findUnique({
      where: { id: brick_id },
    });

    if (!brick) {
      res.status(404).json({ error: "Brick not found" });
      return;
    }

    const startDate = new Date(start_date);
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + 7); // 7-day water absorption period

    await prisma.waterAbsorptionTest.upsert({
      where: { brick_id },
      create: {
        brick_id,
        dry_weight: dryVal,
        start_date: startDate,
        end_date: endDate,
      },
      update: {
        dry_weight: dryVal,
        start_date: startDate,
        end_date: endDate,
        wet_weight: null,
        percentage: null,
        test_date: null,
      },
    });

    await calculateAndStoreBrickStatus(brick_id);

    const updatedBrick = await prisma.brick.findUnique({
      where: { id: brick_id },
      include: { ctmTest: true, flexuralTest: true, waterAbsorptionTest: true },
    });

    res.json(updatedBrick);
  } catch (error: any) {
    res.status(500).json({ error: "Failed to start Water Absorption test: " + error.message });
  }
}

/**
 * 4. Water Absorption Test - Complete
 * Save wet weight, calculate percentage: (wet_weight - dry_weight) / dry_weight * 100
 */
export async function completeWaterAbsorptionTest(req: Request, res: Response): Promise<void> {
  const brick_id = getBrickId(req);
  const { wet_weight, test_date } = req.body;

  if (wet_weight === undefined || !test_date) {
    res.status(400).json({ error: "Wet weight (g) and Test Date are required" });
    return;
  }

  const wetVal = parseFloat(wet_weight);
  if (isNaN(wetVal) || wetVal <= 0) {
    res.status(400).json({ error: "Wet weight must be a positive number" });
    return;
  }

  try {
    const test = await prisma.waterAbsorptionTest.findUnique({
      where: { brick_id },
    });

    if (!test) {
      res.status(404).json({ error: "Water Absorption Test has not been started for this brick." });
      return;
    }

    if (wetVal < test.dry_weight) {
      res.status(400).json({ error: "Wet weight cannot be less than dry weight." });
      return;
    }

    // Calculate percentage
    const percentage = ((wetVal - test.dry_weight) / test.dry_weight) * 100;

    await prisma.waterAbsorptionTest.update({
      where: { brick_id },
      data: {
        wet_weight: wetVal,
        percentage,
        test_date: new Date(test_date),
      },
    });

    await calculateAndStoreBrickStatus(brick_id);

    notifyTestResultCompleted({
      brickId: brick_id,
      testName: "Water Absorption",
      summary: `Water Absorption: ${percentage.toFixed(2)}% (Dry: ${test.dry_weight}g, Wet: ${wetVal}g)`,
    });

    const updatedBrick = await prisma.brick.findUnique({
      where: { id: brick_id },
      include: { ctmTest: true, flexuralTest: true, waterAbsorptionTest: true },
    });

    res.json(updatedBrick);
  } catch (error: any) {
    res.status(500).json({ error: "Failed to complete Water Absorption test: " + error.message });
  }
}

export async function addCustomTest(req: Request, res: Response): Promise<void> {
  const brick_id = getBrickId(req);
  const { test_name, value, unit, test_date, notes } = req.body;

  if (!test_name || value === undefined || !unit || !test_date) {
    res.status(400).json({ error: "Missing required fields: test_name, value, unit, test_date" });
    return;
  }

  const numericVal = parseFloat(value);
  if (isNaN(numericVal)) {
    res.status(400).json({ error: "Value must be a valid number" });
    return;
  }

  try {
    const brick = await prisma.brick.findUnique({
      where: { id: brick_id },
    });

    if (!brick) {
      res.status(404).json({ error: "Brick not found" });
      return;
    }

    const customTest = await prisma.customTest.create({
      data: {
        brick_id,
        test_name,
        value: numericVal,
        unit,
        test_date: new Date(test_date),
        notes: notes || null,
      },
    });

    await calculateAndStoreBrickStatus(brick_id);

    notifyTestResultCompleted({
      brickId: brick_id,
      testName: test_name,
      summary: `Result: ${numericVal} ${unit}${notes ? ` (${notes})` : ""}`,
    });

    res.status(201).json(customTest);
  } catch (error: any) {
    res.status(500).json({ error: "Failed to add custom test: " + error.message });
  }
}

/**
 * 8. Acid Curing Test - Start
 */
export async function startAcidCuring(req: Request, res: Response): Promise<void> {
  const brick_id = getBrickId(req);
  const { start_date } = req.body;

  if (!start_date) {
    res.status(400).json({ error: "Start Date is required" });
    return;
  }

  try {
    const brick = await prisma.brick.findUnique({
      where: { id: brick_id },
    });

    if (!brick) {
      res.status(404).json({ error: "Brick not found" });
      return;
    }

    const startDate = new Date(start_date);
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + 7); // 7-day acid curing period

    await prisma.acidCuringTest.upsert({
      where: { brick_id },
      create: {
        brick_id,
        start_date: startDate,
        end_date: endDate,
      },
      update: {
        start_date: startDate,
        end_date: endDate,
        load: null,
        compressive_strength: null,
        test_date: null,
      },
    });

    await calculateAndStoreBrickStatus(brick_id);

    const updatedBrick = await prisma.brick.findUnique({
      where: { id: brick_id },
      include: { ctmTest: true, flexuralTest: true, waterAbsorptionTest: true, acidCuringTest: true },
    });

    res.json(updatedBrick);
  } catch (error: any) {
    res.status(500).json({ error: "Failed to start Acid Curing test: " + error.message });
  }
}

/**
 * 9. Acid Curing Test - Complete
 */
export async function completeAcidCuring(req: Request, res: Response): Promise<void> {
  const brick_id = getBrickId(req);
  const { load, test_date } = req.body;

  if (load === undefined || !test_date) {
    res.status(400).json({ error: "Load (kN) and Test Date are required" });
    return;
  }

  const loadVal = parseFloat(load);
  if (isNaN(loadVal) || loadVal <= 0) {
    res.status(400).json({ error: "Load must be a positive number" });
    return;
  }

  try {
    const brick = await prisma.brick.findUnique({
      where: { id: brick_id },
    });

    if (!brick) {
      res.status(404).json({ error: "Brick not found" });
      return;
    }

    if (!brick.length || !brick.breadth) {
      res.status(400).json({
        error: "Physical measurements (Length and Breadth) are required to calculate Compressive Strength.",
      });
      return;
    }

    const test = await prisma.acidCuringTest.findUnique({
      where: { brick_id },
    });

    if (!test) {
      res.status(404).json({ error: "Acid Curing Test has not been started for this brick." });
      return;
    }

    const area = brick.length * brick.breadth;
    const compressive_strength = (loadVal * 1000) / area;

    await prisma.acidCuringTest.update({
      where: { brick_id },
      data: {
        load: loadVal,
        compressive_strength,
        test_date: new Date(test_date),
      },
    });

    await calculateAndStoreBrickStatus(brick_id);

    notifyTestResultCompleted({
      brickId: brick_id,
      testName: "Acid Curing Compressive Strength",
      summary: `Compressive Strength: ${compressive_strength.toFixed(2)} MPa (Load: ${loadVal} kN)`,
    });

    const updatedBrick = await prisma.brick.findUnique({
      where: { id: brick_id },
      include: { ctmTest: true, flexuralTest: true, waterAbsorptionTest: true, acidCuringTest: true },
    });

    res.json(updatedBrick);
  } catch (error: any) {
    res.status(500).json({ error: "Failed to complete Acid Curing test: " + error.message });
  }
}
