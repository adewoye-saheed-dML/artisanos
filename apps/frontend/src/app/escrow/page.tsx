"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ClipboardCopy,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Scale,
  ShieldCheck,
  Store,
  UserCheck,
  Wallet,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/form-controls";
import { StatusBadge } from "@/components/ui/status-badge";
import { apiRequest } from "@/lib/api-client";
import { formatCurrency, formatDateTime, formatStatusLabel } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import type { EscrowFundResponse, EscrowTransaction } from "@/types/api";

const ESCROW_STEPS = [
  {
    step: "01",
    title: "Agree on Scope & Amount",
    description:
      "Choose any verified artisan on the Marketplace, agree on the job details or item price, and open an Escrow contract.",
    icon: BadgeCheck,
  },
  {
    step: "02",
    title: "Fund Protected Escrow",
    description:
      "Pay securely into ArtisanOS Escrow. Your money is locked safely while you receive a private 6-digit Completion PIN.",
    icon: Lock,
  },
  {
    step: "03",
    title: "Artisan Completes the Job",
    description:
      "Seeing that funds are secured, the artisan performs the work or delivers your custom order and marks it ready for inspection.",
    icon: Wrench,
  },
  {
    step: "04",
    title: "Inspect & Release with PIN",
    description:
      "Once satisfied, enter your 6-digit Completion PIN to release payout instantly — or freeze funds if there is an issue.",
    icon: KeyRound,
  },
];

function PublicEscrowOverview() {
  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Consistent Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur-lg">
        <div className="mx-auto flex min-h-[64px] max-w-[1180px] items-center justify-between gap-2 px-4 sm:min-h-[70px] sm:px-5">
          <Link href="/" className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-brand sm:h-9 sm:w-9">
              <Wrench className="h-4 w-4" />
            </div>
            <span className="truncate text-sm font-extrabold tracking-tight text-plum sm:text-base">
              ArtisanOS <span className="hidden sm:inline">Escrow</span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <Link href="/marketplace" className="hidden sm:inline-block">
              <Button variant="ghost" size="sm">
                Marketplace
              </Button>
            </Link>
            <Link href="/login?next=/escrow">
              <Button variant="outline" size="sm" className="px-3 sm:px-4">
                Sign in
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm" className="px-3 sm:px-4">
                Get started
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Organized Hero Section */}
      <section className="mezer-hero-bg relative overflow-hidden border-b border-line-soft py-10 sm:py-16">
        <div
          aria-hidden="true"
          className="mezer-hero-glow pointer-events-none absolute -right-24 -top-24 h-[460px] w-[460px] rounded-full"
        />
        <div className="relative mx-auto max-w-[1180px] px-4 sm:px-5">
          <div className="overflow-hidden rounded-mezer-lg bg-plum px-6 py-8 text-white shadow-card sm:px-10 sm:py-12">
            <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="space-y-4">
                <div className="mezer-eyebrow-light">
                  <Lock className="h-3.5 w-3.5 text-brand-300" />
                  Customer &amp; Artisan Payment Protection
                </div>
                <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
                  Hire with peace of mind. Release payment only when work is done.
                </h1>
                <p className="max-w-2xl text-sm leading-relaxed text-plum-soft sm:text-base">
                  ArtisanOS Escrow protects clients from unfinished jobs and guarantees verified
                  artisans that customer funds are locked and ready before they begin work.
                </p>
                <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:flex-wrap sm:items-center">
                  <Link href="/register" className="w-full sm:w-auto">
                    <Button size="lg" className="w-full sm:w-auto">
                      Create free account
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href="/login?next=/escrow" className="w-full sm:w-auto">
                    <Button variant="light" size="lg" className="w-full sm:w-auto">
                      <LogIn className="h-4 w-4" />
                      Sign in to view your escrows
                    </Button>
                  </Link>
                  <Link href="/marketplace" className="w-full sm:w-auto">
                    <Button
                      variant="outline"
                      size="lg"
                      className="w-full border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white sm:w-auto"
                    >
                      Browse verified artisans
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Sample PIN Protection Preview Card */}
              <div className="rounded-mezer-md border border-white/15 bg-white/[0.07] p-5 backdrop-blur-sm">
                <div className="flex items-center justify-between text-xs font-bold text-[#ffdce6]">
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound className="h-4 w-4 text-brand-300" />
                    6-Digit Completion PIN Control
                  </span>
                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-200">
                    Protected
                  </span>
                </div>
                <div className="mt-4 rounded-xl bg-plum/80 p-4 text-center ring-1 ring-white/10">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-plum-soft">
                    Private Buyer Release Code
                  </div>
                  <div className="mt-1 font-mono text-2xl font-extrabold tracking-[0.3em] text-white">
                    • • • • • •
                  </div>
                </div>
                <ul className="mt-4 space-y-2 text-xs text-plum-soft">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    Artisans cannot release funds to themselves
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    Optional 0%, 20%, or 30% materials mobilization split
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    One-click dispute freeze with admin arbitration
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content: How Escrow Works + Dual Role Protections */}
      <main className="mx-auto max-w-[1180px] space-y-12 px-4 py-10 sm:px-5 sm:py-14">
        <section className="space-y-6">
          <div className="max-w-2xl">
            <div className="mezer-eyebrow">Step-by-Step Flow</div>
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-plum sm:text-3xl">
              How ArtisanOS Escrow Works
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              Simple, transparent milestone protection from booking to final inspection.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {ESCROW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.step} className="flex flex-col justify-between">
                  <CardContent className="space-y-3 p-5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-extrabold text-brand-700">
                        STEP {item.step}
                      </span>
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-blush text-brand-700">
                        <Icon className="h-4 w-4" />
                      </div>
                    </div>
                    <h3 className="text-base font-extrabold text-plum">{item.title}</h3>
                    <p className="text-xs leading-relaxed text-ink-soft">{item.description}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Organized Two-Column Breakdown for Clients & Artisans */}
        <section className="grid gap-6 lg:grid-cols-2">
          <Card className="rounded-mezer-lg">
            <CardHeader>
              <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-800">
                <UserCheck className="h-3.5 w-3.5" />
                For Clients &amp; Patrons
              </div>
              <h3 className="pt-2 text-xl font-extrabold text-plum">
                Never lose money to uncompleted work
              </h3>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-ink-soft">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong className="text-plum">Verified Artisans Only:</strong> Escrow contracts
                  are enabled exclusively for artisans whose NIN/CAC identity has been approved.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong className="text-plum">You Hold the Release Key:</strong> Funds stay locked
                  until you inspect the job and submit your 6-digit Completion PIN.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <Scale className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong className="text-plum">Dispute &amp; Refund Protection:</strong> If an
                  artisan fails to show up or deliver as agreed, freeze the escrow in one click for
                  Platform Admin refund review.
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-mezer-lg">
            <CardHeader>
              <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-surface-blush px-3 py-1 text-xs font-extrabold text-brand-700">
                <Store className="h-3.5 w-3.5" />
                For Artisans &amp; Workshops
              </div>
              <h3 className="pt-2 text-xl font-extrabold text-plum">
                Work for serious, pre-funded clients
              </h3>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-ink-soft">
              <div className="flex items-start gap-2.5">
                <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
                <span>
                  <strong className="text-plum">Guaranteed Job Funds Upfront:</strong> Know the
                  client&apos;s payment is already deposited and verified before travelling to site
                  or cutting materials.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
                <span>
                  <strong className="text-plum">Sign Up Now, Verify Anytime:</strong> Create your
                  artisan workspace in seconds and complete NIN/CAC verification whenever you are
                  ready to accept Escrow jobs.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
                <span>
                  <strong className="text-plum">Audited Ledger &amp; Fast Settlement:</strong> Every
                  funding, completion note, and payout release is recorded transparently on your
                  dashboard.
                </span>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Bottom CTA Card */}
        <Card className="rounded-mezer-lg border-brand-200 bg-surface-blush">
          <CardContent className="flex flex-col items-center justify-between gap-4 p-6 text-center sm:flex-row sm:p-8 sm:text-left">
            <div>
              <h3 className="text-lg font-extrabold text-plum sm:text-xl">
                Ready to open or manage an Escrow contract?
              </h3>
              <p className="mt-1 text-sm text-ink-soft">
                Sign in to access your active escrows and Completion PINs, or create a free account
                in seconds.
              </p>
            </div>
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
              <Link href="/login?next=/escrow" className="w-full sm:w-auto">
                <Button variant="outline" className="w-full bg-white sm:w-auto">
                  Sign in
                </Button>
              </Link>
              <Link href="/register" className="w-full sm:w-auto">
                <Button className="w-full sm:w-auto">
                  Create account
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

function EscrowContent() {
  const { user, activeOrganization } = useAuth();
  const queryClient = useQueryClient();

  const [roleView, setRoleView] = useState<"all" | "customer" | "artisan">("all");
  const [issuedPinByEscrow, setIssuedPinByEscrow] = useState<Record<string, string>>({});
  const [pinInputByEscrow, setPinInputByEscrow] = useState<Record<string, string>>({});
  const [workNotesByEscrow, setWorkNotesByEscrow] = useState<Record<string, string>>({});
  const [disputeReasonByEscrow, setDisputeReasonByEscrow] = useState<Record<string, string>>({});
  const [openDisputeId, setOpenDisputeId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState("");
  const [actionErr, setActionErr] = useState("");
  const verifiedReturnRef = useRef(false);

  const { data: escrows, isLoading } = useQuery({
    queryKey: ["escrow-list", roleView, activeOrganization?.id],
    queryFn: () => {
      const qs = roleView !== "all" ? `?role=${roleView}` : "";
      return apiRequest<EscrowTransaction[]>(`/escrow/${qs}`, {
        skipOrgHeader: roleView === "customer" || !activeOrganization,
      });
    },
    enabled: !!user,
  });

  const fundMutation = useMutation({
    mutationFn: (escrowId: string) =>
      apiRequest<EscrowFundResponse>(`/escrow/${escrowId}/fund/`, {
        method: "POST",
        skipOrgHeader: true,
        body: JSON.stringify({}),
      }),
    onSuccess: (res) => {
      setActionErr("");
      setActionMsg(res.detail);
      if (res.completion_pin) {
        setIssuedPinByEscrow((prev) => ({ ...prev, [res.escrow.id]: res.completion_pin }));
      }
      queryClient.invalidateQueries({ queryKey: ["escrow-list"] });
    },
    onError: (err) => {
      setActionMsg("");
      setActionErr(err instanceof Error ? err.message : "Could not fund escrow.");
    },
  });

  const submitWorkMutation = useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string }) =>
      apiRequest<EscrowTransaction>(`/escrow/${id}/submit-work/`, {
        method: "POST",
        body: JSON.stringify({ completion_notes: notes }),
      }),
    onSuccess: () => {
      setActionErr("");
      setActionMsg("Work marked completed! Customer has been invited to inspect and release escrow.");
      queryClient.invalidateQueries({ queryKey: ["escrow-list"] });
    },
    onError: (err) => {
      setActionMsg("");
      setActionErr(err instanceof Error ? err.message : "Could not mark work completed.");
    },
  });

  const releaseMutation = useMutation({
    mutationFn: ({ id, pin }: { id: string; pin: string }) =>
      apiRequest<EscrowTransaction>(`/escrow/${id}/release/`, {
        method: "POST",
        skipOrgHeader: true,
        body: JSON.stringify({ completion_pin: pin }),
      }),
    onSuccess: () => {
      setActionErr("");
      setActionMsg("Completion confirmed! Full escrow payout has been released to the artisan.");
      queryClient.invalidateQueries({ queryKey: ["escrow-list"] });
    },
    onError: (err) => {
      setActionMsg("");
      setActionErr(err instanceof Error ? err.message : "Could not release escrow.");
    },
  });

  const disputeMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiRequest<EscrowTransaction>(`/escrow/${id}/dispute/`, {
        method: "POST",
        skipOrgHeader: true,
        body: JSON.stringify({ reason }),
      }),
    onSuccess: () => {
      setActionErr("");
      setActionMsg("Dispute raised — funds are now frozen pending Platform Admin arbitration.");
      setOpenDisputeId(null);
      queryClient.invalidateQueries({ queryKey: ["escrow-list"] });
    },
    onError: (err) => {
      setActionMsg("");
      setActionErr(err instanceof Error ? err.message : "Could not open dispute.");
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest<EscrowTransaction>(`/escrow/${id}/cancel/`, {
        method: "POST",
        skipOrgHeader: true,
        body: JSON.stringify({}),
      }),
    onSuccess: () => {
      setActionErr("");
      setActionMsg("Unfunded escrow contract cancelled.");
      queryClient.invalidateQueries({ queryKey: ["escrow-list"] });
    },
  });

  const verifyReturnMutation = useMutation({
    mutationFn: (reference: string) =>
      apiRequest<{
        processed: boolean;
        detail: string;
        escrow_id?: string | null;
        completion_pin?: string;
      }>("/subscriptions/verify/", {
        method: "POST",
        skipOrgHeader: true,
        body: JSON.stringify({ reference }),
      }),
    onSuccess: (res) => {
      setActionErr("");
      setActionMsg(`Payment confirmed: ${res.detail}`);
      if (res.escrow_id && res.completion_pin) {
        setIssuedPinByEscrow((prev) => ({
          ...prev,
          [res.escrow_id as string]: res.completion_pin as string,
        }));
      }
      queryClient.invalidateQueries({ queryKey: ["escrow-list"] });
    },
    onError: (err) => {
      setActionMsg("");
      setActionErr(err instanceof Error ? err.message : "Could not verify payment.");
    },
  });

  // Verify automatically when returning from Paystack Hosted Checkout
  useEffect(() => {
    if (verifiedReturnRef.current || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("reference") || params.get("trxref");
    if (ref) {
      verifiedReturnRef.current = true;
      verifyReturnMutation.mutate(ref);
      window.history.replaceState({}, "", "/escrow");
    }
  }, [verifyReturnMutation]);

  const heldTotal = (escrows || [])
    .filter((e) => ["funded_held", "work_submitted", "disputed"].includes(e.status))
    .reduce((acc, e) => acc + Number(e.held_in_escrow_amount || 0), 0);
  const releasedTotal = (escrows || [])
    .filter((e) => e.status === "released")
    .reduce((acc, e) => acc + Number(e.artisan_payout_amount || 0), 0);
  const awaitingReleaseCount = (escrows || []).filter((e) => e.status === "work_submitted").length;

  return (
    <div className="space-y-6">
      {/* Velvet Plum Escrow Banner */}
      <div className="relative overflow-hidden rounded-mezer-lg bg-plum px-6 py-6 text-white shadow-card sm:px-8">
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mezer-eyebrow-light">
              <Lock className="h-3.5 w-3.5 text-brand-300" />
              ArtisanOS Customer Payment Protection
            </div>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-white">
              Escrow Protection Center
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-plum-soft">
              Customers fund into protected escrow and only release full payment using their private
              6-digit Completion PIN after inspecting the finished work.
            </p>
          </div>
          <Link href="/marketplace">
            <Button variant="light" size="sm">
              Find Verified Artisans
            </Button>
          </Link>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-ink-faint">
              Locked in Escrow
            </div>
            <div className="mt-1 text-2xl font-extrabold text-plum">
              {formatCurrency(heldTotal.toFixed(2), activeOrganization?.currency || "NGN")}
            </div>
            <div className="text-xs text-ink-soft">Protected until work is confirmed done</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-ink-faint">
              Awaiting Inspection
            </div>
            <div className="mt-1 text-2xl font-extrabold text-brand-700">
              {awaitingReleaseCount}
            </div>
            <div className="text-xs text-ink-soft">Jobs marked done awaiting customer PIN</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-ink-faint">
              Total Released Payouts
            </div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-700">
              {formatCurrency(releasedTotal.toFixed(2), activeOrganization?.currency || "NGN")}
            </div>
            <div className="text-xs text-ink-soft">Completed &amp; verified artisan payouts</div>
          </CardContent>
        </Card>
      </div>

      {actionMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          {actionMsg}
        </div>
      )}
      {actionErr && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {actionErr}
        </div>
      )}

      {activeOrganization && (
        <div className="flex w-full rounded-full border border-line bg-white p-1 shadow-mezer-sm sm:inline-flex sm:w-auto">
          {(
            [
              ["all", "All Escrows"],
              ["customer", "As Customer"],
              ["artisan", "As Artisan"],
            ] as const
          ).map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              onClick={() => setRoleView(val)}
              className={`flex-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-initial sm:px-4 ${
                roleView === val ? "bg-plum text-white" : "text-ink-soft hover:text-plum"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      )}

      {isLoading && <Card className="h-48 animate-pulse bg-white/70" />}

      {!isLoading && (!escrows || escrows.length === 0) ? (
        <Card className="border-dashed border-brand-200 bg-surface-blush">
          <CardContent className="py-12 text-center">
            <ShieldCheck className="mx-auto h-9 w-9 text-brand-700" />
            <h2 className="mt-3 text-base font-bold text-plum">No escrow contracts yet</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-ink-soft">
              Visit any Verified artisan&apos;s storefront in the Marketplace and click{" "}
              <strong>&ldquo;Hire with Escrow Protection&rdquo;</strong> to lock funds safely until
              your job is completed.
            </p>
            <Link href="/marketplace" className="mt-4 inline-block">
              <Button size="sm">Browse Verified Artisans</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {escrows?.map((esc) => {
            const isCustomer = esc.viewer_role === "customer";
            const isArtisan = esc.viewer_role === "artisan";
            const issuedPin = issuedPinByEscrow[esc.id];
            const payableAmount =
              Number(esc.total_payable_amount) > 0 ? esc.total_payable_amount : esc.total_amount;

            return (
              <Card key={esc.id} className="overflow-hidden">
                <CardHeader className="flex flex-wrap items-start justify-between gap-3 bg-surface/60">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-brand-700">
                        {esc.reference}
                      </span>
                      <StatusBadge status={esc.status} />
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase text-ink-soft">
                        {isCustomer ? "You are Customer" : "You are Artisan"}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-lg font-extrabold text-plum">{esc.job_title}</h2>
                    <div className="text-xs text-ink-soft">
                      Artisan: <strong>{esc.organization_name}</strong> (
                      {esc.organization_category_label}) · Customer:{" "}
                      <strong>{esc.customer_name}</strong> ({esc.customer_phone})
                    </div>
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="text-xl font-extrabold text-plum">
                      {formatCurrency(esc.total_amount, esc.currency)}
                    </div>
                    <div className="text-[11px] font-semibold text-emerald-700">
                      Held in Escrow: {formatCurrency(esc.held_in_escrow_amount, esc.currency)}
                    </div>
                    {isCustomer ? (
                      <div className="text-[10px] text-ink-faint">
                        + {formatCurrency(esc.customer_protection_fee_amount, esc.currency)} buyer
                        protection · You pay {formatCurrency(payableAmount, esc.currency)}
                      </div>
                    ) : (
                      <div className="text-[10px] text-ink-faint">
                        Net Artisan Payout: {formatCurrency(esc.artisan_payout_amount, esc.currency)}{" "}
                        ({esc.artisan_fee_rate_pct}% service fee)
                      </div>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 p-4 sm:p-5">
                  {esc.job_description && (
                    <p className="text-sm text-ink-soft">{esc.job_description}</p>
                  )}

                  {/* Newly Issued Private 6-Digit Completion PIN Callout (Customer Only) */}
                  {issuedPin && isCustomer && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-mezer-sm bg-plum p-4 text-white">
                      <div>
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#ffdce6]">
                          <KeyRound className="h-3.5 w-3.5" />
                          Your Private Escrow Completion PIN
                        </div>
                        <div className="mt-1 font-mono text-2xl font-extrabold tracking-[0.25em]">
                          {issuedPin}
                        </div>
                        <p className="mt-1 text-xs text-plum-soft">
                          Save this PIN safely. Enter it ONLY after inspecting and approving the
                          artisan&apos;s completed work.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="light"
                        onClick={() => navigator.clipboard?.writeText(issuedPin)}
                      >
                        <ClipboardCopy className="h-3.5 w-3.5" /> Copy PIN
                      </Button>
                    </div>
                  )}

                  {esc.artisan_completion_notes && (
                    <div className="rounded-xl border border-purple-200 bg-purple-50 p-3 text-xs text-purple-900">
                      <strong>Artisan Completion Note:</strong> {esc.artisan_completion_notes}
                    </div>
                  )}

                  {esc.dispute_reason && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                      <strong>Dispute Reason:</strong> {esc.dispute_reason}
                      {esc.resolution_notes && (
                        <div className="mt-1">
                          <strong>Platform Admin Resolution:</strong> {esc.resolution_notes}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Role-Specific Action Panels */}
                  {isCustomer && esc.status === "awaiting_funding" && (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                      <div className="flex-1 text-xs text-amber-900">
                        Fund escrow to lock{" "}
                        <strong>{formatCurrency(esc.total_amount, esc.currency)}</strong> safely
                        (total to pay{" "}
                        <strong>{formatCurrency(payableAmount, esc.currency)}</strong>{" "}
                        including buyer protection). The artisan will be notified to start work
                        immediately, and cannot withdraw until you confirm completion.
                      </div>
                      <Button
                        size="sm"
                        onClick={() => {
                          if (esc.authorization_url && typeof window !== "undefined") {
                            window.location.href = esc.authorization_url;
                          } else {
                            fundMutation.mutate(esc.id);
                          }
                        }}
                        disabled={fundMutation.isPending}
                      >
                        <Lock className="h-3.5 w-3.5" />
                        {fundMutation.isPending ? "Funding..." : "Fund Escrow Safely"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => cancelMutation.mutate(esc.id)}
                      >
                        Cancel
                      </Button>
                    </div>
                  )}

                  {isArtisan && esc.status === "funded_held" && (
                    <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                      <div className="text-xs font-bold text-emerald-900">
                        Funds Secured in Escrow! Once you finish the job or deliver the goods,
                        submit completion notes below so the customer can inspect &amp; release your
                        payout.
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Input
                          className="mt-0 bg-white"
                          placeholder="Completion notes (e.g. Installed & tested, zero leaks)..."
                          value={workNotesByEscrow[esc.id] || ""}
                          onChange={(e) =>
                            setWorkNotesByEscrow((prev) => ({ ...prev, [esc.id]: e.target.value }))
                          }
                        />
                        <Button
                          size="sm"
                          className="shrink-0"
                          onClick={() =>
                            submitWorkMutation.mutate({
                              id: esc.id,
                              notes: workNotesByEscrow[esc.id] || "",
                            })
                          }
                          disabled={submitWorkMutation.isPending}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Mark Work Completed
                        </Button>
                      </div>
                    </div>
                  )}

                  {isCustomer &&
                    (esc.status === "funded_held" || esc.status === "work_submitted") && (
                      <div className="space-y-3 rounded-xl border border-brand-200 bg-surface-blush p-4">
                        <div className="text-xs font-bold text-plum">
                          {esc.status === "work_submitted"
                            ? "Artisan marked this job complete! Inspect the work, then enter your 6-digit Completion PIN to release full payment:"
                            : "Funds are safely locked in escrow. Only release after your work is satisfactorily completed:"}
                        </div>
                        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                          <Input
                            maxLength={6}
                            className="mt-0 w-full bg-white font-mono tracking-widest sm:w-44"
                            placeholder="6-digit PIN"
                            value={pinInputByEscrow[esc.id] || ""}
                            onChange={(e) =>
                              setPinInputByEscrow((prev) => ({
                                ...prev,
                                [esc.id]: e.target.value,
                              }))
                            }
                          />
                          <Button
                            size="sm"
                            className="w-full sm:w-auto"
                            disabled={
                              releaseMutation.isPending ||
                              (pinInputByEscrow[esc.id] || "").trim().length < 6
                            }
                            onClick={() =>
                              releaseMutation.mutate({
                                id: esc.id,
                                pin: (pinInputByEscrow[esc.id] || "").trim(),
                              })
                            }
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Work Done &amp; Release
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full sm:w-auto"
                            onClick={() =>
                              setOpenDisputeId(openDisputeId === esc.id ? null : esc.id)
                            }
                          >
                            <AlertTriangle className="h-3.5 w-3.5 text-red-600" /> Raise Dispute
                          </Button>
                        </div>

                        {openDisputeId === esc.id && (
                          <div className="space-y-2 rounded-xl border border-red-200 bg-white p-3">
                            <Label htmlFor={`disp-${esc.id}`}>
                              Why are you freezing escrow funds?
                            </Label>
                            <Textarea
                              id={`disp-${esc.id}`}
                              rows={2}
                              placeholder="Explain clearly (e.g. incomplete work, wrong item, artisan did not show up)..."
                              value={disputeReasonByEscrow[esc.id] || ""}
                              onChange={(e) =>
                                setDisputeReasonByEscrow((prev) => ({
                                  ...prev,
                                  [esc.id]: e.target.value,
                                }))
                              }
                            />
                            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="w-full sm:w-auto"
                                onClick={() => setOpenDisputeId(null)}
                              >
                                Cancel
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                className="w-full sm:w-auto"
                                disabled={disputeMutation.isPending}
                                onClick={() =>
                                  disputeMutation.mutate({
                                    id: esc.id,
                                    reason: disputeReasonByEscrow[esc.id] || "",
                                  })
                                }
                              >
                                Freeze Funds &amp; Submit Dispute
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                  {/* Audit Timeline */}
                  {esc.events && esc.events.length > 0 && (
                    <div className="border-t border-line-soft pt-3">
                      <div className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-ink-faint">
                        Escrow Ledger Timeline
                      </div>
                      <div className="space-y-1">
                        {esc.events.map((ev) => (
                          <div
                            key={ev.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-soft"
                          >
                            <span>
                              <strong className="text-plum">
                                {formatStatusLabel(ev.event_type)}
                              </strong>{" "}
                              — {ev.notes}
                            </span>
                            <span className="text-ink-faint">{formatDateTime(ev.created_at)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function EscrowPage() {
  const { user, activeOrganization, isLoading, logout } = useAuth();
  const router = useRouter();

  // Structured loading shell instead of unstyled blank text
  if (isLoading) {
    return (
      <div className="min-h-screen bg-paper text-ink">
        <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur-lg">
          <div className="mx-auto flex min-h-[64px] max-w-[1180px] items-center justify-between gap-2 px-4 sm:min-h-[70px] sm:px-5">
            <Link href="/" className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-brand sm:h-9 sm:w-9">
                <Wrench className="h-4 w-4" />
              </div>
              <span className="text-sm font-extrabold tracking-tight text-plum sm:text-base">
                ArtisanOS Escrow
              </span>
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-[1180px] space-y-6 px-4 py-8 sm:px-5">
          <Card className="h-44 animate-pulse bg-surface" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="h-28 animate-pulse bg-surface" />
            <Card className="h-28 animate-pulse bg-surface" />
            <Card className="h-28 animate-pulse bg-surface" />
          </div>
        </main>
      </div>
    );
  }

  // Unauthenticated visitors get the organized Public Escrow Protection overview!
  if (!user) {
    return <PublicEscrowOverview />;
  }

  // Artisans with an active workspace view Escrow inside AppShell
  if (activeOrganization) {
    return (
      <AppShell>
        <EscrowContent />
      </AppShell>
    );
  }

  // Signed-in Clients / Patrons get a clean standalone header + Escrow dashboard
  return (
    <div className="min-h-screen bg-surface text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur-lg">
        <div className="mx-auto flex min-h-[64px] max-w-[1100px] items-center justify-between gap-2 px-4 sm:min-h-[68px] sm:px-5">
          <Link href="/" className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-brand sm:h-9 sm:w-9">
              <Wrench className="h-4 w-4" />
            </div>
            <span className="truncate text-sm font-extrabold tracking-tight text-plum sm:text-base">
              ArtisanOS Escrow
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link href="/marketplace">
              <Button variant="outline" size="sm">
                Marketplace
              </Button>
            </Link>
            <Link href="/register" className="hidden sm:inline-block">
              <Button variant="ghost" size="sm">
                <Store className="h-3.5 w-3.5 text-brand-700" />
                Become an Artisan
              </Button>
            </Link>
            <span className="hidden rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-plum md:inline-block">
              {user.full_name}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await logout();
                router.push("/");
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1100px] px-4 py-6 sm:px-5 sm:py-8">
        <EscrowContent />
      </main>
    </div>
  );
}
