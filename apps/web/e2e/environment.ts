import { userInfo } from "node:os";

export const PORT = 3100;
export const BASE_URL = `http://localhost:${PORT}`;

/** Its own database: the suite reseeds it, then empties it. */
export const DATABASE_URL =
  process.env.WEB_E2E_DATABASE_URL ??
  `postgresql://${userInfo().username}@localhost:5432/kitchenkin_web_e2e`;
