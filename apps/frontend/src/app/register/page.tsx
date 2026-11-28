"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronDown,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  Sparkles,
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
  full_name: z.string().min(2, "Full name is required."),
  email: z.string().email("Enter a valid email address."),
  phone: z.string().optional(),
  password: z.string().optional(),
  organization_name: z.string().optional(),
  organization_category: z.enum(ORG_CATEGORY_VALUES),
  currency: z.string().length(3, "Use a 3-letter currency code (e.g. NGN, USD)."),
  preferred_unit: z.enum(["cm", "in"]),
  landmark: z.string().optional(),
  callout_fee: z.string().optional(),
  skills_text: z.string().optional(),
  available_for_callout: z.boolean().optional(),
  // Optional Anti-Scam KYC fields (can be filled now or completed later in workspace)
  nin: z.string().optional(),
  government_id_type: z
    .enum(["nin_slip", "voters_card", "drivers_license", "intl_passport"])
    .optional(),
  cac_number: z.string().optional(),
  cac_business_name: z.string().optional(),
  guarantor_name: z.string().optional(),
  guarantor_phone: z.string().optional(),
  bank_name: z.string().optional(),
  bank_account_number: z.string().optional(),
  bank_account_name: z.string().optional(),
});

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const [accountType, setAccountType] = useState<"artisan" | "customer">("artisan");
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);
  const [showOptionalKyc, setShowOptionalKyc] = useState(false);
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
      currency: "NGN",
      preferred_unit: "cm",
      available_for_callout: true,
      government_id_type: "nin_slip",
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
    enabled: hasLocation && showOptionalDetails,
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

    const isUpgradingExistingUser = !!user && user.memberships.length === 0;
    if (!isUpgradingExistingUser && (!values.password || values.password.length < 8)) {
      setServerError("Password must be at least 8 characters.");
      return;
    }

    const cleanNin = (values.nin || "").replace(/[\s-]+/g, "");
    const cleanCac = (values.cac_number || "").replace(/[\s-]+/g, "").toUpperCase();
    const cleanNuban = (values.bank_account_number || "").replace(/[\s-]+/g, "");

    if (accountType === "artisan" || isUpgradingExistingUser) {
      if (!values.organization_name || values.organization_name.trim().length < 2) {
        setServerError("Please enter your business or workshop name (at least 2 characters).");
        return;
      }
      if (cleanNin && !/^\d{11}$/.test(cleanNin)) {
        setServerError("If provided now, your Nigerian NIN must be 11 digits (or leave it blank to verify later).");
        return;
      }
      if (cleanCac && !/^(RC|BN|IT)\d{5,9}$/.test(cleanCac)) {
        setServerError("CAC number must start with RC, BN, or IT followed by 5–9 digits (e.g. RC1234567).");
        return;
      }
      if (cleanNuban && !/^\d{10}$/.test(cleanNuban)) {
        setServerError("Payout bank account number must be a 10-digit Nigerian NUBAN.");
        return;
      }
    }

    const skills = (values.skills_text || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      if (isUpgradingExistingUser) {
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
            currency: values.currency.toUpperCase(),
            preferred_unit: values.preferred_unit,
          }),
        });

        if (cleanNin) {
          await apiRequest(`/organizations/${org.id}/verification/`, {
            method: "POST",
            skipOrgHeader: true,
            body: JSON.stringify({
              nin: cleanNin,
              government_id_type: values.government_id_type || "nin_slip",
              cac_number: cleanCac,
              cac_business_name: values.cac_business_name || "",
              guarantor_name: values.guarantor_name || "",
              guarantor_phone: values.guarantor_phone || "",
              bank_name: values.bank_name || "",
              bank_account_number: cleanNuban,
              bank_account_name: values.bank_account_name || "",
            }),
          });
        }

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
        payload.currency = values.currency.toUpperCase();
        payload.preferred_unit = values.preferred_unit;
        payload.available_for_callout = values.available_for_callout ?? true;
        payload.callout_fee = values.callout_fee?.trim() ? values.callout_fee.trim() : null;
        payload.skills = skills;

        if (cleanNin) {
          payload.nin = cleanNin;
          payload.government_id_type = values.government_id_type || "nin_slip";
          payload.cac_number = cleanCac;
          payload.cac_business_name = values.cac_business_name || "";
          payload.guarantor_name = values.guarantor_name || "";
          payload.guarantor_phone = values.guarantor_phone || "";
          payload.bank_name = values.bank_name || "";
          payload.bank_account_number = cleanNuban;
          payload.bank_account_name = values.bank_account_name || "";
        }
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
        // Send new artisans directly to their standard workspace dashboard in peace!
        // They can complete location & KYC verification whenever they are ready.
        router.push("/dashboard");
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Registration failed.");
    }
  }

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
          <ArrowLeft className="h-3.5 w-3.5" /> Back to ArtisanOS
        </Link>
        <Link
          href="/marketplace"
          className="text-xs font-semibold text-brand-700 hover:underline"
        >
          Browse Nearby Artisans
        </Link>
      </div>

      <Card className="relative w-full max-w-xl rounded-mezer-lg">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto mb-1 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-brand">
            <Wrench className="h-5 w-5" />
          </div>
          <div className="mezer-eyebrow justify-center">
            <Sparkles className="h-3.5 w-3.5" />
            Quick 30-Second Sign Up · Complete the Rest Anytime
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-plum">
            {user && user.memberships.length === 0
              ? "Add your artisan business workspace"
              : accountType === "artisan"
                ? "Create your artisan account in seconds"
                : "Create your account & patronize artisans"}
          </h1>
          <p className="text-sm text-ink-soft">
            {user && user.memberships.length === 0
              ? `Signed in as ${user.full_name} (${user.email}). Enter your workshop name and trade below to launch your artisan workspace immediately.`
              : accountType === "artisan"
                ? "Start with just your basic info to enter your workspace immediately. You can pin your location and verify your NIN/CAC later at your own pace."
                : "Sign up with just your basic details to start browsing and hiring trusted artisans. You can set your neighborhood anytime."}
          </p>

          {/* Role Toggle: Artisan vs Customer (only when not already signed in) */}
          {!user && (
            <div className="mx-auto mt-2 grid w-full max-w-md grid-cols-2 gap-1 rounded-2xl border border-line bg-surface p-1 sm:inline-flex sm:w-auto sm:max-w-none sm:rounded-full">
              <button
                type="button"
                onClick={() => setAccountType("artisan")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:rounded-full sm:px-4 sm:py-1.5 ${
                  accountType === "artisan"
                    ? "bg-plum text-white shadow-sm"
                    : "text-ink-soft hover:text-plum"
                }`}
              >
                <Store className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Artisan / Business</span>
              </button>
              <button
                type="button"
                onClick={() => setAccountType("customer")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:rounded-full sm:px-4 sm:py-1.5 ${
                  accountType === "customer"
                    ? "bg-plum text-white shadow-sm"
                    : "text-ink-soft hover:text-plum"
                }`}
              >
                <UserCheck className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Client / Patron</span>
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

            {/* Essential Fields Only (hidden if user is already signed in and just adding a workspace) */}
            {!user && (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="reg-name">Your full name</Label>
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
                    <Label htmlFor="reg-phone">Phone / WhatsApp (optional now)</Label>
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
                      placeholder="ada@atelier.ng"
                      {...register("email")}
                    />
                    {errors.email && (
                      <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="reg-password">Password (8+ characters)</Label>
                    <Input
                      id="reg-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="••••••••"
                      {...register("password")}
                    />
                    {errors.password && (
                      <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Artisan Essential: Just Workshop Name & Primary Trade */}
            {accountType === "artisan" && (
              <div className="grid gap-4 rounded-mezer-sm border border-brand-200/80 bg-surface-blush/50 p-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="reg-org-name">Business or workshop name</Label>
                  <Input
                    id="reg-org-name"
                    className="bg-white"
                    placeholder="e.g. VoltCraft Solar & Electricals"
                    {...register("organization_name")}
                  />
                </div>
                <div>
                  <Label htmlFor="reg-category">Primary trade / craft</Label>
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
            )}

            {/* Peace-of-Mind Banner */}
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
              {accountType === "artisan" ? (
                <span>
                  <strong>No stress at sign-up:</strong> You will enter your standard artisan
                  workspace right away to add customers, measurements, and orders. Complete your
                  location and NIN/CAC verification later whenever you are ready to go public.
                </span>
              ) : (
                <span>
                  <strong>Quick &amp; peaceful:</strong> Your account is ready immediately. You can
                  set or change your neighborhood anytime from the marketplace.
                </span>
              )}
            </div>

            {/* Optional Collapsible Section: Location & Extra Preferences */}
            <div className="overflow-hidden rounded-mezer-sm border border-line bg-surface">
              <button
                type="button"
                onClick={() => setShowOptionalDetails((v) => !v)}
                className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-bold text-plum hover:bg-surface-blush/40"
              >
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-brand-700" />
                  {accountType === "artisan"
                    ? "Optional: Pin your location, skills & rates now (or do this later in Settings)"
                    : "Optional: Pin your neighborhood now (or pick anytime in Marketplace)"}
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-ink-soft transition-transform ${
                    showOptionalDetails ? "rotate-180" : ""
                  }`}
                />
              </button>

              {showOptionalDetails && (
                <div className="space-y-4 border-t border-line-soft bg-white p-4">
                  <NigeriaLocationPicker
                    value={location}
                    onChange={setLocation}
                    onDetectedMeta={handleDetectedMeta}
                    allowCreateNew
                    idPrefix="reg-loc"
                  />
                  <div>
                    <Label htmlFor="reg-landmark">Nearest street / junction / landmark (optional)</Label>
                    <Input
                      id="reg-landmark"
                      placeholder="e.g. Beside Allen Roundabout Plaza, Ikeja"
                      {...register("landmark")}
                    />
                  </div>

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

                  {accountType === "artisan" && (
                    <>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                          <Label htmlFor="reg-callout">Call-out fee (NGN)</Label>
                          <Input
                            id="reg-callout"
                            type="number"
                            min="0"
                            placeholder="e.g. 4000"
                            {...register("callout_fee")}
                          />
                        </div>
                        <div>
                          <Label htmlFor="reg-currency">Currency</Label>
                          <Input id="reg-currency" maxLength={3} {...register("currency")} />
                        </div>
                        <div>
                          <Label htmlFor="reg-unit">Measurement unit</Label>
                          <Select id="reg-unit" {...register("preferred_unit")}>
                            <option value="cm">Centimetres (cm)</option>
                            <option value="in">Inches (in)</option>
                          </Select>
                        </div>
                      </div>

                      <div>
                        <Label htmlFor="reg-skills">Key skills / services (comma-separated)</Label>
                        <Input
                          id="reg-skills"
                          placeholder="e.g. House Wiring, Solar Inverter, DB Panel Repair"
                          {...register("skills_text")}
                        />
                      </div>

                      <label className="flex items-center gap-2 text-xs font-semibold text-plum">
                        <input
                          type="checkbox"
                          className="accent-brand-700"
                          {...register("available_for_callout")}
                        />
                        Available for on-site / home call-out work in my neighborhood
                      </label>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Optional Collapsible KYC for Artisans who actually want to fill it right now */}
            {accountType === "artisan" && (
              <div className="overflow-hidden rounded-mezer-sm border border-line bg-surface">
                <button
                  type="button"
                  onClick={() => setShowOptionalKyc((v) => !v)}
                  className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-bold text-plum hover:bg-surface-blush/40"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                    Optional: Have your NIN / CAC handy? Enter it now (or skip &amp; verify later)
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-ink-soft transition-transform ${
                      showOptionalKyc ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {showOptionalKyc && (
                  <div className="space-y-3 border-t border-line-soft bg-white p-4">
                    <p className="text-xs text-ink-soft">
                      You can leave this blank and complete verification later from{" "}
                      <strong>KYC Verification</strong> in your dashboard when you want your public
                      storefront badge and escrow payouts enabled.
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="reg-nin">11-digit Nigerian NIN (Optional now)</Label>
                        <Input
                          id="reg-nin"
                          maxLength={14}
                          placeholder="e.g. 12345678901"
                          {...register("nin")}
                        />
                      </div>
                      <div>
                        <Label htmlFor="reg-id-type">Government ID type</Label>
                        <Select id="reg-id-type" {...register("government_id_type")}>
                          <option value="nin_slip">NIN Slip / National ID</option>
                          <option value="voters_card">Permanent Voter&apos;s Card (PVC)</option>
                          <option value="drivers_license">Nigerian Driver&apos;s License</option>
                          <option value="intl_passport">Nigerian International Passport</option>
                        </Select>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="reg-cac">CAC Number (RC / BN / IT, optional)</Label>
                        <Input
                          id="reg-cac"
                          placeholder="e.g. BN2345678 or RC1234567"
                          {...register("cac_number")}
                        />
                      </div>
                      <div>
                        <Label htmlFor="reg-cac-name">CAC Registered Business Name</Label>
                        <Input
                          id="reg-cac-name"
                          placeholder="Registered CAC name (optional)"
                          {...register("cac_business_name")}
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <Label htmlFor="reg-bank-name">Payout bank</Label>
                        <Input
                          id="reg-bank-name"
                          placeholder="e.g. GTBank"
                          {...register("bank_name")}
                        />
                      </div>
                      <div>
                        <Label htmlFor="reg-bank-acct">10-digit NUBAN</Label>
                        <Input
                          id="reg-bank-acct"
                          maxLength={10}
                          placeholder="0123456789"
                          {...register("bank_account_number")}
                        />
                      </div>
                      <div>
                        <Label htmlFor="reg-bank-acct-name">Account name</Label>
                        <Input
                          id="reg-bank-acct-name"
                          placeholder="Matches NIN / CAC"
                          {...register("bank_account_name")}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
              {isSubmitting
                ? user && user.memberships.length === 0
                  ? "Creating your artisan workspace..."
                  : "Creating your account..."
                : user && user.memberships.length === 0
                  ? "Create artisan workspace & open dashboard"
                  : accountType === "artisan"
                    ? "Create artisan account & enter workspace"
                    : "Create account & explore artisans"}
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
