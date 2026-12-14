import "server-only";
import { nextCookies } from "better-auth/next-js";
import { createElloAuth } from "@ello/core";

export const auth = createElloAuth({
  extraPlugins: [nextCookies()],
});
