'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { CalendarCheck, CheckCircle2, Clock, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { useServiceTypes } from '@/hooks/use-services';
import { useShopProfile } from '@/hooks/use-shop-profile';
import {
  useBookPublicService,
  useSiteSlides,
  type BookServiceResponse,
} from '@/hooks/use-website';
import { formatCurrency } from '@/lib/currency';
import { resolveMediaUrl } from '@/lib/media';
import { ImageSlider, type SliderSlide } from '@/components/public/image-slider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const bookingSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(60),
  lastName: z.string().trim().min(1, 'Last name is required').max(60),
  phone: z.string().trim().min(5, 'Phone number is required').max(25),
  email: z.string().trim().email('Invalid email').max(150).optional().or(z.literal('')),
  serviceTypeId: z.coerce.number().int().positive('Please select a service'),
  scheduleDate: z.string().optional(),
  serviceAddress: z.string().trim().min(5, 'Service address is required').max(300),
  problemDescription: z.string().trim().max(1000).optional(),
});

type BookingFormValues = z.infer<typeof bookingSchema>;

function ServicesPageContent() {
  const searchParams = useSearchParams();
  const initialServiceId = Number(searchParams.get('serviceTypeId')) || 0;

  const serviceTypesQuery = useServiceTypes(true);
  const { data: shop } = useShopProfile();
  const slidesQuery = useSiteSlides('services');
  const bookMutation = useBookPublicService();
  const [bookedReceipt, setBookedReceipt] = React.useState<BookServiceResponse | null>(null);

  const services = React.useMemo(() => serviceTypesQuery.data ?? [], [serviceTypesQuery.data]);
  const defaultTypeId = initialServiceId || services[0]?.serviceTypeId || 0;

  const form = useForm<BookingFormValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      phone: '',
      email: '',
      serviceTypeId: defaultTypeId,
      scheduleDate: new Date().toISOString().slice(0, 10),
      serviceAddress: '',
      problemDescription: '',
    },
  });

  React.useEffect(() => {
    if (defaultTypeId > 0 && form.getValues('serviceTypeId') === 0) {
      form.setValue('serviceTypeId', defaultTypeId);
    }
  }, [defaultTypeId, form]);

  const selectServiceForBooking = (id: number) => {
    form.setValue('serviceTypeId', id);
    document.getElementById('service-booking-form')?.scrollIntoView({ behavior: 'smooth' });
  };

  const serviceSlides = React.useMemo<SliderSlide[]>(() => {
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
    const heroImg = resolveMediaUrl(shop.heroImageUrl);
    return heroImg
      ? [
          {
            src: heroImg,
            alt: shop.name,
            badge: 'Clean Handover',
            title: 'Upfront Quotes & Serial Logging',
            subtitle: 'Every visit receives a tracked booking reference and warranty log.',
          },
        ]
      : [];
  }, [slidesQuery.data, shop.heroImageUrl, shop.name]);

  const onSubmit = async (values: BookingFormValues) => {
    try {
      const receipt = await bookMutation.mutateAsync({
        firstName: values.firstName,
        lastName: values.lastName,
        phone: values.phone,
        email: values.email?.trim() || null,
        serviceTypeId: values.serviceTypeId,
        scheduleDate: values.scheduleDate || null,
        serviceAddress: values.serviceAddress,
        problemDescription: values.problemDescription?.trim() || null,
      });
      setBookedReceipt(receipt);
      toast.success(`Service booking #${receipt.serviceOrderId} confirmed`);
      form.reset({
        firstName: '',
        lastName: '',
        phone: '',
        email: '',
        serviceTypeId: defaultTypeId,
        scheduleDate: new Date().toISOString().slice(0, 10),
        serviceAddress: '',
        problemDescription: '',
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to book service request');
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-12 sm:px-6">
      {/* Animated Header + Field Work Slider */}
      <div className="grid gap-8 rounded-2xl border bg-gradient-to-br from-primary/10 via-card to-cyan-500/10 p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="space-y-4 lg:col-span-6"
        >
          <Badge variant="outline" className="gap-1.5 border-primary/30 bg-background/80 px-3 py-1">
            <Wrench className="h-3.5 w-3.5 text-primary" />
            Services &amp; Dispatch
          </Badge>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            HVAC Repair, Installation &amp; Maintenance
          </h1>
          <p className="max-w-2xl text-base text-muted-foreground">
            Transparent service rates, calibrated tools, and fast online visit scheduling by our
            certified technicians.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Button
              onClick={() =>
                document.getElementById('service-booking-form')?.scrollIntoView({ behavior: 'smooth' })
              }
              className="gap-1.5 shadow-sm transition-transform hover:-translate-y-0.5"
            >
              <CalendarCheck className="h-4 w-4" />
              Schedule Technician Visit
            </Button>
            <Button variant="outline" asChild>
              <Link href="/#products">Browse &amp; Book Products</Link>
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-3 pt-2 text-xs">
            <div className="rounded-lg border bg-background/70 p-2.5">
              <p className="flex items-center gap-1 font-semibold text-foreground">
                <Clock className="h-3.5 w-3.5 text-primary" /> Same-Day
              </p>
              <p className="mt-0.5 text-muted-foreground">Urgent cooling triage</p>
            </div>
            <div className="rounded-lg border bg-background/70 p-2.5">
              <p className="flex items-center gap-1 font-semibold text-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" /> Upfront
              </p>
              <p className="mt-0.5 text-muted-foreground">Clear standard rates</p>
            </div>
            <div className="rounded-lg border bg-background/70 p-2.5">
              <p className="flex items-center gap-1 font-semibold text-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary" /> OEM Gas
              </p>
              <p className="mt-0.5 text-muted-foreground">R32 / R410A / R22</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.08 }}
          className="lg:col-span-6"
        >
          <ImageSlider slides={serviceSlides} autoPlayMs={5000} />
        </motion.div>
      </div>

      {/* Live Services Catalog */}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {serviceTypesQuery.isLoading
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-52" />)
          : services.map((st, idx) => (
              <motion.div
                key={st.serviceTypeId}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
                whileHover={{ y: -5 }}
              >
                <Card className="group flex h-full flex-col justify-between transition-all duration-300 hover:border-primary/40 hover:shadow-lg">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
                        <Wrench className="h-4 w-4" />
                      </div>
                      <Badge variant="secondary" className="font-mono text-xs">
                        {formatCurrency(st.defaultCharges)}
                      </Badge>
                    </div>
                    <CardTitle className="pt-3 text-lg">{st.serviceName}</CardTitle>
                    <CardDescription className="text-xs leading-relaxed">
                      {st.description || 'Complete inspection and service.'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      variant="outline"
                      className="w-full transition-colors group-hover:border-primary/50 group-hover:text-primary"
                      onClick={() => selectServiceForBooking(st.serviceTypeId)}
                    >
                      Book {st.serviceName}
                    </Button>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
      </div>

      {/* Live Booking Form */}
      <section id="service-booking-form" className="grid gap-8 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
          <h2 className="text-2xl font-bold tracking-tight">Book a Technician Visit</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Share your contact details and preferred time slot, and our team will confirm your visit.
          </p>

          <div className="space-y-2.5 rounded-xl border bg-card p-4 text-xs text-muted-foreground">
            <p className="flex items-center gap-2 font-medium text-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Included With Every Visit
            </p>
            <p>• Cooling &amp; pressure inspection</p>
            <p>• Upfront quote before parts replacement</p>
            <p>• Verified confirmation number</p>
          </div>
        </div>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarCheck className="h-5 w-5 text-primary" />
              Service Booking Form
            </CardTitle>
            <CardDescription>Schedule an appointment with our technicians</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {bookedReceipt && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Booking Confirmed</span>
                  <Badge variant="outline" className="font-mono text-xs">
                    #{bookedReceipt.serviceOrderId}
                  </Badge>
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {bookedReceipt.serviceName} · {formatCurrency(bookedReceipt.serviceCharges)} ·{' '}
                  {bookedReceipt.status}
                </p>
              </div>
            )}

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="bk-fname">First Name *</Label>
                  <Input id="bk-fname" placeholder="Omar" {...form.register('firstName')} />
                  {form.formState.errors.firstName && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.firstName.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bk-lname">Last Name *</Label>
                  <Input id="bk-lname" placeholder="Hassan" {...form.register('lastName')} />
                  {form.formState.errors.lastName && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.lastName.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="bk-phone">Phone / WhatsApp *</Label>
                  <Input id="bk-phone" placeholder="+971-50-0000000" {...form.register('phone')} />
                  {form.formState.errors.phone && (
                    <p className="text-xs text-destructive">{form.formState.errors.phone.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bk-email">Email</Label>
                  <Input
                    id="bk-email"
                    type="email"
                    placeholder="omar@dubai-client.ae"
                    {...form.register('email')}
                  />
                  {form.formState.errors.email && (
                    <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="bk-type">Service Type *</Label>
                  <select id="bk-type" className={SELECT_CLASS} {...form.register('serviceTypeId')}>
                    {services.map((st) => (
                      <option key={st.serviceTypeId} value={st.serviceTypeId}>
                        {st.serviceName} ({formatCurrency(st.defaultCharges)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bk-date">Preferred Date</Label>
                  <Input id="bk-date" type="date" {...form.register('scheduleDate')} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bk-addr">Dubai Villa / Tower Address *</Label>
                <Input
                  id="bk-addr"
                  placeholder="Marina Gate 2, Apt 1804, Dubai Marina"
                  {...form.register('serviceAddress')}
                />
                {form.formState.errors.serviceAddress && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.serviceAddress.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bk-desc">Issue or Unit Notes</Label>
                <textarea
                  id="bk-desc"
                  rows={3}
                  placeholder="Describe AC model, cooling issue, error code, or preferred arrival window..."
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  {...form.register('problemDescription')}
                />
              </div>

              <Button type="submit" disabled={bookMutation.isPending} className="w-full sm:w-auto">
                {bookMutation.isPending ? 'Booking Service...' : 'Submit Service Booking'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

export default function PublicServicesPage() {
  return (
    <React.Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6"><Skeleton className="h-96" /></div>}>
      <ServicesPageContent />
    </React.Suspense>
  );
}
