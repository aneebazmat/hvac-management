'use client';

import * as React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  Store,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';
import { rbac } from '@/lib/rbac';
import { useShopProfile } from '@/hooks/use-shop-profile';
import { resolveMediaUrl } from '@/lib/media';
import {
  INQUIRY_STATUSES,
  useCreateInquiry,
  useDeleteInquiry,
  useInquiries,
  useSiteSlides,
  useUpdateInquiryStatus,
  type InquiryStatus,
} from '@/hooks/use-website';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ImageSlider, type SliderSlide } from '@/components/public/image-slider';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const SELECT_CLASS =
  'h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const contactSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().min(5, 'Phone number is required').max(30),
  email: z.string().trim().email('Invalid email address').max(150).optional().or(z.literal('')),
  dubaiArea: z.string().trim().max(80).optional(),
  subject: z.string().trim().min(3, 'Subject is required').max(140),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(2000),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export default function ContactUsPage() {
  const { user } = useAuth();
  const canManageInquiries = rbac.canManageInquiries(user?.roleName);
  const { data: shop } = useShopProfile();
  const inquiriesQuery = useInquiries(undefined, canManageInquiries);
  const slidesQuery = useSiteSlides('contact');
  const createMutation = useCreateInquiry();
  const updateStatusMutation = useUpdateInquiryStatus();
  const deleteMutation = useDeleteInquiry();
  const [submittedId, setSubmittedId] = React.useState<number | null>(null);

  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      fullName: '',
      phone: '',
      email: '',
      dubaiArea: 'Dubai Marina',
      subject: '',
      message: '',
    },
  });

  const onSubmit = async (values: ContactFormValues) => {
    try {
      const created = await createMutation.mutateAsync({
        fullName: values.fullName,
        phone: values.phone,
        email: values.email?.trim() || null,
        dubaiArea: values.dubaiArea?.trim() || 'Dubai',
        subject: values.subject,
        message: values.message,
      });
      setSubmittedId(created.inquiryId);
      toast.success(`Inquiry #${created.inquiryId} sent successfully`);
      form.reset({
        fullName: '',
        phone: '',
        email: '',
        dubaiArea: 'Dubai Marina',
        subject: '',
        message: '',
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send inquiry');
    }
  };

  const handleStatusChange = async (id: number, status: InquiryStatus) => {
    try {
      await updateStatusMutation.mutateAsync({ id, status });
      toast.success(`Inquiry #${id} marked ${status}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update inquiry status');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteMutation.mutateAsync(id);
      toast.success(`Inquiry #${id} deleted`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete inquiry');
    }
  };

  const inquiries = inquiriesQuery.data ?? [];
  const shopImg = resolveMediaUrl(shop.shopImageUrl);
  const heroImg = resolveMediaUrl(shop.heroImageUrl);

  const contactSlides = React.useMemo<SliderSlide[]>(() => {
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
        badge: 'Showroom & Parts Counter',
        title: shop.name,
        subtitle: shop.address,
      });
    }
    if (heroImg && heroImg !== shopImg) {
      list.push({
        src: heroImg,
        alt: 'Installed HVAC cooling systems',
        badge: 'Support',
        title: 'Technical Assistance & Site Quotes',
        subtitle: 'Fast callbacks for residential & commercial cooling requests',
      });
    }
    return list;
  }, [slidesQuery.data, shopImg, heroImg, shop.name, shop.address]);

  const supportCards = [
    {
      title: 'Direct Hotline',
      value: shop.phone,
      helper: 'Speak with dispatch & sales counter',
      icon: Phone,
    },
    {
      title: 'Showroom & Pickup',
      value: 'Open Daily',
      helper: shop.address,
      icon: Clock,
    },
    {
      title: 'OEM & Wholesale Support',
      value: shop.email || 'Quote Desk',
      helper: 'Contractor & bulk trade inquiries',
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-12 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="space-y-3"
      >
        <Badge variant="outline" className="gap-1.5 border-primary/30 px-3 py-1">
          <MessageSquare className="h-3.5 w-3.5 text-primary" />
          Contact &amp; Inquiries
        </Badge>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          Get in Touch with {shop.name}
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
          Questions about HVAC units, installations, or bulk orders? Reach out below.
        </p>
      </motion.div>

      <div className="grid gap-4 sm:grid-cols-3">
        {supportCards.map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: idx * 0.05 }}
              whileHover={{ y: -4 }}
            >
              <Card className="group h-full transition-all duration-300 hover:border-primary/40 hover:shadow-md">
                <CardContent className="flex items-start gap-3 p-4">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-medium text-muted-foreground">{item.title}</p>
                    <p className="truncate text-sm font-bold text-foreground">{item.value}</p>
                    <p className="truncate text-xs text-muted-foreground">{item.helper}</p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Left: Interactive Showroom Slider, Shop Details & Google Map */}
        <div className="space-y-6">
          <ImageSlider slides={contactSlides} aspectClassName="aspect-[16/9]" autoPlayMs={5500} />
          <Card className="transition-shadow hover:shadow-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Store className="h-4 w-4 text-primary" />
                Shop Contact Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="font-semibold text-foreground">{shop.name}</p>
              <p className="flex items-start gap-2 text-muted-foreground">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>{shop.address}</span>
              </p>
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
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MapPin className="h-4 w-4 text-primary" />
                Showroom Map Location
              </CardTitle>
            </CardHeader>
            <CardContent>
              {shop.mapEmbedUrl ? (
                <div className="aspect-video w-full overflow-hidden rounded-md border bg-muted">
                  <iframe
                    title={`${shop.name} map`}
                    src={shop.mapEmbedUrl}
                    className="h-full w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    sandbox="allow-scripts allow-same-origin allow-popups"
                  />
                </div>
              ) : (
                <div className="flex aspect-video w-full flex-col items-center justify-center rounded-md border border-dashed bg-muted/30 p-6 text-center">
                  <MapPin className="h-7 w-7 text-muted-foreground" />
                  <p className="mt-2 text-sm font-medium">Map embed URL not configured yet</p>
                  {rbac.canEditShopProfile(user?.roleName) && (
                    <Button variant="link" size="sm" asChild className="mt-1">
                      <Link href="/settings">Set Google Maps Embed URL in Settings →</Link>
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Contact Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Send className="h-4 w-4 text-primary" />
              Send Us a Message
            </CardTitle>
            <CardDescription>We typically reply within a few business hours</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {submittedId !== null && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Thank you! Your inquiry #{submittedId} has been logged.</span>
              </div>
            )}

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ct-name">Full Name *</Label>
                  <Input id="ct-name" placeholder="Fatima Al-Zahra" {...form.register('fullName')} />
                  {form.formState.errors.fullName && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.fullName.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ct-phone">Phone / WhatsApp *</Label>
                  <Input id="ct-phone" placeholder="+971-55-1234567" {...form.register('phone')} />
                  {form.formState.errors.phone && (
                    <p className="text-xs text-destructive">{form.formState.errors.phone.message}</p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ct-email">Email</Label>
                  <Input id="ct-email" type="email" placeholder="client@domain.ae" {...form.register('email')} />
                  {form.formState.errors.email && (
                    <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="ct-area">Dubai Area</Label>
                  <Input id="ct-area" placeholder="Business Bay" {...form.register('dubaiArea')} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ct-subject">Subject *</Label>
                <Input
                  id="ct-subject"
                  placeholder="Quote for 12 Inverter Split ACs or Duct Maintenance"
                  {...form.register('subject')}
                />
                {form.formState.errors.subject && (
                  <p className="text-xs text-destructive">{form.formState.errors.subject.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ct-msg">Message *</Label>
                <textarea
                  id="ct-msg"
                  rows={4}
                  placeholder="Share unit tonnage, building location, or preferred callback time..."
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  {...form.register('message')}
                />
                {form.formState.errors.message && (
                  <p className="text-xs text-destructive">{form.formState.errors.message.message}</p>
                )}
              </div>

              <Button type="submit" disabled={createMutation.isPending} className="w-full sm:w-auto">
                {createMutation.isPending ? 'Sending...' : 'Send Inquiry'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Live Saved Inquiries Log (staff with inquiry permissions only) */}
      {canManageInquiries && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Submitted Inquiries ({inquiries.length})</CardTitle>
            <CardDescription>
              Live customer inquiries stored by the backend—update status or clean up entries anytime.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {inquiries.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No inquiries submitted yet. Use the form above to submit a message.
              </p>
            ) : (
              <div className="space-y-3">
                {inquiries.map((item) => (
                  <div
                    key={item.inquiryId}
                    className="flex flex-wrap items-start justify-between gap-4 rounded-lg border p-3.5 text-sm"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-primary">
                          INQ-{item.inquiryId}
                        </span>
                        <span className="font-semibold">{item.subject}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {item.dubaiArea}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {item.fullName} · {item.phone}
                        {item.email ? ` · ${item.email}` : ''} · {item.createdAt.slice(0, 10)}
                      </p>
                      <p className="text-xs text-foreground/90">{item.message}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Status for inquiry ${item.inquiryId}`}
                        value={item.status}
                        onChange={(e) =>
                          void handleStatusChange(item.inquiryId, e.target.value as InquiryStatus)
                        }
                        className={SELECT_CLASS}
                      >
                        {INQUIRY_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete inquiry ${item.inquiryId}`}
                        className="text-destructive hover:text-destructive"
                        onClick={() => void handleDelete(item.inquiryId)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
