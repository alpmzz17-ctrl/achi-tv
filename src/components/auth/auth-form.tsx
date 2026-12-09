"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useI18n, useSession } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { api, ApiClientError, fieldErrors as toFieldErrors } from "@/lib/api-client";
import type { MeDTO } from "@/lib/types";
import { TelegramLoginButton } from "./telegram-login";

export function AuthForm({ mode, next, botUsername }: { mode: "login" | "register"; next: string; botUsername?: string }) {
  const { t, locale } = useI18n();
  const { setUser } = useSession();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const done = (user: MeDTO | null) => {
    setUser(user);
    router.replace(next);
    router.refresh();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setLoading(true);
    try {
      const r =
        mode === "login"
          ? await api<{ user: MeDTO | null }>("/api/auth/login", { method: "POST", json: { email, password } })
          : await api<{ user: MeDTO | null }>("/api/auth/register", { method: "POST", json: { email, password, displayName, locale } });
      done(r.data.user);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFieldErrors(toFieldErrors(err));
        setError(err.status === 401 ? t.auth.invalid : err.status === 403 ? t.auth.suspended : err.message);
      } else setError(t.common.error);
    } finally {
      setLoading(false);
    }
  };

  const telegramAuth = async (widget: Record<string, unknown>) => {
    setError(null);
    try {
      const r = await api<{ user: MeDTO | null }>("/api/auth/telegram", { method: "POST", json: { widget } });
      done(r.data.user);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : t.common.error);
    }
  };

  return (
    <div className="w-full max-w-md">
      <h1 className="font-display text-3xl font-black tracking-tight text-white">{mode === "login" ? t.auth.signInTitle : t.auth.registerTitle}</h1>
      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        {mode === "register" ? (
          <Field label={t.auth.displayName} htmlFor="displayName" error={fieldErrors.displayName}>
            <Input id="displayName" value={displayName} onChange={(e) => setDisplayName(e.target.value)} autoComplete="nickname" required minLength={2} maxLength={60} />
          </Field>
        ) : null}
        <Field label={t.auth.email} htmlFor="email" error={fieldErrors.email}>
          <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </Field>
        <Field label={t.auth.password} htmlFor="password" hint={mode === "register" ? t.auth.passwordHint : undefined} error={fieldErrors.password}>
          <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={mode === "register" ? 8 : 1} />
        </Field>
        {error ? (
          <p role="alert" className="rounded-[var(--radius-md)] border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          {mode === "login" ? t.auth.signIn : t.auth.register}
        </Button>
      </form>

      {botUsername ? (
        <div className="mt-8">
          <div className="mb-4 flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-line" />
            {t.auth.orTelegram}
            <span className="h-px flex-1 bg-line" />
          </div>
          <TelegramLoginButton botUsername={botUsername} onAuth={(w) => void telegramAuth(w)} />
        </div>
      ) : null}

      <p className="mt-8 text-center text-sm text-muted">
        {mode === "login" ? t.auth.noAccount : t.auth.haveAccount}{" "}
        <Link href={`${mode === "login" ? "/register" : "/login"}?next=${encodeURIComponent(next)}`} className="font-semibold text-accent-300 hover:text-accent-400">
          {mode === "login" ? t.auth.register : t.auth.signIn}
        </Link>
      </p>
    </div>
  );
}
