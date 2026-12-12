import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../../middleware/auth.middleware';
import { validate } from '../../middleware/validate.middleware';
import {
  changePasswordHandler,
  loginHandler,
  logoutHandler,
  meHandler,
  updateMyAvatarHandler,
} from './auth.controller';
import { changePasswordSchema, loginSchema, updateMyAvatarSchema } from './auth.schema';

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many login attempts, please try again later.',
    },
  },
});

export const authRouter = Router();

authRouter.post('/login', loginLimiter, validate({ body: loginSchema }), loginHandler);
authRouter.post('/logout', logoutHandler);
authRouter.get('/me', authenticate, meHandler);
authRouter.patch(
  '/change-password',
  authenticate,
  validate({ body: changePasswordSchema }),
  changePasswordHandler,
);
authRouter.post(
  '/me/avatar',
  authenticate,
  validate({ body: updateMyAvatarSchema }),
  updateMyAvatarHandler,
);
