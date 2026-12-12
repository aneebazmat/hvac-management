import { NextFunction, Request, Response, Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { sendSuccess } from '../../utils/response';
import {
  updateShopProfileSchema,
  type UpdateShopProfileInput,
} from './shopProfile.schema';
import { getShopProfile, updateShopProfile } from './shopProfile.service';

export const shopProfileRouter = Router();

shopProfileRouter.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const profile = await getShopProfile();
    sendSuccess(res, profile);
  } catch (err) {
    next(err);
  }
});

shopProfileRouter.patch(
  '/',
  authenticate,
  authorizeRoles('Administrator'),
  validate({ body: updateShopProfileSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await updateShopProfile(req.body as UpdateShopProfileInput);
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  },
);
