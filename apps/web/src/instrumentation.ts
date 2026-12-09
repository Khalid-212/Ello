export async function register() {
  const { loadAppEnv } = await import("@ello/config");
  loadAppEnv();
}
