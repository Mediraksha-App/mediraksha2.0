import express from 'express';
import multer from 'multer';
import authVerify from '../middlewares/authVerify.js';
import {
  chatWithAssistant,
  classifySymptom,
  analyzeReport,
} from '../controllers/assistantController.js';
import {
  getMessages,
  sendMessage,
  uploadChatFile,
  createActivity,
  getActivities,
  deleteActivity,
  createDiagnosis,
  getDiagnoses,
} from '../controllers/mobileActivityController.js';

import { mobileSchema } from '../db/mobile.js';
const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

// Assistant endpoints
router.post('/assistant/chat', chatWithAssistant);
router.post('/assistant/classify', authVerify, mobileSchema, classifySymptom);
router.post('/analyze-report', authVerify, mobileSchema, analyzeReport);

// Direct Chat & File upload
router.get('/messages', authVerify, mobileSchema, getMessages);
router.post('/messages', authVerify, mobileSchema, sendMessage);
router.post('/chat/upload', authVerify, mobileSchema, upload.single('file'), uploadChatFile);

// Activities & Diagnoses
router.get('/activities', authVerify, mobileSchema, getActivities);
router.post('/activities', authVerify, mobileSchema, createActivity);
router.delete('/activities/:id', authVerify, mobileSchema, deleteActivity);

router.get('/diagnoses', authVerify, mobileSchema, getDiagnoses);
router.post('/diagnoses', authVerify, mobileSchema, createDiagnosis);

export default router;
