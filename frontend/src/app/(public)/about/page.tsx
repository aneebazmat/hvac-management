'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Snowflake,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';
import { useBrands } from '@/hooks/use-catalog';
import { useShopProfile } from '@/hooks/use-shop-profile';
import { useSiteSlides } from '@/hooks/use-website';
import { resolveMediaUrl } from '@/lib/media';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CustomersServedBand } from '@/components/public/customers-served-band';
import { CustomerReviewsSection } from '@/components/public/customer-reviews-section';
import { ImageSlider, type SliderSlide } from '@/components/public/image-slider';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Site & Load Assessment',
    description: 'Room volume, sun exposure, ductwork, and electrical load verified before unit sizing.',
    icon: ClipboardCheck,
  },
  {
    step: '02',
    title: 'Serial-Tracked Supply',
    description: 'Every split, cassette, and appliance is scanned out from warehouse inventory.',
    icon: Truck,
  },
  {
    step: '03',
    title: 'Certified Commissioning',
    description: 'Nitrogen pressure test, micron vacuum draw, and superheat calibration on handover.',
    icon: Wrench,
  },
  {
    step: '04',
    title: 'Warranty & Aftercare',
    description: 'Recorded service logs, clean coil wash reminders, and genuine OEM spare parts.',
    icon: ShieldCheck,
  },
];

const CORE_PILLARS = [
  {
    title: 'OEM Traceability',
    description:
      'Serial-number unit tracking from warehouse purchase receipt through installation, warranty coverage, and refurbishment.',
    icon: ShieldCheck,
  },
  {
    title: 'Certified Field Technicians',
    description:
      'Multi-technician dispatch teams trained on R32/R410A brazing safety, inverter PCB diagnostics, and ducted static balancing.',
    icon: Users,
  },
  {
    title: 'Dubai & Regional Climate Focus',
    description:
      'Solutions tailored for desert dust storms, high-ambient 48°C condensers, coastal salt protection, and DEWA efficiency optimization.',
    icon: Award,
  },
];

export default function AboutUsPage() {
  const { data: shop } = useShopProfile();
  const brandsQuery = useBrands({ pageSize: 20, isActive: true, sort: 'brandName:asc' });
  const slidesQuery = useSiteSlides('about');
  const brands = brandsQuery.data?.items ?? [];
  const shopImg = resolveMediaUrl(shop.shopImageUrl);
  const heroImg = resolveMediaUrl(shop.heroImageUrl);

  const aboutSlides = React.useMemo<SliderSlide[]>(() => {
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
    const list: SliderSlide[] = [];
    if (shopImg) {
      list.push({
        src: shopImg,
        alt: shop.name,
        badge: 'Showroom & Workshop',
        title: `${shop.name} Display Floor`,
        subtitle: shop.address,
      });
    }
    if (heroImg && heroImg !== shopImg) {
      list.push({
        src: heroImg,
        alt: 'Residential air conditioning units',
        badge: 'Stock Ready',
        title: 'Warehouse Ready Stock',
        subtitle: 'Fast dispatch for Retail & Wholesale orders',
      });
    }
    return list;
  }, [slidesQuery.data, shopImg, heroImg, shop.name, shop.address]);

  return (
    <div className="space-y-4">
      {/* Header + Image Slider */}
      <section className="relative overflow-hidden border-b bg-gradient-to-br from-primary/10 via-background to-cyan-500/10 py-12">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:items-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="space-y-5 lg:col-span-6"
          >
            <Badge variant="outline" className="gap-1.5 border-primary/30 bg-card/80 px-3 py-1">
              <Snowflake className="h-3.5 w-3.5 text-primary" />
              About {shop.name}
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Built for Extreme Summer Reliability &amp; Honest HVAC Craftsmanship
            </h1>
            <p className="text-base leading-relaxed text-muted-foreground">
              {shop.name} supplies residential and commercial HVAC equipment, spare parts, and
              certified installation and repair services backed by real warehouse traceability.
            </p>

            <Card className="border-primary/20 bg-card/80 backdrop-blur-sm">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  <Building2 className="h-4 w-4 text-primary" />
                  Showroom &amp; Workshop Details
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs sm:text-sm">
                <p className="flex items-start gap-2 text-muted-foreground">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{shop.address}</span>
                </p>
                <div className="flex flex-wrap gap-4 pt-1">
                  <p className="flex items-center gap-2 font-mono text-xs text-foreground">
                    <Phone className="h-4 w-4 shrink-0 text-primary" />
                    <span>{shop.phone}</span>
                  </p>
                  {shop.email && (
                    <p className="flex items-center gap-2 text-xs text-foreground">
                      <Mail className="h-4 w-4 shrink-0 text-primary" />
                      <span>{shop.email}</span>
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            <div className="flex flex-wrap gap-3 pt-1">
              <Button asChild className="gap-1.5 shadow-sm transition-transform hover:-translate-y-0.5">
                <Link href="/services">
                  Book a Service Visit
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                variant="outline"
                asChild
                className="transition-transform hover:-translate-y-0.5"
              >
                <Link href="/contact">Get in Touch</Link>
              </Button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="lg:col-span-6"
          >
            <ImageSlider slides={aboutSlides} showThumbnails autoPlayMs={5000} />
          </motion.div>
        </div>
      </section>

      {/* Live Customers Served Band */}
      <CustomersServedBand showSectors={false} />

      {/* Core Pillars */}
      <section className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight">What Sets Us Apart</h2>
          <p className="text-sm text-muted-foreground">
            Engineering standards across trading, service dispatch, and spare-parts supply.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {CORE_PILLARS.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <motion.div
                key={pillar.title}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.06 }}
                whileHover={{ y: -5 }}
              >
                <Card className="group h-full transition-all duration-300 hover:border-primary/40 hover:shadow-lg">
                  <CardHeader className="pb-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="h-5 w-5" />
                    </div>
                    <CardTitle className="pt-2 text-base">{pillar.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs leading-relaxed text-muted-foreground">
                    {pillar.description}
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* 4-Step Engineering & Warranty Workflow */}
      <section className="border-y bg-muted/20 py-12">
        <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6">
          <div className="space-y-1">
            <Badge variant="outline" className="border-primary/30 text-xs">
              End-to-End Quality
            </Badge>
            <h2 className="text-2xl font-bold tracking-tight">How Every Order &amp; Visit Works</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: idx * 0.05 }}
                  whileHover={{ y: -4 }}
                >
                  <Card className="group h-full transition-all duration-300 hover:border-primary/40 hover:shadow-md">
                    <CardContent className="space-y-3 p-5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-primary">
                          STEP {item.step}
                        </span>
                        <Icon className="h-4 w-4 text-primary transition-transform group-hover:scale-110" />
                      </div>
                      <h3 className="text-sm font-bold text-foreground">{item.title}</h3>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Live Brands Carried */}
      <section className="mx-auto max-w-7xl space-y-5 px-4 py-12 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Brands We Carry</h2>
            <p className="text-xs text-muted-foreground">
              Authorized stock and parts support across leading HVAC &amp; appliance manufacturers.
            </p>
          </div>
          <Wrench className="h-5 w-5 text-primary" />
        </div>

        <div className="grid gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {brands.map((brand) => (
            <div
              key={brand.brandId}
              className="group flex items-center gap-2 rounded-lg border bg-card px-3.5 py-3 text-sm font-medium shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-primary transition-transform group-hover:scale-110" />
              <span className="truncate">{brand.brandName}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Customer Reviews */}
      <CustomerReviewsSection />
    </div>
  );
}
