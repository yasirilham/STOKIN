"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getPublicSupabaseEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  validateEmail,
  validateLoginInput,
  validatePassword,
  validateRegisterInput,
} from "@/lib/validation/auth";

export interface ActionState {
  error?: string;
  success?: string;
}

async function getOrigin(): Promise<string> {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const proto = headerList.get("x-forwarded-proto") ?? "http";
  if (!host) return "http://localhost:3000";
  return `${proto}://${host}`;
}

export async function registerAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (!getPublicSupabaseEnv()) {
    return {
      error: "Koneksi Supabase belum dikonfigurasi di .env.local.",
    };
  }

  const parsed = validateRegisterInput({
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });

  if (!parsed.ok || !parsed.data) {
    return { error: parsed.error };
  }

  const supabase = await createSupabaseServerClient();
  const origin = await getOrigin();

  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
      },
      emailRedirectTo: `${origin}/auth/callback?next=/profil-toko`,
    },
  });

  if (error) {
    if (error.message.toLowerCase().includes("already registered")) {
      return { error: "Email ini sudah terdaftar. Silakan masuk." };
    }
    return { error: "Gagal mendaftarkan akun. Periksa data dan coba lagi." };
  }

  redirect(`/verifikasi-email?email=${encodeURIComponent(parsed.data.email)}`);
}

export async function loginAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (!getPublicSupabaseEnv()) {
    return {
      error: "Koneksi Supabase belum dikonfigurasi di .env.local.",
    };
  }

  const parsed = validateLoginInput({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });

  if (!parsed.ok || !parsed.data) {
    return { error: parsed.error };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    if (error?.message.toLowerCase().includes("email not confirmed")) {
      return {
        error:
          "Email Anda belum diverifikasi. Periksa kotak masuk atau folder spam.",
      };
    }
    return { error: "Email atau kata sandi salah." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_active")
    .eq("id", data.user.id)
    .maybeSingle<{ is_active: boolean }>();

  if (profile && !profile.is_active) {
    await supabase.auth.signOut();
    return {
      error: "Akun Anda berstatus tidak aktif. Hubungi admin Stokin.",
    };
  }

  redirect("/profil-toko");
}

export async function logoutAction(): Promise<void> {
  if (getPublicSupabaseEnv()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}

export async function forgotPasswordAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (!getPublicSupabaseEnv()) {
    return {
      error: "Koneksi Supabase belum dikonfigurasi di .env.local.",
    };
  }

  const parsed = validateEmail(String(formData.get("email") ?? ""));
  if (!parsed.ok || !parsed.data) {
    return { error: parsed.error };
  }

  const supabase = await createSupabaseServerClient();
  const origin = await getOrigin();

  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${origin}/auth/callback?next=/reset-kata-sandi`,
  });

  if (error) {
    return {
      error: "Gagal mengirim tautan reset kata sandi. Coba beberapa saat lagi.",
    };
  }

  return {
    success:
      "Jika email terdaftar, tautan reset kata sandi telah dikirim ke email Anda.",
  };
}

export async function resetPasswordAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (!getPublicSupabaseEnv()) {
    return {
      error: "Koneksi Supabase belum dikonfigurasi di .env.local.",
    };
  }

  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  const passRes = validatePassword(password);
  if (!passRes.ok || !passRes.data) {
    return { error: passRes.error };
  }

  if (password !== confirmPassword) {
    return { error: "Konfirmasi kata sandi tidak cocok." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({
    password: passRes.data,
  });

  if (error) {
    return {
      error:
        "Sesi reset tidak valid atau sudah kedaluwarsa. Minta tautan baru.",
    };
  }

  redirect("/login?alasan=sandi-diperbarui");
}
