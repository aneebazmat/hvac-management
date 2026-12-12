'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  Building2,
  CalendarClock,
  Home,
  PackageCheck,
  ShieldCheck,
  Store,
  Users,
  Warehouse,
  Wrench,
} from 'lucide-react';
import { usePublicStats } from '@/hooks/use-website';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

const SECTORS = [
  {
    title: 'Residential Villas & Homes',
    description: 'Split, multi-split & inverter upgrades engineered for silent bedroom cooling.',
    icon: Home,
    tag: 'Homeowners',
  },
  {
    title: 'Offices, Clinics & Mosques',
    description: 'High-capacity floor-standing & cassette installations with preventive AMC.',
    icon: Building2,
    tag: 'Commercial',
  },
  {
    title: 'Cafes, Marts & Showrooms',
    description: 'Refrigeration, display chillers, air curtains, and rapid compressor repair.',
    icon: Store,
    tag: 'Retail',
  },
  {
    title: 'Contractors & Wholesale Trade',
    description: 'Bulk T3 units, R32/R410A cylinders, copper rolls, and priority warehouse dispatch.',
    icon: Warehouse,
    tag: 'Wholesale',
  },
];

interface CustomersServedBandProps {
  showSectors?: boolean;
}

export function CustomersServedBand({ showSectors = true }: CustomersServedBandProps) {
  const statsQuery = usePublicStats();
  const stats = statsQuery.data;

  const establishedYear = stats?.establishedYear ?? 2011;
  const yearsOfService =
    stats?.yearsOfService ?? Math.max(15, new Date().getFullYear() - establishedYear);
  const totalCustomersServed =
    stats?.totalCustomersServed ?? 12500 + (stats?.customersServed ?? 0);
  const totalJobsHandled =
    stats?.totalJobsHandled ?? 28400 + (stats?.totalServiceOrders ?? 0);
  const totalUnitsDelivered =
    stats?.totalUnitsDelivered ?? 36000 + (stats?.unitsDelivered ?? 0);

  const metrics = [
    {
      label: 'Years in Service',
      value: `${yearsOfService}+ Years`,
      sub: `Est. ${establishedYear} · Grows automatically every year`,
      icon: CalendarClock,
      accent: 'from-amber-500/15 to-orange-500/5',
    },
    {
      label: 'Customers Served',
      value: `${totalCustomersServed.toLocaleString()}+`,
      sub: stats
        ? `Includes ${stats.customersServed} live active customer accounts`
        : 'Retail homeowners & commercial clients',
      icon: Users,
      accent: 'from-cyan-500/15 to-primary/5',
    },
    {
      label: 'Service & Dispatch Jobs',
      value: `${totalJobsHandled.toLocaleString()}+`,
      sub: stats
        ? `${stats.totalServiceOrders} live system jobs (${stats.completedServices} completed)`
        : 'Certified HVAC visits & seasonal AMCs',
      icon: Wrench,
      accent: 'from-emerald-500/15 to-teal-500/5',
    },
    {
      label: 'Units Sold & Delivered',
      value: `${totalUnitsDelivered.toLocaleString()}+`,
      sub: stats
        ? `${stats.activeBrands} OEM brands · ${stats.activeProducts} live catalog SKUs`
        : 'Serial-tracked HVAC systems & appliances',
      icon: PackageCheck,
      accent: 'from-blue-500/15 to-indigo-500/5',
    },
  ];

  return (
    <section className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="gap-1.5 border-primary/30 px-3 py-1">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              {yearsOfService}+ Years of Excellence (Since {establishedYear})
            </Badge>
            <Badge variant="secondary" className="gap-1 px-2.5 py-1 text-xs">
              <Award className="h-3 w-3 text-primary" />
              Live Auto-Updating Milestones
            </Badge>
          </div>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Proven Track Record &amp; Customers Served
          </h2>
        </div>
        <p className="max-w-md text-xs leading-relaxed text-muted-foreground sm:text-sm">
          Built on {yearsOfService}+ years of field heritage and updated automatically with every new
          customer order, dispatched technician visit, and delivered unit.
        </p>
      </div>

      {/* Cumulative Heritage + Live Auto-Incrementing Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m, idx) => {
          const Icon = m.icon;
          return (
            <motion.div
              key={m.label}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: idx * 0.05 }}
              whileHover={{ y: -5 }}
            >
              <Card className="group relative h-full overflow-hidden border-border/80 bg-card transition-all duration-300 hover:border-primary/40 hover:shadow-xl">
                <div
                  className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${m.accent} opacity-60 transition-opacity group-hover:opacity-100`}
                />
                <CardContent className="relative space-y-3 p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {m.label}
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <p className="font-mono text-3xl font-extrabold tracking-tight text-foreground">
                    {m.value}
                  </p>
                  <p className="text-xs text-muted-foreground">{m.sub}</p>
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {/* Sectors We Serve Hover Cards */}
      {showSectors && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SECTORS.map((sector, idx) => {
            const Icon = sector.icon;
            return (
              <motion.div
                key={sector.title}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.08 + idx * 0.05 }}
                whileHover={{ y: -4 }}
              >
                <Card className="group h-full border-border/80 transition-all duration-300 hover:border-primary/40 hover:bg-accent/30 hover:shadow-md">
                  <CardContent className="space-y-2.5 p-5">
                    <div className="flex items-center justify-between">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border bg-background text-primary shadow-sm transition-transform duration-300 group-hover:scale-110">
                        <Icon className="h-4 w-4" />
                      </div>
                      <Badge variant="secondary" className="text-[10px]">
                        {sector.tag}
                      </Badge>
                    </div>
                    <h3 className="pt-1 text-sm font-bold text-foreground">{sector.title}</h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {sector.description}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </section>
  );
}
