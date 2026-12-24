export interface ValidationResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function validateEmail(value: string): ValidationResult<string> {
  const email = normalizeEmail(value);
  if (!email) {
    return { ok: false, error: "Email wajib diisi." };
  }
  if (!EMAIL_REGEX.test(email)) {
    return { ok: false, error: "Format email tidak valid." };
  }
  return { ok: true, data: email };
}

export function validatePassword(value: string): ValidationResult<string> {
  if (!value || value.length < 8) {
    return { ok: false, error: "Kata sandi minimal 8 karakter." };
  }
  return { ok: true, data: value };
}

export function validateRegisterInput(input: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}): ValidationResult<{ fullName: string; email: string; password: string }> {
  const fullName = input.fullName.trim();
  if (fullName.length < 2) {
    return { ok: false, error: "Nama lengkap minimal 2 karakter." };
  }

  const emailRes = validateEmail(input.email);
  if (!emailRes.ok || !emailRes.data) {
    return { ok: false, error: emailRes.error };
  }

  const passRes = validatePassword(input.password);
  if (!passRes.ok || !passRes.data) {
    return { ok: false, error: passRes.error };
  }

  if (input.password !== input.confirmPassword) {
    return { ok: false, error: "Konfirmasi kata sandi tidak cocok." };
  }

  return {
    ok: true,
    data: {
      fullName,
      email: emailRes.data,
      password: passRes.data,
    },
  };
}

export function validateLoginInput(input: {
  email: string;
  password: string;
}): ValidationResult<{ email: string; password: string }> {
  const emailRes = validateEmail(input.email);
  if (!emailRes.ok || !emailRes.data) {
    return { ok: false, error: emailRes.error };
  }

  if (!input.password) {
    return { ok: false, error: "Kata sandi wajib diisi." };
  }

  return {
    ok: true,
    data: {
      email: emailRes.data,
      password: input.password,
    },
  };
}

export function validateStoreProfileInput(input: {
  name: string;
  address: string;
  phone: string;
}): ValidationResult<{
  name: string;
  address: string | null;
  phone: string | null;
}> {
  const name = input.name.trim();
  if (name.length < 2) {
    return { ok: false, error: "Nama toko minimal 2 karakter." };
  }
  if (name.length > 120) {
    return { ok: false, error: "Nama toko maksimal 120 karakter." };
  }

  const address = input.address.trim();
  const phone = input.phone.trim();

  if (phone.length > 0 && phone.length < 6) {
    return { ok: false, error: "Nomor kontak toko terlalu pendek." };
  }

  return {
    ok: true,
    data: {
      name,
      address: address.length > 0 ? address : null,
      phone: phone.length > 0 ? phone : null,
    },
  };
}

export function validateLicenseCode(
  rawCode: string
): ValidationResult<string> {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    return { ok: false, error: "Kode lisensi wajib diisi." };
  }
  if (normalized.length < 4 || normalized.length > 64) {
    return {
      ok: false,
      error: "Panjang kode lisensi harus antara 4 hingga 64 karakter.",
    };
  }
  return { ok: true, data: normalized };
}
