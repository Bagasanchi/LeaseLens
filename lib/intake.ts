export function intakeEnabled() {
  return process.env.LEASELENS_INTAKE_ENABLED === "true" &&
    Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY);
}

export function intakeLimitMiB() {
  // Leave room for multipart headers below Vercel's request-body limit.
  return process.env.VERCEL ? 4 : 20;
}
