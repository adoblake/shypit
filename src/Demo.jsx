// Public demo workspace: no account, no token, no server calls. Sample data
// lives in this browser tab only (sessionStorage) and is never shared.
import React, { useState } from "react";
import { Eye, SignOut, ArrowsClockwise } from "@phosphor-icons/react";
import { Workspace } from "./auth";
import { initialShipments, loads } from "./sample-data";
import {
  demoMarketRequest,
  resetDemoMarket,
  DEMO_BUSINESS,
  DEMO_CARRIER,
} from "./demo-market";

export const DEMO_ROLES = ["business", "carrier"];
const KEY = (role) => `shypit.demo.workspace.v1.${role}`;
const ACCOUNTS = {
  business: {
    role: "business",
    workspace_id: DEMO_BUSINESS,
    display_name: "Demo Supply Co.",
  },
  carrier: {
    role: "driver",
    workspace_id: DEMO_CARRIER,
    display_name: "Demo Carrier LLC",
  },
};
function freshData(role) {
  return structuredClone(
    role === "business"
      ? { shipments: initialShipments, loads: [], jobs: [], packages: [] }
      : { shipments: [], loads, jobs: [], packages: [] },
  );
}
function loadData(role) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY(role)));
    if (saved && Array.isArray(saved.shipments)) return saved;
  } catch {}
  return freshData(role);
}
export function demoRoleFromUrl() {
  const role = new URLSearchParams(location.search).get("demo");
  return DEMO_ROLES.includes(role) ? role : null;
}
export function setDemoUrl(role) {
  const url = new URL(location.href);
  if (role) url.searchParams.set("demo", role);
  else url.searchParams.delete("demo");
  history.replaceState(null, "", url);
}

export default function DemoWorkspace({ role, onSwitch, onExit, children }) {
  const account = { ...ACCOUNTS[role], email: "", userId: "demo" };
  const [data, setData] = useState(() => loadData(role));
  const [version, setVersion] = useState(0);
  function update(field, updater) {
    setData((current) => {
      const next = {
        ...current,
        [field]:
          typeof updater === "function"
            ? updater(current[field] ?? [])
            : updater,
      };
      try {
        sessionStorage.setItem(KEY(role), JSON.stringify(next));
      } catch {}
      return next;
    });
  }
  function reset() {
    for (const r of DEMO_ROLES)
      try {
        sessionStorage.removeItem(KEY(r));
      } catch {}
    resetDemoMarket();
    setData(freshData(role));
    setVersion((v) => v + 1);
  }
  const other = role === "business" ? "carrier" : "business";
  return (
    <Workspace.Provider
      value={{
        demo: true,
        data,
        update,
        session: {
          warning: false,
          extending: false,
          message: "",
          extend() {},
          renew() {},
        },
        marketRequest: (action, body) =>
          demoMarketRequest(account.workspace_id, account.role, action, body),
        bankingRequest: async () => {
          throw Error("Banking is not available in the demo.");
        },
        prepareBankingReturn() {},
        reauthenticateBanking() {},
      }}
    >
      <div className="signed-in-workspace">
        <section className="session-strip demo-strip" aria-label="Demo">
          <span>
            <Eye size={17} />
            Demo · {role === "business" ? "Business" : "Carrier"} view · Sample
            data stays in this browser tab
          </span>
          <button onClick={() => onSwitch(other)}>Try the {other} side</button>
          <button onClick={reset}>
            <ArrowsClockwise size={18} />
            Reset demo
          </button>
          <button onClick={onExit}>
            <SignOut size={18} />
            Exit demo
          </button>
        </section>
        <React.Fragment key={version}>
          {children({ account, initialData: data, initialPage: null })}
        </React.Fragment>
      </div>
    </Workspace.Provider>
  );
}
