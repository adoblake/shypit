import "./marketplace.css";
import BankingReturn, { hasBankingReturn } from "./BankingReturn";
import "./banking.css";
import "./admin.css";
import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { AuthGate } from "./auth";
import "./styles.css";

// After a new version is published, a tab opened earlier asks for screen files
// that no longer exist. Reload once to pick up the new version instead of
// showing a broken page. The stamp stops a reload loop if the files are
// genuinely unreachable (for example, offline).
const RELOAD_KEY = "shypit.reloadedForUpdate";
function reloadForUpdate() {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY));
    if (Date.now() - last < 60000) return false;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return false;
  }
  location.reload();
  return true;
}
window.addEventListener("vite:preloadError", (event) => {
  if (reloadForUpdate()) event.preventDefault();
});

// Last line of defence: a screen that fails to load shows a way forward
// instead of a blank page.
class LoadFailure extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main id="main-content" tabIndex={-1} className="simple-page">
        <h1>Shypit couldn’t finish loading</h1>
        <p role="alert">
          A newer version may have been published, or the connection dropped.
          Reload the page to continue. You may need to sign in again.
        </p>
        <button className="primary" onClick={() => location.reload()}>
          Reload page
        </button>
      </main>
    );
  }
}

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
    <LoadFailure>
      {hasBankingReturn() ? (
        <BankingReturn>
          <AuthGate>{workspace}</AuthGate>
        </BankingReturn>
      ) : (
        <AuthGate>{workspace}</AuthGate>
      )}
    </LoadFailure>
  </>,
);
