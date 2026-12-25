import "server-only";
import { env } from "./env";

export function authorizedCron(req: Request): boolean {
  return req.headers.get("authorization") === `Bearer ${env.cronSecret()}`;
}
