'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  LayoutDashboard,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  ThermometerSun,
  Wrench,
} from 'lucide-react';
import { useServiceTypes } from '@/hooks/use-services';
import { useShopProfile } from '@/hooks/use-shop-profile';
import { useBlogPosts, useSiteSlides } from '@/hooks/use-website';
import { formatCurrency } from '@/lib/currency';
import { resolveMediaUrl } from '@/lib/media';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CustomersServedBand } from '@/components/public/customers-served-band';
import { CustomerReviewsSection } from '@/components/public/customer-reviews-section';
import { ImageSlider, type SliderSlide } from '@/components/public/image-slider';
import { ProductBookingShowcase } from '@/components/public/product-booking-showcase';

export default function PublicHomePage() {
  const { data: shop } = useShopProfile();
  const serviceTypesQuery = useServiceTypes(true);
  const blogQuery = useBlogPosts({ publishedOnly: true });
  const slidesQuery = useSiteSlides('home');

  const services = serviceTypesQuery.data ?? [];
  const posts = (blogQuery.data ?? []).slice(0, 3);
  const heroImg = resolveMediaUrl(shop.heroImageUrl);
  const shopImg = resolveMediaUrl(shop.shopImageUrl);

  const heroSlides = React.useMemo<SliderSlide[]>(() => {
    const dbSlides = slidesQuery.data ?? [];
    if (dbSlides.length > 0) {
      return dbSlides.map((s) => ({
        src: resolveMediaUrl(s.src),
        alt: s.alt,
        badge: s.badge ?? undefined,
        title: s.title,
        subtitle: s.subtitle ?? undefined,
      }));
    }
    const fallbackList: SliderSlide[] = [];
    if (heroImg) {
      fallbackList.push({
        src: heroImg,
        alt: shop.name,
        badge: 'T3 Tropicalized Cooling',
        title: `${shop.name} Showroom & Engineering`,
        subtitle: 'Certified HVAC sales, installation, and inverter diagnostics.',
      });
    }
    if (shopImg && shopImg !== heroImg) {
      fallbackList.push({
        src: shopImg,
        alt: `${shop.name} workshop and counter`,
        badge: 'Visit Our Showroom',
        title: 'Walk-in Spare Parts & Refrigerant Counter',
        subtitle: shop.address,
      });
    }
    return fallbackList;
  }, [slidesQuery.data, heroImg, shopImg, shop.name, shop.address]);

  return (
    <div>
      {/* Hero with Interactive Image Slider */}
      <section className="relative overflow-hidden border-b bg-gradient-to-br from-primary/10 via-background to-cyan-500/10 py-12 sm:py-16">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-cyan-500/15 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6 lg:col-span-6"
          >
            <div className="space-y-4">
              <Badge
                variant="outline"
                className="gap-1.5 border-primary/30 bg-card/80 px-3 py-1 backdrop-blur-sm"
              >
                <ThermometerSun className="h-3.5 w-3.5 text-primary" />
                15+ Years of Trusted HVAC Engineering · Since 2011
              </Badge>

              <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
                Precision HVAC Systems, Rapid Repairs &amp; Appliance Trading
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                {shop.name} supplies inverter ACs, appliances, spare parts, and certified technician
                services.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Button size="lg" asChild className="gap-2 shadow-md transition-transform hover:-translate-y-0.5">
                  <Link href="/services">
                    <CalendarCheck className="h-4 w-4" />
                    Book HVAC Service
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  asChild
                  className="gap-2 transition-transform hover:-translate-y-0.5"
                >
                  <Link href="/blog">
                    <BookOpen className="h-4 w-4" />
                    Blog
                  </Link>
                </Button>
                <Button size="lg" variant="ghost" asChild className="gap-2">
                  <Link href="/dashboard">
                    <LayoutDashboard className="h-4 w-4 text-primary" />
                    Dashboard
                  </Link>
                </Button>
              </div>
            </div>

            <div className="grid max-w-lg grid-cols-3 gap-4 border-t pt-5">
              <div className="rounded-lg border bg-card/60 p-3 backdrop-blur-sm transition-colors hover:border-primary/40">
                <p className="font-mono text-xl font-bold text-primary sm:text-2xl">4 hrs</p>
                <p className="text-xs text-muted-foreground">Express Dispatch</p>
              </div>
              <div className="rounded-lg border bg-card/60 p-3 backdrop-blur-sm transition-colors hover:border-primary/40">
                <p className="font-mono text-xl font-bold text-primary sm:text-2xl">T3</p>
                <p className="text-xs text-muted-foreground">High-Ambient Units</p>
              </div>
              <div className="rounded-lg border bg-card/60 p-3 backdrop-blur-sm transition-colors hover:border-primary/40">
                <p className="font-mono text-xl font-bold text-primary sm:text-2xl">OEM</p>
                <p className="text-xs text-muted-foreground">Warranty Covered</p>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6"
          >
            <ImageSlider slides={heroSlides} showThumbnails autoPlayMs={5500} />
          </motion.div>
        </div>
      </section>

      {/* Live Customers Served & Sectors Band */}
      <CustomersServedBand showSectors />

      {/* Services */}
      <section className="border-y bg-muted/20 py-12">
        <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <Badge variant="outline" className="gap-1 border-primary/30 text-xs">
                <Sparkles className="h-3 w-3 text-primary" />
                Certified Field Care
              </Badge>
              <h2 className="text-2xl font-bold tracking-tight">Our HVAC Services</h2>
            </div>
            <Button variant="outline" size="sm" asChild className="gap-1.5">
              <Link href="/services">
                Book a Visit
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {serviceTypesQuery.isLoading
              ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-44" />)
              : services.map((st, idx) => (
                  <motion.div
                    key={st.serviceTypeId}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: idx * 0.05 }}
                    whileHover={{ y: -5 }}
                  >
                    <Card className="group flex h-full flex-col justify-between border-border/80 transition-all duration-300 hover:border-primary/40 hover:shadow-lg">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
                            <Wrench className="h-4 w-4" />
                          </div>
                          <Badge variant="secondary" className="font-mono">
                            {formatCurrency(st.defaultCharges)}
                          </Badge>
                        </div>
                        <CardTitle className="pt-2 text-base">{st.serviceName}</CardTitle>
                        <CardDescription className="text-xs">
                          {st.description || 'Certified HVAC inspection and service.'}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <Button
                          variant="ghost"
                          size="sm"
                          asChild
                          className="w-full justify-between px-2 group-hover:text-primary"
                        >
                          <Link href={`/services?serviceTypeId=${st.serviceTypeId}`}>
                            Book Service
                            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          </Link>
                        </Button>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
          </div>
        </div>
      </section>

      {/* All Products & Interactive Product Booking */}
      <ProductBookingShowcase />

      {/* Live Interactive Customer Reviews Section */}
      <CustomerReviewsSection />

      {/* Latest Articles */}
      <section className="mx-auto max-w-7xl space-y-6 px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-2xl font-bold tracking-tight">Latest Articles</h2>
          <Button variant="outline" size="sm" asChild className="gap-1.5">
            <Link href="/blog">
              All Articles
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {blogQuery.isLoading
            ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-52" />)
            : posts.map((post, idx) => (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: idx * 0.05 }}
                  whileHover={{ y: -4 }}
                >
                  <Card className="group flex h-full flex-col justify-between transition-all duration-300 hover:border-primary/40 hover:shadow-lg">
                    <CardHeader className="pb-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Badge variant="secondary">{post.category}</Badge>
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <MapPin className="h-3 w-3 text-primary" />
                          {post.dubaiArea}
                        </span>
                      </div>
                      <CardTitle className="line-clamp-2 pt-2 text-base">
                        <Link href={`/blog/${post.slug}`} className="hover:text-primary">
                          {post.title}
                        </Link>
                      </CardTitle>
                      <CardDescription className="line-clamp-3 text-xs">
                        {post.excerpt}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                      <span>{post.readTimeMinutes} min read</span>
                      <Link
                        href={`/blog/${post.slug}`}
                        className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                      >
                        Read guide
                        <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="border-t bg-gradient-to-r from-primary/10 via-primary/5 to-cyan-500/10 py-10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 sm:px-6">
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-primary">
              <ShieldCheck className="h-4 w-4" />
              Need Support or Bulk Pricing?
            </p>
            <h3 className="text-xl font-bold">{shop.name}</h3>
            <p className="text-sm text-muted-foreground">{shop.address}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" asChild className="gap-1.5 bg-background/80">
              <Link href="/contact">
                <Phone className="h-4 w-4 text-primary" />
                {shop.phone}
              </Link>
            </Button>
            <Button asChild className="shadow-sm transition-transform hover:-translate-y-0.5">
              <Link href="/contact">Contact Us</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
