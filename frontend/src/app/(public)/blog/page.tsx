'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, BookOpen, MapPin, Pencil, Plus, Search, Trash2, User } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import {
  BLOG_CATEGORIES,
  useBlogPosts,
  useCreateBlogPost,
  useDeleteBlogPost,
  useUpdateBlogPost,
  type BlogPostRecord,
} from '@/hooks/use-website';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { FormSheet } from '@/components/common/form-dialog';

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const blogFormSchema = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters').max(160),
  excerpt: z.string().trim().min(10, 'Summary must be at least 10 characters').max(360),
  content: z.string().trim().min(30, 'Content must be at least 30 characters').max(15000),
  category: z.enum(BLOG_CATEGORIES),
  dubaiArea: z.string().trim().min(2, 'Dubai area is required').max(80),
  author: z.string().trim().min(2, 'Author is required').max(80),
  readTimeMinutes: z.coerce.number().int().min(1).max(60),
  isPublished: z.boolean(),
});

type BlogFormValues = z.infer<typeof blogFormSchema>;

export default function DubaiBlogPage() {
  const { user } = useAuth();
  const canManageBlog = rbac.canManageBlog(user?.roleName);
  const [search, setSearch] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState('');
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editingPost, setEditingPost] = React.useState<BlogPostRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<BlogPostRecord | null>(null);

  const postsQuery = useBlogPosts({
    search: search || undefined,
    category: categoryFilter || undefined,
  });
  const createMutation = useCreateBlogPost();
  const updateMutation = useUpdateBlogPost();
  const deleteMutation = useDeleteBlogPost();

  const posts = postsQuery.data ?? [];

  const form = useForm<BlogFormValues>({
    resolver: zodResolver(blogFormSchema),
    defaultValues: {
      title: '',
      excerpt: '',
      content: '',
      category: 'Summer Prep',
      dubaiArea: 'Dubai Marina',
      author: 'HVAC Engineering Desk',
      readTimeMinutes: 5,
      isPublished: true,
    },
  });

  const openEditor = (post: BlogPostRecord | null) => {
    setEditingPost(post);
    form.reset({
      title: post?.title ?? '',
      excerpt: post?.excerpt ?? '',
      content: post?.content ?? '',
      category: post?.category ?? 'Summer Prep',
      dubaiArea: post?.dubaiArea ?? 'Dubai Marina',
      author: post?.author ?? 'HVAC Engineering Desk',
      readTimeMinutes: post?.readTimeMinutes ?? 5,
      isPublished: post?.isPublished ?? true,
    });
    setEditorOpen(true);
  };

  const onSubmit = async (values: BlogFormValues) => {
    try {
      if (editingPost) {
        await updateMutation.mutateAsync({ id: editingPost.id, payload: values });
        toast.success('Article updated');
      } else {
        await createMutation.mutateAsync(values);
        toast.success('Dubai HVAC article published');
      }
      setEditorOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save article');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      toast.success('Article deleted');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete article');
    }
  };

  const isBusy = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Badge variant="outline" className="gap-1.5 border-primary/30 px-3 py-1">
            <BookOpen className="h-3.5 w-3.5 text-primary" />
            Blog
          </Badge>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Dubai Cooling Guides, DEWA Tips &amp; Technical Notes
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            Dubai cooling guides, energy tips, and HVAC maintenance notes.
          </p>
        </div>

        {canManageBlog && (
          <Button onClick={() => openEditor(null)} className="gap-1.5">
            <Plus className="h-4 w-4" />
            New Article
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={categoryFilter === '' ? 'default' : 'outline'}
            onClick={() => setCategoryFilter('')}
          >
            All Topics
          </Button>
          {BLOG_CATEGORIES.map((cat) => (
            <Button
              key={cat}
              size="sm"
              variant={categoryFilter === cat ? 'default' : 'outline'}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat}
            </Button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            aria-label="Search Dubai blog posts"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search area, topic, refrigerant..."
            className="pl-8"
          />
        </div>
      </div>

      {/* Articles Grid */}
      {postsQuery.isLoading ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-60" />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="font-medium">No matching Dubai HVAC articles found.</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Clear your search filter or publish a new article above.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((post, idx) => (
            <motion.div
              key={post.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: idx * 0.04 }}
              whileHover={{ y: -5 }}
            >
              <Card className="group flex h-full flex-col justify-between overflow-hidden transition-all duration-300 hover:border-primary/40 hover:shadow-lg">
                <div className="h-1 w-full bg-gradient-to-r from-primary/60 via-cyan-500/60 to-primary/20 opacity-75 transition-opacity group-hover:opacity-100" />
                <CardHeader className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="secondary">{post.category}</Badge>
                    {!post.isPublished && <Badge variant="outline">Draft</Badge>}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 text-primary" />
                    <span>{post.dubaiArea}</span>
                    <span>·</span>
                    <span>{post.readTimeMinutes} min read</span>
                  </div>
                  <CardTitle className="line-clamp-2 text-lg">
                    <Link href={`/blog/${post.slug}`} className="hover:text-primary">
                      {post.title}
                    </Link>
                  </CardTitle>
                  <CardDescription className="line-clamp-3 text-xs leading-relaxed">
                    {post.excerpt}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-3 border-t pt-3">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <User className="h-3.5 w-3.5" />
                      {post.author}
                    </span>
                    <span>{post.createdAt.slice(0, 10)}</span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <Button variant="ghost" size="sm" asChild className="px-2 text-primary">
                      <Link href={`/blog/${post.slug}`} className="gap-1">
                        Read Article
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </Button>
                    {canManageBlog && (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${post.title}`}
                          onClick={() => openEditor(post)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${post.title}`}
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget(post)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <FormSheet
        open={editorOpen}
        onOpenChange={setEditorOpen}
        title={editingPost ? 'Edit Article' : 'New Article'}
        description="Write or update a blog article."
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="bl-title">Title *</Label>
            <Input id="bl-title" placeholder="DEWA Cooling Optimization in Palm Jumeirah" {...form.register('title')} />
            {form.formState.errors.title && (
              <p className="text-xs text-destructive">{form.formState.errors.title.message}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bl-cat">Category *</Label>
              <select id="bl-cat" className={SELECT_CLASS} {...form.register('category')}>
                {BLOG_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bl-area">Dubai Community / Area *</Label>
              <Input id="bl-area" placeholder="Downtown Dubai & DIFC" {...form.register('dubaiArea')} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bl-author">Author *</Label>
              <Input id="bl-author" {...form.register('author')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bl-read">Read Time (mins) *</Label>
              <Input id="bl-read" type="number" min={1} max={60} {...form.register('readTimeMinutes')} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bl-excerpt">Summary Excerpt *</Label>
            <textarea
              id="bl-excerpt"
              rows={2}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              {...form.register('excerpt')}
            />
            {form.formState.errors.excerpt && (
              <p className="text-xs text-destructive">{form.formState.errors.excerpt.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bl-content">Full Article Content *</Label>
            <textarea
              id="bl-content"
              rows={7}
              placeholder="Write detailed Dubai HVAC insights separated by blank lines..."
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              {...form.register('content')}
            />
            {form.formState.errors.content && (
              <p className="text-xs text-destructive">{form.formState.errors.content.message}</p>
            )}
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input accent-primary"
              {...form.register('isPublished')}
            />
            Published on website
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isBusy}>
              {isBusy ? 'Saving...' : editingPost ? 'Save Article' : 'Publish Article'}
            </Button>
          </div>
        </form>
      </FormSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Blog Article"
        description={`Delete "${deleteTarget?.title ?? ''}" permanently from the blog?`}
        confirmLabel="Delete Article"
        variant="destructive"
        loading={deleteMutation.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
