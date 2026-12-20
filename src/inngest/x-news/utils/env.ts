export function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Missing ${name}`);
  }
  return value;
}

// Resolve inside each fetch step so credentials never enter step output.
export function xSearchCredentials() {
  const source = process.env.X_NEWS_PROVIDER?.trim() || "twitterapi.io";
  if (source === "blipbird") {
    return { blipbirdApiKey: getRequiredEnv("BLIPBIRD_API_KEY").trim() };
  }
  if (source !== "twitterapi.io") throw new Error("Unknown X_NEWS_PROVIDER");
  return getRequiredEnv("TWITTERAPI_IO_KEY");
}
