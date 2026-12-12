import { query } from '../../db/pool';

export interface SiteSlideRecord {
  slideId: number;
  pageKey: string;
  sortOrder: number;
  src: string;
  alt: string;
  badge: string | null;
  title: string;
  subtitle: string | null;
}

interface RawSlideRow {
  SlideId: number;
  PageKey: string;
  SortOrder: number;
  ImageUrl: string;
  AltText: string;
  Badge: string | null;
  Title: string;
  Subtitle: string | null;
}

export async function listSiteSlides(pageKey?: string): Promise<SiteSlideRecord[]> {
  const res = await query<RawSlideRow>(
    `IF OBJECT_ID(N'dbo.SiteSlide', N'U') IS NOT NULL
     BEGIN
       SELECT SlideId, PageKey, SortOrder, ImageUrl, AltText, Badge, Title, Subtitle
       FROM dbo.SiteSlide
       WHERE IsActive = 1
         AND (@PageKey IS NULL OR PageKey = @PageKey)
       ORDER BY PageKey ASC, SortOrder ASC, SlideId ASC;
     END`,
    {
      PageKey: pageKey?.trim() || null,
    },
  );

  return res.recordset.map((row) => ({
    slideId: row.SlideId,
    pageKey: row.PageKey,
    sortOrder: row.SortOrder,
    src: row.ImageUrl,
    alt: row.AltText,
    badge: row.Badge,
    title: row.Title,
    subtitle: row.Subtitle,
  }));
}
