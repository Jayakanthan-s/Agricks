import { Router } from "express";
import {
  addOrUpdateCtmTest,
  addOrUpdateFlexuralTest,
  startWaterAbsorptionTest,
  completeWaterAbsorptionTest,
  addCustomTest,
  startAcidCuring,
  completeAcidCuring,
} from "../controllers/testController.js";

const router = Router();

router.post("/ctm/:id", addOrUpdateCtmTest);
router.post("/flexural/:id", addOrUpdateFlexuralTest);
router.post("/water/:id/start", startWaterAbsorptionTest);
router.post("/water/:id/complete", completeWaterAbsorptionTest);
router.post("/custom/:id", addCustomTest);
router.post("/acid/:id/start", startAcidCuring);
router.post("/acid/:id/complete", completeAcidCuring);

export default router;
