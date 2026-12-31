// Screens used only after sign-in load on demand, keeping the sign-in page
// download small. preloadScreens() starts the downloads during sign-in so the
// first workspace view does not wait on them.
import { lazy } from "react";
const loaders = {
  App: () => import("./App"),
  Marketplace: () => import("./Marketplace"),
  Banking: () => import("./Banking"),
  Tracking: () => import("./Tracking"),
  Admin: () => import("./Admin"),
};
export const Marketplace = lazy(loaders.Marketplace);
export const Banking = lazy(loaders.Banking);
export const Tracking = lazy(loaders.Tracking);
export const Admin = lazy(loaders.Admin);
let preloaded = false;
export function preloadScreens() {
  if (preloaded) return;
  preloaded = true;
  for (const load of Object.values(loaders)) load().catch(() => {});
}
