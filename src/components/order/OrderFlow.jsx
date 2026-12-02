import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { getOrderDefaults, reorderLastOrder, submitOrder } from "@/lib/server-fns";
import { GARMENT_CATEGORIES, PURPOSES, QUANTITY_RANGES } from "@/lib/intakeOptions";
import { Field, TextInput, TextArea, SelectField, ChipGroup } from "@/components/intake/fields";
import { SizeRun, SIZES } from "@/components/order/SizeRun";
import { FileField } from "@/components/intake/FileField";
import { ReturningClient } from "@/components/order/ReturningClient";
import { OrderConfirmation } from "@/components/order/OrderConfirmation";

const MIN_UNITS = 20;

const PURPOSE_OPTIONS = PURPOSES.filter((purpose) => purpose.value !== "reorder").map((purpose) => purpose.label);
const PURPOSE_BY_LABEL = Object.fromEntries(PURPOSES.map((purpose) => [purpose.label, purpose.value]));

const newKey = () =>
  typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `ora-${Date.now()}`;

const blankForm = () => ({
  purpose_label: "Merchandise and event apparel",
  garments: [],
  quantity_range: "",
  needed_by: "",
  notes: "",
  client_name: "",
  client_email: "",
  client_phone: "",
  organization_name: "",
  files: [],
  save_profile: true,
});

export function OrderFlow() {
  const { user, isAuthenticated, isLoadingAuth } = useAuth();
  const [form, setForm] = useState(blankForm);
  const [sizes, setSizes] = useState({});
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [failure, setFailure] = useState("");
  const [result, setResult] = useState(null);
  const [lastOrder, setLastOrder] = useState(null);
  const [key, setKey] = useState(newKey);

  useEffect(() => {
    if (!isAuthenticated) return;
    setForm((prev) => ({
      ...prev,
      client_name: prev.client_name || user?.full_name || "",
      client_email: prev.client_email || user?.email || "",
    }));
    let active = true;
    getOrderDefaults({ data: {} })
      .then((response) => {
        if (!active || !response) return;
        setLastOrder(response.lastOrder ?? null);
        if (response.lastOrder) setSizes(Object.fromEntries((response.lastOrder.size_run ?? []).map((row) => [row.size, String(row.quantity)])));
      })
      .catch(() => setLastOrder(null));
    return () => {
      active = false;
    };
  }, [isAuthenticated, user]);

  const update = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(patch).forEach((field) => delete next[field]);
      return next;
    });
  };

  const sizeRun = useMemo(
    () => SIZES.map((size) => ({ size, quantity: Number(sizes[size]) || 0 })).filter((row) => row.quantity > 0),
    [sizes],
  );
  const totalPieces = sizeRun.reduce((sum, row) => sum + row.quantity, 0);

  const validate = () => {
    const found = {};
    const email = form.client_email.trim();
    const phone = form.client_phone.trim();
    if (form.client_name.trim().length < 2) found.client_name = "Enter your name.";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) found.client_email = "That email looks incomplete.";
    if (!email && !phone) found.client_email = "Add an email or a phone number so we can reply.";
    if (form.garments.length === 0) found.garments = "Pick at least one item.";
    if (!form.quantity_range) found.quantity_range = "Choose an estimated quantity.";
    if (totalPieces > 0 && totalPieces < MIN_UNITS) found.size_run = `The minimum order is ${MIN_UNITS} units.`;
    return found;
  };

  const submit = async () => {
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) {
      document.querySelector(`[data-field="${Object.keys(found)[0]}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSubmitting(true);
    setFailure("");
    try {
      const response = await submitOrder({
        data: {
          idempotency_key: key,
          purpose: PURPOSE_BY_LABEL[form.purpose_label] ?? "merchandise",
          garments: form.garments,
          quantity_range: form.quantity_range,
          size_run: sizeRun,
          needed_by: form.needed_by || undefined,
          notes: form.notes || undefined,
          files: form.files,
          client_name: form.client_name.trim(),
          client_email: form.client_email.trim() || undefined,
          client_phone: form.client_phone.trim() || undefined,
          organization_name: form.organization_name || undefined,
          save_profile: form.save_profile,
          origin: typeof window !== "undefined" ? window.location.origin : undefined,
        },
      });
      setResult(response);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setFailure(error?.message || "We could not submit your order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const reorder = async () => {
    setReordering(true);
    setFailure("");
    try {
      const response = await reorderLastOrder({ data: { origin: typeof window !== "undefined" ? window.location.origin : undefined } });
      setResult(response);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setFailure(error?.message || "We could not place that reorder. Please use the form below.");
    } finally {
      setReordering(false);
    }
  };

  const startAnother = () => {
    setResult(null);
    setForm(blankForm());
    setSizes({});
    setKey(newKey());
    if (isAuthenticated) {
      getOrderDefaults({ data: {} })
        .then((response) => setLastOrder(response?.lastOrder ?? null))
        .catch(() => setLastOrder(null));
    }
  };

  if (result) {
    return <OrderConfirmation result={result} isAuthenticated={isAuthenticated} onStartAnother={startAnother} />;
  }

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <div className="mb-7">
        <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">ORA Collective Studios</p>
        <h1 className="mt-3 font-display text-[clamp(2.1rem,4.6vw,3.2rem)] leading-[1.02] tracking-[-0.02em]">
          Tell us what you need made.
        </h1>
        <p className="mt-3 max-w-[52ch] text-[14px] leading-relaxed text-muted-foreground">
          One short form. A person at the studio reviews every order and replies within one business day — no account
          required.
        </p>
      </div>

      <ReturningClient lastOrder={lastOrder} onReorder={reorder} busy={reordering} />

      <div className="border border-border bg-card p-5 sm:p-8">
        <section data-field="client_name">
          <h2 className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Your details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field id="client_name" label="Full name" required error={errors.client_name}>
              <TextInput
                id="client_name"
                value={form.client_name}
                onChange={(event) => update({ client_name: event.target.value })}
                placeholder="Jordan Ellis"
                autoComplete="name"
              />
            </Field>
            <Field
              id="client_email"
              label="Email"
              optionalLabel="optional"
              hint="Email or phone — either one reaches you."
              error={errors.client_email}
            >
              <TextInput
                id="client_email"
                type="email"
                value={form.client_email}
                onChange={(event) => update({ client_email: event.target.value })}
                placeholder="you@company.com"
                autoComplete="email"
              />
            </Field>
            <Field id="client_phone" label="Phone" optionalLabel="optional">
              <TextInput
                id="client_phone"
                value={form.client_phone}
                onChange={(event) => update({ client_phone: event.target.value })}
                placeholder="(555) 000-0000"
                autoComplete="tel"
              />
            </Field>
            <Field id="organization_name" label="Company or organization" optionalLabel="optional">
              <TextInput
                id="organization_name"
                value={form.organization_name}
                onChange={(event) => update({ organization_name: event.target.value })}
                placeholder="Studio, team or brand"
                autoComplete="organization"
              />
            </Field>
          </div>
        </section>

        <section className="mt-8 border-t border-border pt-7" data-field="garments">
          <h2 className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">What you need</h2>
          <div className="mt-4">
            <Field id="purpose_label" label="Type of project" optionalLabel="optional">
              <SelectField
                id="purpose_label"
                value={form.purpose_label}
                onChange={(event) => update({ purpose_label: event.target.value })}
                options={PURPOSE_OPTIONS}
              />
            </Field>
          </div>
          <div className="mt-4">
            <Field id="garments" label="Items" required error={errors.garments}>
              <ChipGroup
                label="Items"
                options={GARMENT_CATEGORIES}
                value={form.garments}
                onChange={(value) => update({ garments: value })}
              />
            </Field>
          </div>
          <div className="mt-4">
            <Field
              id="quantity_range"
              label="Estimated quantity"
              required
              hint={`${MIN_UNITS} unit minimum per order.`}
              error={errors.quantity_range}
            >
              <ChipGroup
                label="Estimated quantity"
                options={QUANTITY_RANGES}
                value={form.quantity_range}
                multiple={false}
                onChange={(value) => update({ quantity_range: value })}
              />
            </Field>
          </div>
          <div className="mt-4">
            <Field id="needed_by" label="Needed by" optionalLabel="optional">
              <TextInput
                id="needed_by"
                type="date"
                value={form.needed_by}
                onChange={(event) => update({ needed_by: event.target.value })}
              />
            </Field>
          </div>
          <div className="mt-4">
            <Field
              id="size_run"
              label="Sizes"
              optionalLabel="optional"
              hint={
                totalPieces
                  ? `${totalPieces} pieces sized${totalPieces < MIN_UNITS ? ` — ${MIN_UNITS} minimum` : ""}.`
                  : `Enter how many of each size you need — ${MIN_UNITS} unit minimum.`
              }
              error={errors.size_run}
            >
              <SizeRun value={sizes} onChange={setSizes} />
            </Field>
          </div>
          <div className="mt-4">
            <Field
              id="files"
              label="Logos and graphics"
              optionalLabel="optional"
              hint="Brand marks, artwork files or references — anything that shows us what it should look like."
            >
              <FileField files={form.files} onChange={(files) => update({ files })} disabled={submitting} />
            </Field>
          </div>
          <div className="mt-4">
            <Field id="notes" label="Anything else?" optionalLabel="optional">
              <TextArea
                id="notes"
                value={form.notes}
                onChange={(event) => update({ notes: event.target.value })}
                placeholder="Decoration, colors, deadlines, references — or nothing at all."
                className="min-h-[92px]"
              />
            </Field>
          </div>
        </section>

        {failure ? (
          <p role="alert" className="mt-6 border border-destructive/40 p-3 text-[12px] leading-relaxed text-destructive">
            {failure}
          </p>
        ) : null}

        <div className="mt-7 border-t border-border pt-6">
          <label className="flex items-start gap-3 text-[12.5px] leading-relaxed text-muted-foreground">
            <input
              type="checkbox"
              checked={form.save_profile}
              onChange={(event) => update({ save_profile: event.target.checked })}
              className="mt-0.5 h-4 w-4 shrink-0 accent-foreground"
            />
            Save my sizes and details so my next order takes seconds.
          </label>

          <button
            type="button"
            onClick={submit}
            disabled={submitting}
            className="mt-5 inline-flex min-h-[54px] w-full items-center justify-between gap-4 bg-foreground px-6 text-[12px] uppercase tracking-[0.18em] text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? "Submitting order…" : "Submit order"}
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <p className="mt-3 text-center text-[11.5px] leading-relaxed text-muted-foreground">
            No payment now. The studio confirms scope, price and timing with you first.
          </p>
        </div>
      </div>

      <p className="mt-5 text-center text-[12px] text-muted-foreground">
        {isLoadingAuth ? null : isAuthenticated ? (
          <Link to="/projects" className="underline decoration-border underline-offset-4 hover:text-foreground">
            View my orders
          </Link>
        ) : (
          <Link to="/login" className="underline decoration-border underline-offset-4 hover:text-foreground">
            Sign in to reorder in one click
          </Link>
        )}
      </p>
    </div>
  );
}