'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Calendar, Clock, MapPin, User } from 'lucide-react';
import { useBlogPost } from '@/hooks/use-website';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/common/error-state';

export default function DubaiBlogPostDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? '';
  const postQuery = useBlogPost(slug || null);

  if (postQuery.isLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-12 sm:px-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (postQuery.error || !postQuery.data) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-12 sm:px-6">
        <Button variant="outline" size="sm" asChild className="gap-1.5">
          <Link href="/blog">
            <ArrowLeft className="h-4 w-4" />
            Back to Blog
          </Link>
        </Button>
        <ErrorState
          title="Article not found"
          message={postQuery.error?.message ?? 'Unable to load this Dubai HVAC article.'}
          onRetry={() => void postQuery.refetch()}
        />
      </div>
    );
  }

  const post = postQuery.data;
  const paragraphs = post.content.split(/\n{2,}/).filter((p) => p.trim().length > 0);

  return (
    <article className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6">
      <Button variant="outline" size="sm" asChild className="gap-1.5">
        <Link href="/blog">
          <ArrowLeft className="h-4 w-4" />
          Back to Blog
        </Link>
      </Button>

      <header className="space-y-4 border-b pb-6">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="secondary">{post.category}</Badge>
          <span className="flex items-center gap-1 text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 text-primary" />
            {post.dubaiArea}
          </span>
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">{post.title}</h1>
        <p className="text-base leading-relaxed text-muted-foreground">{post.excerpt}</p>

        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-primary" />
            {post.author}
          </span>
          <span className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-primary" />
            {post.createdAt.slice(0, 10)}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-primary" />
            {post.readTimeMinutes} min read
          </span>
        </div>
      </header>

      <div className="space-y-5 text-base leading-7 text-foreground/90">
        {paragraphs.map((para, idx) => (
          <p key={idx}>{para}</p>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-muted/40 p-5">
        <div>
          <p className="font-semibold">Need this AC service in {post.dubaiArea}?</p>
          <p className="text-xs text-muted-foreground">
            Book our technicians online or send an inquiry to our dispatch desk.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href="/contact">Contact Us</Link>
          </Button>
          <Button asChild>
            <Link href="/services">Book Service</Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
