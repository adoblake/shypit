import "./marketplace.css";
import BankingReturn, { hasBankingReturn } from "./BankingReturn";
import "./banking.css";
import "./admin.css";
import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { AuthGate } from "./auth";
import "./styles.css";

// The signed-in workspace loads on demand (and is preloaded during sign-in).
const App = lazy(() => import("./App"));
const workspace = (props) => (
  <Suspense
    fallback={
      <main id="main-content" tabIndex={-1} className="simple-page">
        <h1 className="sr-only">Shypit</h1>
        <p role="status">Loading your workspace…</p>
      </main>
    }
  >
    <App {...props} />
  </Suspense>
);

createRoot(document.getElementById("root")).render(
  <>
    <a className="skip-link" href="#main-content">
      Skip to main content
    </a>
    {hasBankingReturn() ? (
      <BankingReturn>
        <AuthGate>{workspace}</AuthGate>
      </BankingReturn>
    ) : (
      <AuthGate>{workspace}</AuthGate>
    )}
  </>,
);
