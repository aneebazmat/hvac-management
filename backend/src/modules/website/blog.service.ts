import { query } from '../../db/pool';
import { BusinessRuleError, NotFoundError } from '../../utils/appError';
import type { BlogCategory, BlogListQuery, CreateBlogInput, UpdateBlogInput } from './website.schema';

export interface BlogPost {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: BlogCategory;
  dubaiArea: string;
  author: string;
  readTimeMinutes: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

interface RawBlogRow {
  BlogPostId: number;
  Slug: string;
  Title: string;
  Excerpt: string;
  Content: string;
  Category: BlogCategory;
  DubaiArea: string;
  Author: string;
  ReadTimeMinutes: number;
  IsPublished: boolean;
  CreatedAt: Date | string;
  UpdatedAt: Date | string;
}

function mapBlogRow(row: RawBlogRow): BlogPost {
  return {
    id: row.BlogPostId,
    slug: row.Slug,
    title: row.Title,
    excerpt: row.Excerpt,
    content: row.Content,
    category: row.Category,
    dubaiArea: row.DubaiArea,
    author: row.Author,
    readTimeMinutes: Number(row.ReadTimeMinutes),
    isPublished: Boolean(row.IsPublished),
    createdAt: new Date(row.CreatedAt).toISOString(),
    updatedAt: new Date(row.UpdatedAt).toISOString(),
  };
}

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return base || `dubai-hvac-${Date.now()}`;
}

async function ensureBlogTableExists(): Promise<void> {
  const check = await query<{ HasTable: number | null }>(
    `SELECT OBJECT_ID(N'dbo.BlogPost', N'U') AS HasTable`,
  );
  if (!check.recordset[0]?.HasTable) {
    throw new BusinessRuleError('Apply backend/sql/07_website_tables.sql before modifying blog articles.');
  }
}

export async function listBlogPosts(filters: BlogListQuery): Promise<BlogPost[]> {
  const searchTerm = filters.search.trim();
  const hasSearch = searchTerm.length > 0;
  const hasCategory = Boolean(filters.category);
  const publishedOnly = Boolean(filters.publishedOnly);

  const res = await query<RawBlogRow>(
    `IF OBJECT_ID(N'dbo.BlogPost', N'U') IS NOT NULL
     BEGIN
       SELECT
         BlogPostId, Slug, Title, Excerpt, Content,
         Category, DubaiArea, Author, ReadTimeMinutes,
         IsPublished, CreatedAt, UpdatedAt
       FROM dbo.BlogPost
       WHERE (@PublishedOnly = 0 OR IsPublished = 1)
         AND (@Category IS NULL OR Category = @Category)
         AND (
           @SearchPattern IS NULL
           OR Title LIKE @SearchPattern
           OR Excerpt LIKE @SearchPattern
           OR DubaiArea LIKE @SearchPattern
           OR Category LIKE @SearchPattern
           OR Author LIKE @SearchPattern
         )
       ORDER BY CreatedAt DESC, BlogPostId DESC;
     END`,
    {
      PublishedOnly: publishedOnly ? 1 : 0,
      Category: hasCategory ? filters.category! : null,
      SearchPattern: hasSearch ? `%${searchTerm}%` : null,
    },
  );

  return res.recordset.map(mapBlogRow);
}

export async function getBlogPostBySlugOrId(slugOrId: string): Promise<BlogPost> {
  const numericId = Number(slugOrId);
  const isNum = Number.isInteger(numericId) && numericId > 0;

  const res = await query<RawBlogRow>(
    `IF OBJECT_ID(N'dbo.BlogPost', N'U') IS NOT NULL
     BEGIN
       SELECT TOP 1
         BlogPostId, Slug, Title, Excerpt, Content,
         Category, DubaiArea, Author, ReadTimeMinutes,
         IsPublished, CreatedAt, UpdatedAt
       FROM dbo.BlogPost
       WHERE Slug = @Slug
          OR (@NumericId IS NOT NULL AND BlogPostId = @NumericId);
     END`,
    {
      Slug: slugOrId,
      NumericId: isNum ? numericId : null,
    },
  );

  const row = res.recordset[0];
  if (!row) {
    throw new NotFoundError(`Blog post "${slugOrId}" not found`);
  }
  return mapBlogRow(row);
}

export async function createBlogPost(input: CreateBlogInput): Promise<BlogPost> {
  await ensureBlogTableExists();

  const baseSlug = slugify(input.title);
  const slugCheck = await query<{ ExistingCount: number }>(
    `SELECT COUNT(*) AS ExistingCount FROM dbo.BlogPost WHERE Slug = @Slug`,
    { Slug: baseSlug },
  );
  const slug =
    (slugCheck.recordset[0]?.ExistingCount ?? 0) > 0 ? `${baseSlug}-${Date.now()}` : baseSlug;

  const insertRes = await query<RawBlogRow>(
    `INSERT INTO dbo.BlogPost
       (Slug, Title, Excerpt, Content, Category, DubaiArea, Author, ReadTimeMinutes, IsPublished, CreatedAt, UpdatedAt)
     OUTPUT
       INSERTED.BlogPostId, INSERTED.Slug, INSERTED.Title, INSERTED.Excerpt, INSERTED.Content,
       INSERTED.Category, INSERTED.DubaiArea, INSERTED.Author, INSERTED.ReadTimeMinutes,
       INSERTED.IsPublished, INSERTED.CreatedAt, INSERTED.UpdatedAt
     VALUES
       (@Slug, @Title, @Excerpt, @Content, @Category, @DubaiArea, @Author, @ReadTimeMinutes, @IsPublished, SYSUTCDATETIME(), SYSUTCDATETIME())`,
    {
      Slug: slug,
      Title: input.title,
      Excerpt: input.excerpt,
      Content: input.content,
      Category: input.category,
      DubaiArea: input.dubaiArea,
      Author: input.author,
      ReadTimeMinutes: input.readTimeMinutes,
      IsPublished: input.isPublished ?? true ? 1 : 0,
    },
  );

  const created = insertRes.recordset[0];
  if (!created) {
    throw new Error('Failed to create blog post');
  }
  return mapBlogRow(created);
}

export async function updateBlogPost(id: number, input: UpdateBlogInput): Promise<BlogPost> {
  await ensureBlogTableExists();

  const existingRes = await query<RawBlogRow>(
    `SELECT BlogPostId, Slug, Title, Excerpt, Content, Category, DubaiArea, Author, ReadTimeMinutes, IsPublished, CreatedAt, UpdatedAt
     FROM dbo.BlogPost
     WHERE BlogPostId = @BlogPostId`,
    { BlogPostId: id },
  );
  const current = existingRes.recordset[0];
  if (!current) {
    throw new NotFoundError(`Blog post ${id} not found`);
  }

  const updateRes = await query<RawBlogRow>(
    `UPDATE dbo.BlogPost
     SET Title = @Title,
         Excerpt = @Excerpt,
         Content = @Content,
         Category = @Category,
         DubaiArea = @DubaiArea,
         Author = @Author,
         ReadTimeMinutes = @ReadTimeMinutes,
         IsPublished = @IsPublished,
         UpdatedAt = SYSUTCDATETIME()
     OUTPUT
       INSERTED.BlogPostId, INSERTED.Slug, INSERTED.Title, INSERTED.Excerpt, INSERTED.Content,
       INSERTED.Category, INSERTED.DubaiArea, INSERTED.Author, INSERTED.ReadTimeMinutes,
       INSERTED.IsPublished, INSERTED.CreatedAt, INSERTED.UpdatedAt
     WHERE BlogPostId = @BlogPostId`,
    {
      BlogPostId: id,
      Title: input.title ?? current.Title,
      Excerpt: input.excerpt ?? current.Excerpt,
      Content: input.content ?? current.Content,
      Category: input.category ?? current.Category,
      DubaiArea: input.dubaiArea ?? current.DubaiArea,
      Author: input.author ?? current.Author,
      ReadTimeMinutes: input.readTimeMinutes ?? current.ReadTimeMinutes,
      IsPublished: (input.isPublished !== undefined ? input.isPublished : Boolean(current.IsPublished))
        ? 1
        : 0,
    },
  );

  return mapBlogRow(updateRes.recordset[0]!);
}

export async function deleteBlogPost(id: number): Promise<{ deleted: true; id: number }> {
  await ensureBlogTableExists();

  const delRes = await query<{ BlogPostId: number }>(
    `DELETE FROM dbo.BlogPost
     OUTPUT DELETED.BlogPostId
     WHERE BlogPostId = @BlogPostId`,
    { BlogPostId: id },
  );

  if (!delRes.recordset[0]) {
    throw new NotFoundError(`Blog post ${id} not found`);
  }
  return { deleted: true, id };
}
