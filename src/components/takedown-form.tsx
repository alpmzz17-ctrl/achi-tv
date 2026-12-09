"use client";

import { useState } from "react";
import { CircleCheck } from "lucide-react";
import { useI18n } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/form";
import { api, ApiClientError, fieldErrors } from "@/lib/api-client";

export function TakedownForm() {
  const { t } = useI18n();
  const [form, setForm] = useState({ name: "", email: "", organization: "", rightsHolder: "", infringingUrl: "", description: "" });
  const [sworn, setSworn] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setError(null);
    setLoading(true);
    try {
      await api("/api/takedown", { method: "POST", json: { ...form, organization: form.organization || undefined, sworn } });
      setDone(true);
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(err instanceof ApiClientError ? err.message : t.common.error);
    } finally {
      setLoading(false);
    }
  };

  if (done)
    return (
      <div className="surface flex items-start gap-3 p-6" role="status">
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" />
        <p className="text-fg/90">{t.takedown.success}</p>
      </div>
    );

  return (
    <form onSubmit={submit} className="surface space-y-4 p-6" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.takedown.name} htmlFor="td-name" error={errors.name}>
          <Input id="td-name" value={form.name} onChange={set("name")} required autoComplete="name" />
        </Field>
        <Field label={t.takedown.email} htmlFor="td-email" error={errors.email}>
          <Input id="td-email" type="email" value={form.email} onChange={set("email")} required autoComplete="email" />
        </Field>
        <Field label={t.takedown.organization} htmlFor="td-org" error={errors.organization}>
          <Input id="td-org" value={form.organization} onChange={set("organization")} autoComplete="organization" />
        </Field>
        <Field label={t.takedown.rightsHolder} htmlFor="td-holder" error={errors.rightsHolder}>
          <Input id="td-holder" value={form.rightsHolder} onChange={set("rightsHolder")} required />
        </Field>
      </div>
      <Field label={t.takedown.url} htmlFor="td-url" error={errors.infringingUrl}>
        <Input id="td-url" type="url" value={form.infringingUrl} onChange={set("infringingUrl")} required placeholder="https://" />
      </Field>
      <Field label={t.takedown.description} htmlFor="td-desc" error={errors.description}>
        <Textarea id="td-desc" value={form.description} onChange={set("description")} required rows={6} minLength={20} maxLength={5000} />
      </Field>
      <Checkbox id="td-sworn" checked={sworn} onChange={setSworn} label={t.takedown.sworn} />
      {errors.sworn ? <p className="text-xs text-danger">{errors.sworn}</p> : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <Button type="submit" loading={loading} disabled={!sworn}>
        {t.takedown.submit}
      </Button>
    </form>
  );
}
