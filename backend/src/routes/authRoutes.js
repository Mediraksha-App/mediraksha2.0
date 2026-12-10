import router from 'express';
import { startGoogleAuth, googleCallback } from '../controllers/googleAuthController.js';
import { signup, login, doctorLogin, doctorSignup, logout } from '../controllers/authController.js';

const authRouter = router();

authRouter.post('/signup', signup);
authRouter.post('/login', login);
authRouter.post('/doctor/signup', doctorSignup);
authRouter.post('/doctor/login', doctorLogin);
authRouter.post('/logout', logout);

authRouter.get('/google', startGoogleAuth('user'));
authRouter.get('/doctor/google', startGoogleAuth('doctor'));
authRouter.get('/google/callback', googleCallback);

export default authRouter;