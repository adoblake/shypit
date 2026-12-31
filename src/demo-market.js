// Public demo load board. Runs entirely in the visitor's browser tab and
// mirrors the visibility rules of the real shypit_market_* functions (private
// details only for the owner or the booked carrier, quotes visible only to the
// business and the quoting carrier). It never contacts a server.
import { sampleDate } from "./nationwide.js";

export const DEMO_BUSINESS = "demo-business";
export const DEMO_CARRIER = "demo-carrier";
const STORE_KEY = "shypit.demo.market.v1";

const contact = (name, email) => ({ name, email, phone: "555-0100" });
function seed() {
  const now = Date.now();
  const at = (minutes) => new Date(now - minutes * 60000).toISOString();
  const listing = (fields) => ({
    state: "open",
    offers: [],
    rate_cents: null,
    request_key: crypto.randomUUID(),
    private_details: {
      pickup_address: "100 Sample Dock Rd",
      delivery_address: "200 Example Ave",
      contact_name: "Sample dispatcher",
      contact_email: "dispatch@example.com",
      contact_phone: "555-0100",
    },
    ...fields,
  });
  return [
    // The demo business's own posting, already holding two carrier quotes.
    listing({
      id: "demo-listing-own",
      business_id: DEMO_BUSINESS,
      business_name: "Demo Supply Co.",
      origin: "Hartford, CT",
      destination: "Columbus, OH",
      pickup: sampleDate(2),
      delivery: sampleDate(4),
      equipment: "Dry van",
      cargo: "Packaged retail goods",
      pallets: 10,
      weight: 8000,
      created_at: at(90),
      offers: [
        {
          id: "demo-offer-1",
          revision: 0,
          carrier_id: "sample-carrier-1",
          carrier_name: "Riverbend Freight LLC (sample)",
          amount_cents: 182500,
          contact: contact("Riverbend dispatch", "riverbend@example.com"),
          state: "pending",
        },
        {
          id: "demo-offer-2",
          revision: 0,
          carrier_id: "sample-carrier-2",
          carrier_name: "Northline Carriers (sample)",
          amount_cents: 169000,
          contact: contact("Northline dispatch", "northline@example.com"),
          state: "pending",
        },
      ],
    }),
    // Open loads from other sample businesses, for the carrier side.
    listing({
      id: "demo-listing-2",
      business_id: "sample-business-1",
      business_name: "Granite State Foods (sample)",
      origin: "Manchester, NH",
      destination: "Philadelphia, PA",
      pickup: sampleDate(1),
      delivery: sampleDate(2),
      equipment: "Dry van",
      cargo: "Shelf-stable groceries",
      pallets: 14,
      weight: 12000,
      rate_cents: 145000,
      created_at: at(45),
    }),
    listing({
      id: "demo-listing-3",
      business_id: "sample-business-2",
      business_name: "Lakeshore Hardware (sample)",
      origin: "Chicago, IL",
      destination: "Nashville, TN",
      pickup: sampleDate(3),
      delivery: sampleDate(5),
      equipment: "Box truck",
      cargo: "Boxed tools",
      pallets: 6,
      weight: 4200,
      created_at: at(20),
    }),
    listing({
      id: "demo-listing-4",
      business_id: "sample-business-3",
      business_name: "Desert Bloom Nursery (sample)",
      origin: "Phoenix, AZ",
      destination: "Las Vegas, NV",
      pickup: sampleDate(2),
      delivery: sampleDate(3),
      equipment: "Box truck",
      cargo: "Potted plants",
      pallets: 8,
      weight: 5600,
      rate_cents: 98000,
      created_at: at(5),
    }),
  ];
}
function load() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE_KEY));
    if (Array.isArray(saved)) return saved;
  } catch {}
  return seed();
}
let store = null;
function save() {
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {}
}
export function resetDemoMarket() {
  store = seed();
  save();
}
const denied = () => Object.assign(Error("denied"), { status: 403 });
const changed = () => Object.assign(Error("changed"), { status: 409 });

/** Same call shape as AuthGate's marketRequest(action, body). */
export async function demoMarketRequest(workspace, role, action, input = {}) {
  store ??= load();
  try {
    return run(workspace, role, action, input);
  } finally {
    save();
  }
}
function run(workspace, role, action, input) {
  if (action === "list")
    return structuredClone(
      store
        .filter((l) =>
          role === "business"
            ? l.business_id === workspace
            : l.state === "open" ||
              l.offers.some((o) => o.carrier_id === workspace),
        )
        .map((l) => ({
          ...l,
          mine: l.business_id === workspace,
          private_details:
            l.business_id === workspace ||
            (l.state === "booked" && l.carrier_id === workspace)
              ? l.private_details
              : null,
          offers: l.offers
            .filter(
              (o) => l.business_id === workspace || o.carrier_id === workspace,
            )
            .map((o) => ({
              ...o,
              contact:
                o.carrier_id === workspace ||
                (l.state === "booked" &&
                  o.state === "accepted" &&
                  l.business_id === workspace)
                  ? o.contact
                  : null,
            })),
        }))
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    );
  if (action === "post") {
    if (role !== "business") throw denied();
    const old = store.find(
      (l) => l.request_key === input.p_request && l.business_id === workspace,
    );
    if (old) return old.id;
    const id = crypto.randomUUID();
    store.unshift({
      ...input.p_listing,
      id,
      business_id: workspace,
      request_key: input.p_request,
      private_details: input.p_private,
      state: "open",
      offers: [],
      created_at: new Date().toISOString(),
    });
    return id;
  }
  if (action === "offer") {
    const l = store.find((x) => x.id === input.p_listing);
    if (!l || l.state !== "open" || role !== "driver") throw denied();
    const offer = {
      id: crypto.randomUUID(),
      revision: 0,
      carrier_id: workspace,
      carrier_name: input.p_name,
      amount_cents: l.rate_cents || input.p_amount,
      contact: input.p_contact,
      state: "pending",
    };
    l.offers = l.offers.filter((o) => o.carrier_id !== workspace);
    l.offers.push(offer);
    return offer.id;
  }
  if (action === "accept") {
    const l = store.find((x) => x.offers.some((o) => o.id === input.p_offer));
    if (!l || l.business_id !== workspace || role !== "business")
      throw denied();
    if (l.state !== "open") throw changed();
    const chosen = l.offers.find((o) => o.id === input.p_offer);
    if (chosen.revision !== input.p_revision) throw changed();
    l.state = "booked";
    l.carrier_id = chosen.carrier_id;
    l.offers.forEach((o) => {
      o.state = o.id === chosen.id ? "accepted" : "rejected";
    });
    return null;
  }
  if (action === "close") {
    const l = store.find(
      (x) => x.id === input.p_listing && x.business_id === workspace,
    );
    if (!l) throw denied();
    if (l.state !== input.p_expected_state) throw changed();
    l.state = l.state === "booked" ? "cancelled" : "closed";
    l.offers.forEach((o) => {
      o.state = o.state === "accepted" ? "cancelled" : "rejected";
    });
    return null;
  }
  if (action === "withdraw") {
    const l = store.find((x) =>
      x.offers.some(
        (o) => o.id === input.p_offer && o.carrier_id === workspace,
      ),
    );
    if (!l) throw denied();
    l.offers.find((o) => o.id === input.p_offer).state = "withdrawn";
    return null;
  }
  throw Object.assign(Error("invalid"), { status: 400 });
}
