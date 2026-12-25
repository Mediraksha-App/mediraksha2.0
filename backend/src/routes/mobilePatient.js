import { Router } from 'express';
import { mobileSchema } from '../db/mobile.js';
import { isMobile, nativeOnly, normalizeMobileProfile } from '../middlewares/mobile.js';
import { savePushToken } from '../controllers/userController.js';
import { getAllDoctors } from '../controllers/userDoctorController.js';
import { getDoctorByName, getDoctorById } from '../controllers/mobileDoctorSearchController.js';
import { getAppointmentLiveStatus, streamDoctorQueue } from '../controllers/opdScheduleController.js';
import * as visits from '../controllers/mobileAppointmentController.js';

const router = Router();
router.use('/meetings/:id/reports', (req, res, next) => isMobile(req) ? mobileSchema(req, res, next) : next());
router.post('/push-token', mobileSchema, savePushToken);
router.get('/doctor/all', mobileSchema, getAllDoctors);
router.get('/doctor/:doctorId/live-queue', mobileSchema, streamDoctorQueue);
router.get('/meetings/:id/live-status', mobileSchema, getAppointmentLiveStatus);

// Existing URLs retain web handlers for browser clients.
router.patch('/info/update', normalizeMobileProfile);
router.get('/doctor/search/:name', nativeOnly, mobileSchema, getDoctorByName);
router.get('/doctor/:doctorId(\\d+)', nativeOnly, mobileSchema, getDoctorById);
router.get('/meetings/all', nativeOnly, mobileSchema, visits.getAllMeetings);
router.get('/meetings/slot/:doctorId', nativeOnly, mobileSchema, visits.getAvailableSlots);
router.get('/meetings/:id', nativeOnly, mobileSchema, visits.getMeetingById);
router.post('/meetings/book', nativeOnly, mobileSchema, visits.bookMeeting);
export default router;
