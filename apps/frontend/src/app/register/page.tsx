"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronDown,
  MapPin,
  Navigation,
  Phone,
  Store,
  UserCheck,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import {
  type DetectedLocationMeta,
  NigeriaLocationPicker,
  type NigeriaLocationValue,
} from "@/components/locations/nigeria-location-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { apiRequest } from "@/lib/api-client";
import { ARTISAN_CATEGORIES, ORG_CATEGORY_VALUES } from "@/lib/artisans";
import { useAuth } from "@/providers/auth-provider";
import type { MarketplaceStorefrontCard, Organization, User } from "@/types/api";

const registerSchema = z.object({
  full_name: z.string().min(2, "Enter your full name."),
  email: z.string().email("Enter a valid email address."),
  phone: z.string().optional(),
  password: z.string().optional(),
  organization_name: z.string().optional(),
  organization_category: z.enum(ORG_CATEGORY_VALUES),
  skills_text: z.string().optional(),
  nin: z.string().optional(),
  cac_number: z.string().optional(),
  landmark: z.string().optional(),
  callout_fee: z.string().optional(),
  available_for_callout: z.boolean().optional(),
});

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const [accountType, setAccountType] = useState<"artisan" | "customer">("artisan");
  const [showLocationSection, setShowLocationSection] = useState(false);
  const [serverError, setServerError] = useState("");
  const [location, setLocation] = useState<NigeriaLocationValue>({
    stateId: "",
    lgaId: "",
    wardId: "",
    pollingUnitId: "",
  });
  const [detectedCoords, setDetectedCoords] = useState<{ lat?: string; lng?: string }>({});

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      organization_category: "tailor",
      available_for_callout: true,
    },
  });

  useEffect(() => {
    if (user && user.memberships.length > 0) {
      router.replace("/dashboard");
    }
  }, [user, router]);

  useEffect(() => {
    if (user && user.memberships.length === 0) {
      setAccountType("artisan");
      setValue("full_name", user.full_name || "");
      setValue("email", user.email || "");
      setValue("phone", user.phone || "");
      if (user.state || user.lga || user.ward || user.polling_unit) {
        setLocation((prev) =>
          prev.stateId
            ? prev
            : {
                stateId: user.state || "",
                lgaId: user.lga || "",
                wardId: user.ward || "",
                pollingUnitId: user.polling_unit || "",
              }
        );
      }
    }
  }, [user, setValue]);

  const hasLocation = !!(
    location.stateId ||
    location.lgaId ||
    location.wardId ||
    location.pollingUnitId
  );
  const { data: nearbyPreview } = useQuery({
    queryKey: ["register-nearby-preview", location],
    queryFn: () => {
      const params = new URLSearchParams();
      if (location.stateId) params.set("state", location.stateId);
      if (location.lgaId) params.set("lga", location.lgaId);
      if (location.wardId) params.set("ward", location.wardId);
      if (location.pollingUnitId) params.set("polling_unit", location.pollingUnitId);
      return apiRequest<MarketplaceStorefrontCard[]>(
        `/marketplace/artisans/?${params.toString()}`,
        { skipOrgHeader: true }
      );
    },
    enabled: hasLocation && showLocationSection,
  });

  function handleDetectedMeta(meta: DetectedLocationMeta) {
    if (meta.landmark) {
      setValue("landmark", meta.landmark);
    }
    if (meta.latitude && meta.longitude) {
      setDetectedCoords({ lat: meta.latitude, lng: meta.longitude });
    }
  }

  async function onSubmit(values: RegisterValues) {
    setServerError("");

    const isExistingUser = !!user && user.memberships.length === 0;
    if (!isExistingUser && (!values.password || values.password.length < 8)) {
      setServerError("Password must be at least 8 characters.");
      return;
    }

    const skills = (values.skills_text || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const cleanNin = (values.nin || "").replace(/[\s-]+/g, "");
    const cleanCac = (values.cac_number || "").replace(/[\s-]+/g, "").toUpperCase();

    if (accountType === "artisan" || isExistingUser) {
      if (!values.organization_name || values.organization_name.trim().length < 2) {
        setServerError("Enter your business or workshop name.");
        return;
      }
      if (skills.length === 0) {
        setServerError("Enter at least one skill or service you offer.");
        return;
      }
      if (!/^\d{11}$/.test(cleanNin)) {
        setServerError("Enter a valid 11-digit NIN.");
        return;
      }
      if (cleanCac && !/^(RC|BN|IT)\d{5,9}$/.test(cleanCac)) {
        setServerError("CAC number must start with RC, BN, or IT followed by 5 to 9 digits.");
        return;
      }
    }

    try {
      if (isExistingUser) {
        const org = await apiRequest<Organization>("/organizations/", {
          method: "POST",
          skipOrgHeader: true,
          body: JSON.stringify({
            name: values.organization_name?.trim(),
            category: values.organization_category,
            email: user.email,
            phone: (values.phone || user.phone || "").trim(),
            country: "Nigeria",
            state: location.stateId || null,
            lga: location.lgaId || null,
            ward: location.wardId || null,
            polling_unit: location.pollingUnitId || null,
            landmark: values.landmark || "",
            available_for_callout: values.available_for_callout ?? true,
            callout_fee: values.callout_fee?.trim() ? values.callout_fee.trim() : null,
            skills,
            currency: "NGN",
            preferred_unit: "cm",
          }),
        });

        await apiRequest(`/organizations/${org.id}/verification/`, {
          method: "POST",
          skipOrgHeader: true,
          body: JSON.stringify({
            nin: cleanNin,
            government_id_type: "nin_slip",
            cac_number: cleanCac,
          }),
        });

        await refreshUser();
        router.push("/dashboard");
        return;
      }

      const payload: Record<string, unknown> = {
        full_name: values.full_name,
        email: values.email,
        phone: (values.phone || "").trim(),
        password: values.password,
        country: "Nigeria",
        state: location.stateId || null,
        lga: location.lgaId || null,
        ward: location.wardId || null,
        polling_unit: location.pollingUnitId || null,
        landmark: values.landmark || "",
        latitude: detectedCoords.lat || null,
        longitude: detectedCoords.lng || null,
      };

      if (accountType === "artisan") {
        payload.organization_name = values.organization_name?.trim();
        payload.organization_category = values.organization_category;
        payload.currency = "NGN";
        payload.preferred_unit = "cm";
        payload.available_for_callout = values.available_for_callout ?? true;
        payload.callout_fee = values.callout_fee?.trim() ? values.callout_fee.trim() : null;
        payload.skills = skills;
        payload.nin = cleanNin;
        payload.government_id_type = "nin_slip";
        payload.cac_number = cleanCac;
      }

      const res = await apiRequest<{ user: User }>("/auth/register/", {
        method: "POST",
        skipOrgHeader: true,
        body: JSON.stringify(payload),
      });
      await refreshUser();

      if (accountType === "customer") {
        const u = res.user;
        const params = new URLSearchParams();
        if (u.state) params.set("state", u.state);
        if (u.lga) params.set("lga", u.lga);
        if (u.ward) params.set("ward", u.ward);
        if (u.polling_unit) params.set("polling_unit", u.polling_unit);
        router.push(`/marketplace${params.toString() ? `?${params.toString()}` : ""}`);
      } else {
        router.push("/dashboard");
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Could not create account.");
    }
  }

  const isExistingUser = !!user && user.memberships.length === 0;

  return (
    <div className="mezer-hero-bg relative flex min-h-screen flex-col items-center justify-center overflow-hidden p-4 py-10">
      <div
        aria-hidden="true"
        className="mezer-hero-glow pointer-events-none absolute -right-24 -top-24 h-[460px] w-[460px] rounded-full"
      />
      <div className="relative mb-6 flex w-full max-w-xl items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-brand-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
        </Link>
        <Link
          href="/marketplace"
          className="text-xs font-semibold text-brand-700 hover:underline"
        >
          Browse Artisans
        </Link>
      </div>

      <Card className="relative w-full max-w-xl rounded-mezer-lg">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto mb-1 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-brand">
            <Wrench className="h-5 w-5" />
          </div>
          <div className="mezer-eyebrow justify-center">Create Account</div>
          <h1 className="text-2xl font-extrabold tracking-tight text-plum">
            {isExistingUser
              ? "Register your business"
              : accountType === "artisan"
                ? "Sign up as an Artisan"
                : "Sign up as a Customer"}
          </h1>
          <p className="text-sm text-ink-soft">
            {isExistingUser
              ? "Enter your business details below to start offering your services."
              : accountType === "artisan"
                ? "Create your business profile to get hired and manage customer jobs."
                : "Create an account to find and hire trusted artisans near you."}
          </p>

          {!user && (
            <div className="mx-auto mt-2 grid w-full max-w-sm grid-cols-2 gap-1 rounded-2xl border border-line bg-surface p-1 sm:inline-flex sm:w-auto sm:max-w-none sm:rounded-full">
              <button
                type="button"
                onClick={() => setAccountType("artisan")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors sm:rounded-full sm:px-5 sm:py-1.5 ${
                  accountType === "artisan"
                    ? "bg-plum text-white shadow-sm"
                    : "text-ink-soft hover:text-plum"
                }`}
              >
                <Store className="h-3.5 w-3.5 shrink-0" />
                <span>Artisan</span>
              </button>
              <button
                type="button"
                onClick={() => setAccountType("customer")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors sm:rounded-full sm:px-5 sm:py-1.5 ${
                  accountType === "customer"
                    ? "bg-plum text-white shadow-sm"
                    : "text-ink-soft hover:text-plum"
                }`}
              >
                <UserCheck className="h-3.5 w-3.5 shrink-0" />
                <span>Customer</span>
              </button>
            </div>
          )}
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {serverError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {serverError}
              </div>
            )}

            {!user && (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="reg-name">Full name</Label>
                    <Input
                      id="reg-name"
                      autoComplete="name"
                      placeholder="Adaobi Nwosu"
                      {...register("full_name")}
                    />
                    {errors.full_name && (
                      <p className="mt-1 text-xs text-red-600">{errors.full_name.message}</p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="reg-phone">Phone or WhatsApp number</Label>
                    <Input
                      id="reg-phone"
                      autoComplete="tel"
                      placeholder="+2348012345678"
                      {...register("phone")}
                    />
                    {errors.phone && (
                      <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="reg-email">Email address</Label>
                    <Input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      {...register("email")}
                    />
                    {errors.email && (
                      <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="reg-password">Password</Label>
                    <Input
                      id="reg-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                      {...register("password")}
                    />
                    {errors.password && (
                      <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
                    )}
                  </div>
                </div>
              </>
            )}

            {accountType === "artisan" && (
              <div className="space-y-4 rounded-mezer-sm border border-line bg-surface p-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="reg-org-name">Business or workshop name</Label>
                    <Input
                      id="reg-org-name"
                      className="bg-white"
                      placeholder="e.g. VoltCraft Electricals"
                      {...register("organization_name")}
                    />
                  </div>
                  <div>
                    <Label htmlFor="reg-category">Trade or craft</Label>
                    <Select
                      id="reg-category"
                      className="bg-white"
                      {...register("organization_category")}
                    >
                      {ARTISAN_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="reg-skills">Skills and services</Label>
                  <Input
                    id="reg-skills"
                    className="bg-white"
                    placeholder="e.g. House wiring, Solar installation, Inverter repair"
                    {...register("skills_text")}
                  />
                  <p className="mt-1 text-[11px] text-ink-faint">
                    Separate each skill or service with a comma.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="reg-nin">11-digit NIN</Label>
                    <Input
                      id="reg-nin"
                      className="bg-white"
                      maxLength={14}
                      placeholder="12345678901"
                      {...register("nin")}
                    />
                    <p className="mt-1 text-[11px] text-ink-faint">
                      Your NIN cannot be changed after sign-up.
                    </p>
                  </div>
                  <div>
                    <Label htmlFor="reg-cac">CAC number (optional)</Label>
                    <Input
                      id="reg-cac"
                      className="bg-white"
                      placeholder="e.g. BN2345678 or RC1234567"
                      {...register("cac_number")}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Optional Location Section */}
            <div className="overflow-hidden rounded-mezer-sm border border-line bg-surface">
              <button
                type="button"
                onClick={() => setShowLocationSection((v) => !v)}
                className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-bold text-plum hover:bg-surface-blush/40"
              >
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-brand-700" />
                  Add your location (optional)
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-ink-soft transition-transform ${
                    showLocationSection ? "rotate-180" : ""
                  }`}
                />
              </button>

              {showLocationSection && (
                <div className="space-y-4 border-t border-line-soft bg-white p-4">
                  <NigeriaLocationPicker
                    value={location}
                    onChange={setLocation}
                    onDetectedMeta={handleDetectedMeta}
                    allowCreateNew
                    idPrefix="reg-loc"
                  />

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className={accountType === "customer" ? "sm:col-span-2" : ""}>
                      <Label htmlFor="reg-landmark">Nearest street or landmark (optional)</Label>
                      <Input
                        id="reg-landmark"
                        placeholder="e.g. Beside Allen Roundabout, Ikeja"
                        {...register("landmark")}
                      />
                    </div>
                    {accountType === "artisan" && (
                      <div>
                        <Label htmlFor="reg-callout">Call-out fee in NGN (optional)</Label>
                        <Input
                          id="reg-callout"
                          type="number"
                          min="0"
                          placeholder="e.g. 4000"
                          {...register("callout_fee")}
                        />
                      </div>
                    )}
                  </div>

                  {accountType === "artisan" && (
                    <label className="flex items-center gap-2 text-xs font-semibold text-plum">
                      <input
                        type="checkbox"
                        className="accent-brand-700"
                        {...register("available_for_callout")}
                      />
                      Available for home or on-site work
                    </label>
                  )}

                  {hasLocation && nearbyPreview && nearbyPreview.length > 0 && (
                    <div className="rounded-xl border border-emerald-200 bg-surface p-3">
                      <div className="mb-2 flex items-center justify-between text-xs font-bold text-emerald-800">
                        <span className="inline-flex items-center gap-1.5">
                          <Navigation className="h-3.5 w-3.5" />
                          {nearbyPreview.length}{" "}
                          {nearbyPreview.length === 1 ? "artisan" : "artisans"} active near this area
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {nearbyPreview.slice(0, 3).map((art) => (
                          <div
                            key={art.slug}
                            className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-bold text-plum">{art.organization_name}</span>
                              <span className="ml-1.5 text-ink-soft">· {art.category_label}</span>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold text-brand-700">
                              {art.proximity_label || art.ward_name || art.lga_name}
                              {art.phone && <Phone className="h-3 w-3 text-emerald-600" />}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {accountType === "artisan" && (
              <p className="text-center text-xs text-ink-soft">
                You can add your bank account and upload your ID later from your dashboard.
              </p>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
              {isSubmitting
                ? "Please wait..."
                : isExistingUser
                  ? "Register business"
                  : accountType === "artisan"
                    ? "Create artisan account"
                    : "Create account"}
            </Button>
          </form>

          {!user && (
            <p className="mt-5 text-center text-sm text-ink-soft">
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-brand-700 hover:underline">
                Sign in
              </Link>
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
