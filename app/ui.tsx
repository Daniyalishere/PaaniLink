"use client";
import { useState, useRef, useEffect, useTransition } from "react";
import {
  Droplet,
  LayoutDashboard,
  ClipboardList,
  Truck,
  Users,
  Landmark,
  Receipt,
  LogOut,
  Menu,
  X,
  ArrowRight,
  Plus,
  Clock3,
  CircleCheck,
  MapPin,
  ChevronRight,
  CalendarDays,
  RefreshCw,
  Search,
  Waves,
  AlertTriangle,
  Navigation,
  LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { authenticate, logout, save } from "./actions";
import { money, busy, roles, slots, type Row } from "../lib/shared";
function Logo() {
  return (
    <div className="logo">
      <i>
        <Droplet fill="white" size={25} />
      </i>
      Paani<span>Link</span>
    </div>
  );
}
const demos = ["customer", "admin", "officer", "operator", "driver"];
function Input({
  name,
  label,
  type = "text",
  max = 200,
}: {
  name: string;
  label?: string;
  type?: string;
  max?: number;
}) {
  return (
    <label>
      {label || name[0].toUpperCase() + name.slice(1)}
      <input
        name={name}
        type={type}
        required
        maxLength={max}
        minLength={type === "password" ? 8 : 1}
      />
    </label>
  );
}
export function Access({ demo }: { demo: boolean }) {
  const [register, set] = useState(false),
    [error, err] = useState(""),
    [pending, start] = useTransition();
  function send(f: FormData) {
    start(async () => err(await authenticate(f)));
  }
  return (
    <main className="access">
      <section>
        <Logo />
        <div>
          <small>WATER TANKER SERVICE</small>
          <h1>
            Water delivered
            <br />
            to your doorstep.
          </h1>
          <p>Book a tanker and follow its journey across Karachi.</p>
        </div>
      </section>
      <article>
        <Logo />
        <h2>{register ? "Create a customer account" : "Welcome back"}</h2>
        <p>
          {register
            ? "Register to book your first tanker."
            : "Sign in to your PaaniLink account."}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(new FormData(e.currentTarget));
          }}
        >
          <input
            type="hidden"
            name="mode"
            value={register ? "register" : "login"}
          />
          {register && <Input name="name" label="Full name" max={60} />}
          <Input name="email" type="email" />
          <Input name="password" type="password" max={72} />
          {error && <p role="alert">{error}</p>}
          <button disabled={pending}>
            {register ? "Register" : "Sign in"} <ArrowRight />
          </button>
        </form>
        <p>
          {register ? "Already registered?" : "New to PaaniLink?"}{" "}
          <button
            className="link"
            onClick={() => {
              set(!register);
              err("");
            }}
          >
            {register ? "Sign in" : "Create account"}
          </button>
        </p>
        {demo && !register && (
          <aside>
            <small>EXPLORE A DEMO ACCOUNT</small>
            <div className="buttons">
              {roles.map((role, i) => (
                <button
                  disabled={pending}
                  className="outline"
                  key={role}
                  onClick={() => {
                    const f = new FormData();
                    f.set("email", demos[i] + "@paanilink.test");
                    f.set("password", "Paani@2026");
                    send(f);
                  }}
                >
                  {role}
                </button>
              ))}
            </div>
          </aside>
        )}
      </article>
    </main>
  );
}
const icons: Record<string, LucideIcon> = {
  Overview: LayoutDashboard,
  Bookings: ClipboardList,
  Trips: Navigation,
  Subsidies: Landmark,
  Billing: Receipt,
  Tankers: Truck,
  Staff: Users,
  Hydrants: Waves,
  Disputes: AlertTriangle,
};
const format = (day: string) =>
  new Date(day + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const gallons = (n: number) => n.toLocaleString("en-US") + " gal";
const code = (id: number) => "#PL-" + String(id).padStart(4, "0");
function Badge({ s }: { s: string }) {
  const color = [
    "Confirmed",
    "Paid",
    "Available",
    "Resolved",
    "Approved",
    "Active",
    "Delivered",
  ].includes(s)
    ? "green"
    : [
          "Pending",
          "Assigned",
          "Dispatched",
          "Filled",
          "Unpaid",
          "Busy",
        ].includes(s)
      ? "orange"
      : ["Failed", "Disputed", "Rejected", "Inactive"].includes(s)
        ? "red"
        : ["Cancelled", "Offline", "Voided"].includes(s)
          ? "gray"
          : "blue";
  return <span className={"badge " + color}>{s}</span>;
}
type Data = {
  u: Row;
  zones: Row[];
  hydrants: Row[];
  bookings: Row[];
  subsidies: Row[];
  tankers: Row[];
  staff: Row[];
  date: string;
};
export function Dashboard({ data }: { data: Data }) {
  const { u, zones, hydrants, bookings, subsidies, tankers, staff, date } =
    data;
  const [customer, admin, officer, operator, driver] = roles.map(
    (r) => r === u.role,
  );
  const queue = driver ? "Trips" : "Bookings";
  const tabs = [
    "Overview",
    queue,
    ...(officer ? ["Disputes"] : []),
    ...(admin ? ["Tankers", "Staff"] : []),
    ...(admin || operator ? ["Hydrants"] : []),
    ...(customer || admin || officer ? ["Subsidies"] : []),
    ...(customer || admin ? ["Billing"] : []),
  ];
  const [tab, setTab] = useState("Overview"),
    [menu, setMenu] = useState(false),
    [modal, open] = useState(""),
    [row, pick] = useState<Row>({}),
    [error, err] = useState(""),
    [toast, msg] = useState(""),
    [filter, filterBy] = useState(""),
    [status, byStatus] = useState(""),
    [role, choose] = useState("Driver"),
    [zone, setZone] = useState(""),
    [volume, setVolume] = useState(1000);
  const [pending, start] = useTransition(),
    dialog = useRef<HTMLDialogElement>(null),
    router = useRouter();
  const home = tab === "Overview",
    billing = tab === "Billing",
    sub = tab === "Subsidies",
    fleet = tab === "Tankers",
    people = tab === "Staff",
    water = tab === "Hydrants",
    resource = fleet || people || water;
  function go(t: string) {
    setTab(t);
    setMenu(false);
    filterBy("");
    byStatus("");
    window.scrollTo(0, 0);
  }
  function show(m: string, b: Row = {}) {
    open(m);
    pick(b);
    err("");
    choose("Driver");
    setZone("");
    setVolume(1000);
    dialog.current?.showModal();
  }
  function close() {
    dialog.current?.close();
    open("");
    err("");
  }
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => msg(""), 3300);
      return () => clearTimeout(t);
    }
  }, [toast]);
  function submit(f: FormData) {
    f.set("id", String(row.id));
    start(async () => {
      const e = await save(f);
      if (e) err(e);
      else {
        close();
        msg("Changes saved successfully.");
      }
    });
  }
  const zoneName = (id: number) => zones.find((z) => z.id === id)?.name;
  const count = (...s: string[]) =>
    bookings.filter((b) => s.includes(b.status)).length;
  const stats: [string, number, LucideIcon, string][] = [
    [
      driver ? "Total trips" : "Total bookings",
      bookings.length,
      ClipboardList,
      "blue",
    ],
    [
      driver ? "Ready to go" : operator ? "Awaiting assignment" : "Pending",
      count(driver ? "Dispatched" : operator ? "Approved" : "Pending"),
      Clock3,
      "orange",
    ],
    ["In progress", count(...busy), Truck, "purple"],
    ["Delivered", count("Delivered", "Confirmed"), CircleCheck, "green"],
  ];
  const action =
    customer && (home || tab === queue)
      ? "Book tanker"
      : customer && sub
        ? "Apply"
        : fleet
          ? "Add tanker"
          : people
            ? "Add staff"
            : water && admin
              ? "Add hydrant"
              : "";
  const source = sub
    ? subsidies
    : fleet
      ? tankers
      : people
        ? staff
        : water
          ? hydrants
          : tab === "Disputes"
            ? bookings.filter((b) => b.dispute)
            : bookings;
  function state(b: Row) {
    return billing
      ? !b.amount
        ? "Voided"
        : b.paid
          ? "Paid"
          : "Unpaid"
      : resource
        ? b.busy
          ? "Busy"
          : people
            ? b.active
              ? "Active"
              : "Inactive"
            : b.available
              ? "Available"
              : "Offline"
        : b.status;
  }
  const results = source.filter(
    (b) =>
      (!status || state(b) === status) &&
      [
        code(b.id),
        b.client,
        b.name,
        b.role,
        b.plate,
        b.address,
        zoneName(b.zone),
        b.person,
      ]
        .join(" ")
        .toLowerCase()
        .includes(filter.toLowerCase()),
  );
  const headers = sub
    ? ["Applicant", "Zone", "Request", "Status"]
    : resource
      ? [
          fleet ? "Registration" : "Name",
          fleet ? "Capacity" : people ? "Role" : "Zone",
          "Status",
        ]
      : billing
        ? ["Booking", "Date", "Amount", "Payment"]
        : [
            "Booking ID",
            customer || driver ? "Delivery zone" : "Customer",
            "Water volume",
            "Delivery date",
            "Status",
          ];
  function cells(b: Row) {
    return sub
      ? [b.client, zoneName(b.zone), b.reason]
      : resource
        ? [
            b.name || b.plate,
            fleet ? gallons(b.capacity) : people ? b.role : zoneName(b.zone),
          ]
        : billing
          ? [code(b.id), format(b.date), money(b.amount ?? 0)]
          : [
              code(b.id),
              customer || driver ? zoneName(b.zone) : b.client,
              gallons(b.volume),
              format(b.date),
            ];
  }

  const options = (
    name: string,
    label: string,
    list: Row[],
    key = "name",
    onChange?: (v: string) => void,
  ) => (
    <label>
      {label}
      <select
        required
        name={name}
        defaultValue=""
        onChange={(e) => onChange?.(e.target.value)}
      >
        <option disabled value="">
          {list.length ? "Select " + label.toLowerCase() : "None available"}
        </option>
        {list.map((a) => (
          <option key={a.id} value={a.id}>
            {a[key]}
          </option>
        ))}
      </select>
    </label>
  );
  const zoneInput = options("zone", "Zone", zones, "name", setZone);
  const qty = (name: string) => (
    <label>
      {name[0].toUpperCase() + name.slice(1)}
      <select name={name} onChange={(e) => setVolume(Number(e.target.value))}>
        {[1000, 2000, 3000].map((n) => (
          <option key={n} value={n}>
            {gallons(n)}
          </option>
        ))}
      </select>
    </label>
  );
  const discount = subsidies.some(
    (b) => b.status === "Approved" && b.zone === Number(zone),
  );
  const s = row.status;
  const btn = (op: string, title = op, style = "") => (
    <button key={op} name="op" value={op} className={style} disabled={pending}>
      {title}
    </button>
  );
  const ask = (op: string) => (
    <button type="button" className="outline" onClick={() => show(op, row)}>
      {op}
    </button>
  );
  const detail = modal === "Details";
  return (
    <div className="shell">
      {menu && (
        <button
          className="shade"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <nav className={menu ? "visible" : ""}>
        <Logo />
        <small>MAIN MENU</small>
        {tabs.map((t) => {
          const I = icons[t];
          return (
            <button
              key={t}
              className={tab === t ? "selected" : ""}
              onClick={() => go(t)}
            >
              <I />
              {customer && t === queue
                ? "My bookings"
                : driver && t === queue
                  ? "My trips"
                  : t}
            </button>
          );
        })}
        <div className="foot">
          <div className="profile">
            <b>
              {u.name
                .split(" ")
                .map((p: string) => p[0])
                .slice(0, 2)}
            </b>
            <div>
              {u.name}
              <p>{u.role}</p>
            </div>
          </div>
          <form action={logout}>
            <button>
              <LogOut />
              Sign out
            </button>
          </form>
        </div>
      </nav>
      <main className="desk">
        <header>
          <button
            className="icon mobile"
            aria-label="Open navigation"
            onClick={() => setMenu(true)}
          >
            <Menu />
          </button>
          <strong>{home ? u.role + " dashboard" : tab}</strong>
          <span className="location">
            <MapPin />
            {zoneName(u.zone) || (operator && hydrants[0]?.name) || "Karachi"}
          </span>
          <button
            className="icon"
            title="Refresh data"
            onClick={() => router.refresh()}
          >
            <RefreshCw />
          </button>
        </header>
        <div className="content">
          {home ? (
            <>
              <section className="banner">
                <small>
                  <CalendarDays />
                  {format(date)}
                </small>
                <h1>Welcome, {u.name.split(" ")[0]}!</h1>
                <p>
                  {customer
                    ? "Book and track your water deliveries."
                    : admin
                      ? "Manage deliveries, people and resources."
                      : driver
                        ? "Check your route and update deliveries."
                        : officer
                          ? "Review requests and resolve delivery issues."
                          : "Assign tankers and record departures."}
                </p>
                <button onClick={() => (customer ? show(action) : go(queue))}>
                  {customer ? (
                    <>
                      <Plus />
                      Book a tanker
                    </>
                  ) : (
                    <>
                      View {queue.toLowerCase()}
                      <ArrowRight />
                    </>
                  )}
                </button>
              </section>
              <div className="stats">
                {stats.map(([label, n, I, c]) => (
                  <div key={label}>
                    <i className={c}>
                      <I />
                    </i>
                    <div>
                      <p>{label}</p>
                      <strong>{n}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="title">
              <h1>{tab}</h1>
              {action && (
                <button onClick={() => show(action)}>
                  <Plus />
                  {action}
                </button>
              )}
            </div>
          )}
          <section className="panel">
            {home ? (
              <div className="title">
                <h3>Recent {queue.toLowerCase()}</h3>
                <button className="link" onClick={() => go(queue)}>
                  View all <ArrowRight />
                </button>
              </div>
            ) : (
              <div className="filters">
                <label>
                  <Search />
                  <input
                    type="search"
                    aria-label="Search"
                    placeholder={"Search " + tab.toLowerCase()}
                    value={filter}
                    onChange={(e) => filterBy(e.target.value)}
                  />
                </label>
                <select
                  aria-label="Filter by status"
                  value={status}
                  onChange={(e) => byStatus(e.target.value)}
                >
                  <option value="">All statuses</option>
                  {Array.from(new Set(source.map(state))).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="line head">
              {headers.map((h) => (
                <span key={h}>{h}</span>
              ))}
              <span />
            </div>
            {(home ? results.slice(0, 5) : results).map((b) => (
              <button
                className="line"
                key={b.id}
                onClick={() => show("Details", b)}
              >
                {cells(b).map((v, i) => (
                  <span key={i} data-title={headers[i]}>
                    {v}
                  </span>
                ))}
                <Badge s={state(b)} />
                <ChevronRight />
              </button>
            ))}
            {!results.length && (
              <p className="empty">
                No {home ? queue.toLowerCase() : tab.toLowerCase()} to display.
              </p>
            )}
          </section>
        </div>
      </main>
      {toast && <div role="status">{toast}</div>}
      <dialog ref={dialog} onCancel={close}>
        <div className="title">
          <h3>
            {detail
              ? resource
                ? row.name || row.plate
                : sub
                  ? "Subsidy request"
                  : "Booking " + code(row.id)
              : modal}
          </h3>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {modal && (
          <form
            key={modal}
            onSubmit={(e) => {
              e.preventDefault();
              submit(
                new FormData(
                  e.currentTarget,
                  (e.nativeEvent as SubmitEvent).submitter,
                ),
              );
            }}
          >
            {modal === "Book tanker" ? (
              <>
                {zoneInput}
                <Input name="address" label="Delivery address" />
                <Input name="phone" type="tel" />
                {qty("volume")}
                <label>
                  Delivery date
                  <input required type="date" name="day" min={date} />
                </label>
                <label>
                  Preferred time
                  <select name="slot">
                    {slots.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <strong>
                  Estimated bill {money(volume * (discount ? 1 : 2))}
                  {discount ? " (50% off)" : ""}
                </strong>
              </>
            ) : modal === "Apply" ? (
              <>
                {zoneInput}
                <p>Request 50% off future bookings in this zone.</p>
                <Input name="reason" />
              </>
            ) : modal === "Add tanker" ? (
              <>
                <Input name="plate" max={20} />
                {qty("capacity")}
              </>
            ) : modal === "Add hydrant" ? (
              <>
                <Input name="name" max={60} />
                {zoneInput}
              </>
            ) : modal === "Add staff" ? (
              <>
                <Input name="name" max={60} />
                <Input name="email" type="email" />
                <Input name="password" type="password" max={72} />
                <label>
                  Role
                  <select
                    name="role"
                    defaultValue="Driver"
                    onChange={(e) => choose(e.target.value)}
                  >
                    {roles.slice(2).map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
                {role === "Zone Officer"
                  ? zoneInput
                  : role === "Hydrant Operator"
                    ? options("hydrant", "Hydrant", hydrants)
                    : null}
              </>
            ) : !detail ? (
              modal === "Cancel" ? (
                <p>Cancel booking {code(row.id)}? This cannot be undone.</p>
              ) : (
                <Input
                  name="reason"
                  label={modal === "Resolve" ? "Resolution" : "Reason"}
                />
              )
            ) : (
              <>
                <Badge s={state(row)} />
                <dl>
                  {Object.entries(
                    resource
                      ? {
                          Role: row.role,
                          Zone: zoneName(row.zone),
                          Hydrant: hydrants.find((h) => h.id === row.hydrant)
                            ?.name,
                          Capacity: row.capacity && gallons(row.capacity),
                        }
                      : sub
                        ? {
                            Customer: row.client,
                            Zone: zoneName(row.zone),
                            Reason: row.reason,
                          }
                        : {
                            Customer: row.client,
                            Phone: row.phone,
                            Zone: zoneName(row.zone),
                            Address: row.address,
                            Volume: gallons(row.volume),
                            Date: format(row.date),
                            Time: row.slot,
                            Hydrant: row.source,
                            Tanker: row.plate,
                            Driver: row.person,
                            Failure: row.failure,
                            Dispute: row.dispute,
                            Resolution: row.resolution,
                            Bill: (admin || customer) && money(row.amount ?? 0),
                            Status: billing && s,
                          },
                  ).map(([k, v]) =>
                    v ? (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ) : null,
                  )}
                </dl>
                <div className="buttons">
                  {resource ? (
                    btn(
                      fleet
                        ? "Toggle tanker"
                        : people
                          ? "Toggle staff"
                          : "Toggle hydrant",
                      people
                        ? row.active
                          ? "Deactivate"
                          : "Activate"
                        : row.available
                          ? "Take offline"
                          : "Make available",
                    )
                  ) : sub ? (
                    !customer &&
                    s === "Pending" && (
                      <>
                        {btn("Grant")}
                        {btn("Reject", "Reject", "outline")}
                      </>
                    )
                  ) : billing ? (
                    admin &&
                    row.amount > 0 &&
                    ["Delivered", "Confirmed", "Resolved"].includes(s) &&
                    btn(row.paid ? "Mark unpaid" : "Mark paid")
                  ) : (
                    <>
                      {admin && s === "Pending" && btn("Approve")}
                      {(customer || admin) &&
                        ["Pending", "Approved"].includes(s) &&
                        ask("Cancel")}
                      {customer &&
                        s === "Delivered" &&
                        btn("Confirm", "Confirm delivery")}
                      {customer &&
                        ["Delivered", "Failed"].includes(s) &&
                        ask("Dispute")}
                      {officer && s === "Disputed" && ask("Resolve")}
                      {operator &&
                        s === "Approved" &&
                        (hydrants[0]?.available ? (
                          <>
                            {options(
                              "tanker",
                              "Tanker",
                              tankers.filter(
                                (t) =>
                                  t.available &&
                                  !t.busy &&
                                  t.capacity >= row.volume,
                              ),
                              "plate",
                            )}
                            {options(
                              "driver",
                              "Driver",
                              staff.filter((t) => t.active && !t.busy),
                            )}
                            {btn("Assign")}
                          </>
                        ) : (
                          <p>Make your hydrant available first.</p>
                        ))}
                      {operator &&
                        s === "Assigned" &&
                        btn("Fill", "Record filling")}
                      {operator &&
                        s === "Filled" &&
                        btn("Dispatch", "Record departure")}
                      {driver && s === "Dispatched" && btn("Start trip")}
                      {driver &&
                        s === "In transit" &&
                        btn("Deliver", "Mark delivered")}
                      {driver &&
                        ["Dispatched", "In transit"].includes(s) &&
                        ask("Report failure")}
                    </>
                  )}
                </div>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            {!detail &&
              btn(modal, modal === "Cancel" ? "Yes, cancel booking" : modal)}
          </form>
        )}
      </dialog>
    </div>
  );
}
