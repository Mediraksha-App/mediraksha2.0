import router from 'express';
import { startGoogleAuth, googleCallback } from '../controllers/googleAuthController.js';
import { signup, login, doctorLogin, doctorSignup, logout } from '../controllers/authController.js';

import { recoveryHandler } from '../controllers/passwordRecovery.js';
import { normalizeMobileProfile } from '../middlewares/mobile.js';

const authRouter = router();
authRouter.post('/forgot-password', recoveryHandler(false));
authRouter.post('/reset-password', recoveryHandler(true));
authRouter.post('/doctor/signup', normalizeMobileProfile);

authRouter.post('/signup', signup);
authRouter.post('/login', login);
authRouter.post('/doctor/signup', doctorSignup);
authRouter.post('/doctor/login', doctorLogin);
authRouter.post('/logout', logout);

authRouter.get('/google', startGoogleAuth('user'));
authRouter.get('/doctor/google', startGoogleAuth('doctor'));
authRouter.get('/google/callback', googleCallback);

export default authRouter;