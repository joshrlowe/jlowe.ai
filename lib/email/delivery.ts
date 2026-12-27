// Do not let credentials or a local opt-in enable mail on a preview.
export function deliveryEnabled() {
  if (process.env.DISABLE_CONTACT_DELIVERY === "1") return false;
  if (process.env.VERCEL || process.env.VERCEL_ENV) {
    return process.env.VERCEL === "1" && process.env.VERCEL_ENV === "production";
  }
  return process.env.ENABLE_LOCAL_CONTACT_DELIVERY === "true";
}
