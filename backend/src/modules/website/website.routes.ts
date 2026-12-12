import { NextFunction, Request, Response, Router } from 'express';
import { authenticate } from '../../middleware/auth.middleware';
import { authorizeRoles } from '../../middleware/rbac.middleware';
import { validate } from '../../middleware/validate.middleware';
import { sendSuccess } from '../../utils/response';
import * as blogService from './blog.service';
import * as inquiriesService from './inquiries.service';
import * as reviewsService from './reviews.service';
import * as slidesService from './slides.service';
import {
  bookPublicProductOrder,
  bookPublicServiceOrder,
  getPublicShopStats,
} from './publicBooking.service';
import {
  blogIdParamSchema,
  blogListQuerySchema,
  bookProductSchema,
  bookServiceSchema,
  createBlogSchema,
  createInquirySchema,
  createReviewSchema,
  inquiryIdParamSchema,
  inquiryListQuerySchema,
  reviewIdParamSchema,
  updateBlogSchema,
  updateInquirySchema,
  type BlogListQuery,
  type BookProductInput,
  type BookServiceInput,
  type CreateBlogInput,
  type CreateInquiryInput,
  type CreateReviewInput,
  type InquiryListQuery,
  type UpdateBlogInput,
  type UpdateInquiryInput,
} from './website.schema';

export const blogRouter = Router();
export const inquiriesRouter = Router();
export const publicWebsiteRouter = Router();

blogRouter.get('/', validate({ query: blogListQuerySchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const posts = await blogService.listBlogPosts(req.query as unknown as BlogListQuery);
    sendSuccess(res, posts);
  } catch (err) {
    next(err);
  }
});

blogRouter.get('/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const post = await blogService.getBlogPostBySlugOrId(String(req.params.slug));
    sendSuccess(res, post);
  } catch (err) {
    next(err);
  }
});

blogRouter.post(
  '/',
  authenticate,
  authorizeRoles('Administrator', 'Manager'),
  validate({ body: createBlogSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const created = await blogService.createBlogPost(req.body as CreateBlogInput);
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
});

blogRouter.patch(
  '/:id',
  authenticate,
  authorizeRoles('Administrator', 'Manager'),
  validate({ params: blogIdParamSchema, body: updateBlogSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await blogService.updateBlogPost(
        Number(req.params.id),
        req.body as UpdateBlogInput,
      );
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  },
);

blogRouter.delete(
  '/:id',
  authenticate,
  authorizeRoles('Administrator', 'Manager'),
  validate({ params: blogIdParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await blogService.deleteBlogPost(Number(req.params.id));
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
});

inquiriesRouter.get(
  '/',
  authenticate,
  authorizeRoles('Administrator', 'Manager', 'Sales Staff'),
  validate({ query: inquiryListQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await inquiriesService.listInquiries(req.query as unknown as InquiryListQuery);
    sendSuccess(res, items);
  } catch (err) {
    next(err);
  }
});

inquiriesRouter.post('/', validate({ body: createInquirySchema }), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const created = await inquiriesService.createInquiry(req.body as CreateInquiryInput);
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
});

inquiriesRouter.patch(
  '/:id',
  authenticate,
  authorizeRoles('Administrator', 'Manager', 'Sales Staff'),
  validate({ params: inquiryIdParamSchema, body: updateInquirySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await inquiriesService.updateInquiryStatus(
        Number(req.params.id),
        req.body as UpdateInquiryInput,
      );
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  },
);

inquiriesRouter.delete(
  '/:id',
  authenticate,
  authorizeRoles('Administrator', 'Manager', 'Sales Staff'),
  validate({ params: inquiryIdParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await inquiriesService.deleteInquiry(Number(req.params.id));
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
});

publicWebsiteRouter.get('/stats', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const stats = await getPublicShopStats();
    sendSuccess(res, stats);
  } catch (err) {
    next(err);
  }
});

publicWebsiteRouter.get('/slides', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pageKey =
      typeof req.query.pageKey === 'string' && req.query.pageKey.trim()
        ? req.query.pageKey.trim()
        : undefined;
    const slides = await slidesService.listSiteSlides(pageKey);
    sendSuccess(res, slides);
  } catch (err) {
    next(err);
  }
});

publicWebsiteRouter.get('/reviews', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const serviceTag =
      typeof req.query.serviceTag === 'string' && req.query.serviceTag.trim()
        ? req.query.serviceTag.trim()
        : undefined;
    const result = await reviewsService.listCustomerReviews(serviceTag);
    sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
});

publicWebsiteRouter.post(
  '/reviews',
  validate({ body: createReviewSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await reviewsService.createCustomerReview(req.body as CreateReviewInput);
      sendSuccess(res, created, 201);
    } catch (err) {
      next(err);
    }
  },
);

publicWebsiteRouter.delete(
  '/reviews/:id',
  authenticate,
  authorizeRoles('Administrator', 'Manager'),
  validate({ params: reviewIdParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await reviewsService.deleteCustomerReview(Number(req.params.id));
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  },
);

publicWebsiteRouter.post(
  '/book-service',
  validate({ body: bookServiceSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const booked = await bookPublicServiceOrder(req.body as BookServiceInput);
      sendSuccess(res, booked, 201);
    } catch (err) {
      next(err);
    }
  },
);

publicWebsiteRouter.post(
  '/book-product',
  validate({ body: bookProductSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const booked = await bookPublicProductOrder(req.body as BookProductInput);
      sendSuccess(res, booked, 201);
    } catch (err) {
      next(err);
    }
  },
);
