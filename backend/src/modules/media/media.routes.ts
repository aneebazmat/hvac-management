import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { NotFoundError } from '../../utils/appError';
import { sendSuccess } from '../../utils/response';
import {
  getEmployeeImageMap,
  getMediaAssetById,
  getProductImageMap,
  isValidMediaUrl,
  saveUploadedImage,
  setEmployeeImage,
  setProductImage,
} from './media.service';

const uploadImageSchema = z.object({
  fileName: z.string().trim().min(1).max(150),
  dataUrl: z.string().min(16).max(6_500_000),
});

const mediaAssetParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const productImageParamSchema = z.object({
  productId: z.coerce.number().int().positive(),
});

const employeeImageParamSchema = z.object({
  employeeId: z.coerce.number().int().positive(),
});

const setImageSchema = z.object({
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .transform((v) => (v === '' ? null : v))
    .refine((v) => v === null || isValidMediaUrl(v), {
      message: 'Image URL must be empty, /api/v1/media/assets/..., /images/..., or a valid http(s) URL',
    }),
});

export const mediaRouter = Router();

mediaRouter.post(
  '/upload',
  authenticate,
  authorizeRoles('Administrator', 'Manager', 'InventoryStaff'),
  validate({ body: uploadImageSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { fileName, dataUrl } = req.body as z.infer<typeof uploadImageSchema>;
      const result = await saveUploadedImage(fileName, dataUrl, req.user?.employeeId ?? null);
      sendSuccess(res, result, 201);
    } catch (err) {
      next(err);
    }
  },
);

mediaRouter.get(
  '/assets/:id',
  validate({ params: mediaAssetParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const assetId = Number(req.params.id);
      const asset = await getMediaAssetById(assetId);
      if (!asset) {
        next(new NotFoundError('Image asset not found'));
        return;
      }

      res.setHeader('Content-Type', asset.mimeType);
      res.setHeader('Content-Length', String(asset.imageData.length));
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('ETag', `"${asset.sha256}"`);
      res.status(200).send(asset.imageData);
    } catch (err) {
      next(err);
    }
  },
);

mediaRouter.get('/product-images', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const map = await getProductImageMap();
    sendSuccess(res, map);
  } catch (err) {
    next(err);
  }
});

mediaRouter.put(
  '/product-images/:productId',
  authenticate,
  authorizeRoles('Administrator', 'Manager', 'InventoryStaff'),
  validate({ params: productImageParamSchema, body: setImageSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const productId = Number(req.params.productId);
      const { imageUrl } = req.body as z.infer<typeof setImageSchema>;
      await setProductImage(productId, imageUrl);
      sendSuccess(res, { productId, imageUrl });
    } catch (err) {
      next(err);
    }
  },
);

mediaRouter.get(
  '/employee-images',
  authenticate,
  authorizeRoles('Administrator', 'Manager'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const map = await getEmployeeImageMap();
      sendSuccess(res, map);
    } catch (err) {
      next(err);
    }
  },
);

mediaRouter.put(
  '/employee-images/:employeeId',
  authenticate,
  authorizeRoles('Administrator'),
  validate({ params: employeeImageParamSchema, body: setImageSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const employeeId = Number(req.params.employeeId);
      const { imageUrl } = req.body as z.infer<typeof setImageSchema>;
      await setEmployeeImage(employeeId, imageUrl);
      sendSuccess(res, { employeeId, imageUrl });
    } catch (err) {
      next(err);
    }
  },
);
