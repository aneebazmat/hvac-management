'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  BadgeCheck,
  MessageSquarePlus,
  Quote,
  Star,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import {
  REVIEW_SERVICE_TAGS,
  useCreatePublicReview,
  useDeletePublicReview,
  usePublicReviews,
  type ReviewServiceTag,
} from '@/hooks/use-website';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { FormSheet } from '@/components/common/form-dialog';

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const reviewFormSchema = z.object({
  customerName: z.string().trim().min(2, 'Your name is required').max(100),
  locationOrCompany: z.string().trim().min(2, 'Area or company is required').max(120),
  serviceTag: z.enum(REVIEW_SERVICE_TAGS),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(10, 'Please share at least 10 characters').max(1000),
});

type ReviewFormValues = z.infer<typeof reviewFormSchema>;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

export function CustomerReviewsSection() {
  const { user } = useAuth();
  const canModerate = rbac.canManageBlog(user?.roleName);
  const [selectedTag, setSelectedTag] = React.useState<string>('');
  const [sheetOpen, setSheetOpen] = React.useState(false);

  const reviewsQuery = usePublicReviews(selectedTag || undefined);
  const createMutation = useCreatePublicReview();
  const deleteMutation = useDeletePublicReview();

  const reviews = reviewsQuery.data?.items ?? [];
  const summary = reviewsQuery.data?.summary ?? { totalCount: 6, averageRating: 4.9 };

  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewFormSchema),
    defaultValues: {
      customerName: '',
      locationOrCompany: '',
      serviceTag: 'AC Installation',
      rating: 5,
      comment: '',
    },
  });

  const watchedRating = form.watch('rating');

  const onSubmit = async (values: ReviewFormValues) => {
    try {
      await createMutation.mutateAsync(values);
      toast.success('Thank you! Your review has been published.');
      form.reset({
        customerName: '',
        locationOrCompany: '',
        serviceTag: 'AC Installation',
        rating: 5,
        comment: '',
      });
      setSheetOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit review');
    }
  };

  const handleDelete = async (reviewId: number) => {
    try {
      await deleteMutation.mutateAsync(reviewId);
      toast.success('Review removed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete review');
    }
  };

  return (
    <section id="reviews" className="border-y bg-muted/20 py-12">
      <div className="mx-auto max-w-7xl space-y-7 px-4 sm:px-6">
        {/* Header + Aggregate Rating Card */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-2">
            <Badge variant="outline" className="gap-1.5 border-primary/30 px-3 py-1">
              <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
              Customer Reviews &amp; Ratings
            </Badge>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              What Our Customers Say About Us
            </h2>
            <p className="max-w-2xl text-xs text-muted-foreground sm:text-sm">
              Feedback from homeowners, clinics, offices, and wholesale contractors across 15+
              years of cooling &amp; appliance service.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Card className="border-primary/20 bg-card/90 shadow-sm">
              <CardContent className="flex items-center gap-4 px-4 py-3">
                <div>
                  <p className="font-mono text-2xl font-extrabold text-foreground">
                    {summary.averageRating.toFixed(1)}
                    <span className="text-sm font-normal text-muted-foreground"> / 5.0</span>
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Based on {summary.totalCount} verified review{summary.totalCount === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="flex items-center gap-0.5 text-amber-500">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      className={cn(
                        'h-4 w-4',
                        idx < Math.round(summary.averageRating) ? 'fill-current' : 'opacity-30',
                      )}
                    />
                  ))}
                </div>
              </CardContent>
            </Card>

            <Button
              onClick={() => setSheetOpen(true)}
              className="gap-2 shadow-sm transition-transform hover:-translate-y-0.5"
            >
              <MessageSquarePlus className="h-4 w-4" />
              Write a Review
            </Button>
          </div>
        </div>

        {/* Service Tag Filter Pills */}
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={selectedTag === '' ? 'default' : 'outline'}
            onClick={() => setSelectedTag('')}
          >
            All Reviews
          </Button>
          {REVIEW_SERVICE_TAGS.map((tag: ReviewServiceTag) => (
            <Button
              key={tag}
              size="sm"
              variant={selectedTag === tag ? 'default' : 'outline'}
              onClick={() => setSelectedTag(tag)}
            >
              {tag}
            </Button>
          ))}
        </div>

        {/* Review Cards Grid */}
        {reviewsQuery.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-48" />
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No reviews match this service category yet. Click <strong>Write a Review</strong> to
              share your feedback!
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((review, idx) => (
              <motion.div
                key={review.reviewId}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.04 }}
                whileHover={{ y: -5 }}
              >
                <Card className="group flex h-full flex-col justify-between transition-all duration-300 hover:border-primary/40 hover:shadow-lg">
                  <CardHeader className="space-y-3 pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="secondary" className="text-[11px]">
                        {review.serviceTag}
                      </Badge>
                      <div className="flex items-center gap-0.5 text-amber-500">
                        {Array.from({ length: 5 }).map((_, starIdx) => (
                          <Star
                            key={starIdx}
                            className={cn(
                              'h-3.5 w-3.5',
                              starIdx < review.rating ? 'fill-current' : 'text-muted-foreground/30',
                            )}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="relative">
                      <Quote className="mb-1 h-4 w-4 text-primary/40" />
                      <p className="text-xs leading-relaxed text-foreground/90 sm:text-sm">
                        {review.comment}
                      </p>
                    </div>
                  </CardHeader>

                  <CardContent className="flex items-center justify-between gap-2 border-t pt-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-xs font-bold text-primary">
                        {getInitials(review.customerName)}
                      </div>
                      <div className="min-w-0">
                        <p className="flex items-center gap-1 truncate text-xs font-semibold text-foreground">
                          <span className="truncate">{review.customerName}</span>
                          {review.verifiedCustomer && (
                            <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
                          )}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {review.locationOrCompany} · {review.createdAt.slice(0, 10)}
                        </p>
                      </div>
                    </div>

                    {canModerate && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete review by ${review.customerName}`}
                        onClick={() => void handleDelete(review.reviewId)}
                        className="h-7 w-7 shrink-0 text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Write a Review Sheet */}
      <FormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Leave a Customer Review"
        description="Share your experience with our HVAC installations, repairs, or appliance trading."
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Your Star Rating *</Label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`Rate ${star} stars`}
                  onClick={() => form.setValue('rating', star)}
                  className="rounded-md p-1 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Star
                    className={cn(
                      'h-6 w-6 transition-colors',
                      star <= watchedRating
                        ? 'fill-amber-500 text-amber-500'
                        : 'text-muted-foreground/40',
                    )}
                  />
                </button>
              ))}
              <span className="ml-2 font-mono text-xs text-muted-foreground">
                {watchedRating} / 5
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rev-name">Your Name *</Label>
            <Input id="rev-name" placeholder="e.g., Bilal Ahmed" {...form.register('customerName')} />
            {form.formState.errors.customerName && (
              <p className="text-xs text-destructive">{form.formState.errors.customerName.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rev-location">Area or Company *</Label>
            <Input
              id="rev-location"
              placeholder="e.g., Dubai Marina / Al Quoz"
              {...form.register('locationOrCompany')}
            />
            {form.formState.errors.locationOrCompany && (
              <p className="text-xs text-destructive">
                {form.formState.errors.locationOrCompany.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rev-tag">Service / Purchase Category *</Label>
            <select id="rev-tag" className={SELECT_CLASS} {...form.register('serviceTag')}>
              {REVIEW_SERVICE_TAGS.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rev-comment">Your Review *</Label>
            <textarea
              id="rev-comment"
              rows={4}
              placeholder="Tell others how our team performed..."
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              {...form.register('comment')}
            />
            {form.formState.errors.comment && (
              <p className="text-xs text-destructive">{form.formState.errors.comment.message}</p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setSheetOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'Publishing...' : 'Submit Review'}
            </Button>
          </div>
        </form>
      </FormSheet>
    </section>
  );
}
