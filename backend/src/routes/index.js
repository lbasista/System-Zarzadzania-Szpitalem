import { Router } from "express";
import authRouter from "../modules/auth/auth.routes.js";
import departmentsRouter from "../modules/departments/departments.routes.js";
import employeesRouter from "../modules/employees/employees.routes.js";
import roomsRouter from "../modules/rooms/rooms.routes.js";
import bedsRouter from "../modules/beds/beds.routes.js";
import patientsRouter from "../modules/patients/patients.routes.js";
import admissionsRouter from "../modules/admissions/admissions.routes.js";
import examinationsRouter from "../modules/examinations/examinations.routes.js";
import surgeriesRouter from "../modules/surgeries/surgeries.routes.js";
import schedulesRouter from "../modules/schedules/schedules.routes.js";
import medicalRecordsRouter from "../modules/medical-records/medical-records.routes.js";
import logisticsRouter from "../modules/logistics/logistics.routes.js";
import maintenanceRouter from "../modules/maintenance/maintenance.routes.js";
import pharmacyRouter from "../modules/pharmacy/pharmacy.routes.js";
import bloodBankRouter from "../modules/blood-bank/blood-bank.routes.js";
import healthRouter from "./health.routes.js";

const router = Router();

router.use("/auth", authRouter);
router.use("/departments", departmentsRouter);
router.use("/employees", employeesRouter);
router.use("/rooms", roomsRouter);
router.use("/beds", bedsRouter);
router.use("/patients", patientsRouter);
router.use("/admissions", admissionsRouter);
router.use("/examinations", examinationsRouter);
router.use("/surgeries", surgeriesRouter);
router.use("/schedules", schedulesRouter);
router.use("/medical-records", medicalRecordsRouter);
router.use("/logistics", logisticsRouter);
router.use("/maintenance", maintenanceRouter);
router.use("/pharmacy", pharmacyRouter);
router.use("/blood-bank", bloodBankRouter);
router.use("/health", healthRouter);

export default router;
