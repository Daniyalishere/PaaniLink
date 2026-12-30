"use server";
import { db, session, viewer } from "../lib/db";
import { busy, slots, today, roles } from "../lib/shared";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

class Invalid extends Error {}
function check(
  valid: unknown,
  msg = "This action is unavailable. Refresh and try again.",
): asserts valid {
  if (!valid) throw new Invalid(msg);
}
function fields(f: FormData) {
  const get = (key: string) => String(f.get(key) ?? "").trim();
  function value(key: string, max = 200) {
    const v = get(key);
    check(
      v && v.length <= max,
      "Check " + key + " (1–" + max + " characters).",
    );
    return v;
  }
  function num(k: string) {
    const n = Number(get(k));
    check(Number.isSafeInteger(n) && n > 0, "Choose a valid " + k + ".");
    return n;
  }
  function email() {
    const e = value("email").toLowerCase();
    check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e), "Enter a valid email.");
    return e;
  }
  function password() {
    const p = String(f.get("password") ?? "");
    check(
      p.length >= 8 && Buffer.byteLength(p) <= 72,
      "Use 8–72 bytes for the password.",
    );
    return p;
  }
  return { get, value, num, email, password };
}
function error(e: unknown) {
  if (e instanceof Invalid) return e.message;
  if (e instanceof Error && "code" in e && e.code === "23505")
    return "Already registered, requested or in use. Check your selection.";
  console.error(
    "Database action failed",
    e instanceof Error && "code" in e ? e.code : "unknown",
  );
  return "Could not save changes. Check the database connection and try again.";
}
export async function authenticate(f: FormData) {
  const { get, value, email, password } = fields(f);
  try {
    const q = db(),
      e = email(),
      p = password();
    if (get("mode") === "register") {
      const [u] =
        await q`insert into users(name,email,password,role) values(${value("name", 60)},${e},${await bcrypt.hash(p, 12)},'Customer') returning id`;
      await session(u.id);
    } else {
      const [u] =
        await q`select id,password from users where email=${e} and active`;
      check(
        u && (await bcrypt.compare(p, u.password)),
        "Incorrect email or password.",
      );
      await session(u.id);
    }
  } catch (e) {
    return error(e);
  }
  redirect("/");
}
export async function logout() {
  await session();
  redirect("/");
}
export async function save(f: FormData) {
  const u = await viewer();
  if (!u) redirect("/");
  const { get, value, num, email, password } = fields(f);
  const op = get("op"),
    r = u.role,
    admin = r === "Administrator",
    operator = r === "Hydrant Operator";
  try {
    await db().begin(async (q) => {
      if (op === "Book tanker" || op === "Apply") {
        check(r === "Customer");
        const zone = num("zone");
        if (op === "Apply") {
          await q`insert into subsidies(customer,zone,reason) values(${u.id},${zone},${value("reason")})`;
          return;
        }
        const day = value("day"),
          volume = num("volume"),
          slot = value("slot"),
          phone = value("phone", 20);
        check(
          /^\d{4}-\d\d-\d\d$/.test(day) &&
            day >= today() &&
            slots.includes(slot) &&
            [1000, 2000, 3000].includes(volume),
          "Check your delivery date, slot and volume.",
        );
        check(
          /^\+?[\d -]{7,19}$/.test(phone) &&
            phone.replace(/\D/g, "").length >= 7,
          "Enter a valid phone number.",
        );
        const [b] =
          await q`insert into bookings(customer,zone,address,phone,volume,day,slot) values(${u.id},${zone},${value("address")},${phone},${volume},${day},${slot}) returning id`;
        const discount =
          await q`select id from subsidies where customer=${u.id} and zone=${zone} and status='Approved'`;
        await q`insert into bills(booking,amount) values(${b.id},${volume * (discount.length ? 1 : 2)})`;
        return;
      }
      if (op === "Add tanker" || op === "Add hydrant" || op === "Add staff") {
        check(admin);
        if (op === "Add tanker") {
          const capacity = num("capacity");
          check([1000, 2000, 3000].includes(capacity));
          await q`insert into tankers(plate,capacity) values(${value("plate", 20).toUpperCase()},${capacity})`;
        } else if (op === "Add hydrant") {
          await q`insert into hydrants(name,zone) values(${value("name", 60)},${num("zone")})`;
        } else {
          const role = value("role");
          check(roles.slice(2).includes(role));
          await q`insert into users(name,email,password,role,zone,hydrant) values(${value("name", 60)},${email()},${await bcrypt.hash(password(), 12)},${role},${role === "Zone Officer" ? num("zone") : null},${role === "Hydrant Operator" ? num("hydrant") : null})`;
        }
        return;
      }
      const id = num("id");
      if (op === "Toggle hydrant") {
        check(admin || (operator && id === u.hydrant));
        await q`update hydrants set available=not available where id=${id}`;
        return;
      }
      if (op === "Toggle staff" || op === "Toggle tanker") {
        check(admin);
        const staff = op === "Toggle staff";
        const resource = staff
          ? await q`select id from users where id=${id} and role in ('Driver','Zone Officer','Hydrant Operator') for update`
          : await q`select id from tankers where id=${id} for update`;
        check(resource.length);
        const active =
          await q`select id from bookings where ${staff ? q`driver` : q`tanker`}=${id} and status in ${q(busy)}`;
        check(!active.length, "Finish the assigned trip first.");
        if (staff) {
          await q`update users set active=not active where id=${id}`;
          await q`delete from sessions where account=${id}`;
        } else
          await q`update tankers set available=not available where id=${id}`;
        return;
      }
      if (op === "Grant" || op === "Reject") {
        check(admin || r === "Zone Officer");
        const rows =
          await q`update subsidies set status=${op === "Grant" ? "Approved" : "Rejected"} where id=${id} and status='Pending' and (${admin} or zone=${u.zone}) returning id`;
        check(rows.length);
        return;
      }
      const [b] = await q`select * from bookings where id=${id} for update`;
      check(b);
      if (op === "Mark paid" || op === "Mark unpaid") {
        check(
          admin && ["Delivered", "Confirmed", "Resolved"].includes(b.status),
        );
        await q`update bills set paid=${op === "Mark paid"} where booking=${id}`;
        return;
      }
      const owner = r === "Customer" && b.customer === u.id,
        driver = r === "Driver" && b.driver === u.id;
      const hydrant = operator && b.hydrant === u.hydrant;
      const rules: Record<string, [boolean, string[], string]> = {
        Approve: [admin, ["Pending"], "Approved"],
        Cancel: [admin || owner, ["Pending", "Approved"], "Cancelled"],
        Assign: [operator, ["Approved"], "Assigned"],
        Fill: [hydrant, ["Assigned"], "Filled"],
        Dispatch: [hydrant, ["Filled"], "Dispatched"],
        "Start trip": [driver, ["Dispatched"], "In transit"],
        Deliver: [driver, ["In transit"], "Delivered"],
        "Report failure": [driver, ["Dispatched", "In transit"], "Failed"],
        Confirm: [owner, ["Delivered"], "Confirmed"],
        Dispute: [owner, ["Delivered", "Failed"], "Disputed"],
        Resolve: [
          r === "Zone Officer" && b.zone === u.zone,
          ["Disputed"],
          "Resolved",
        ],
      };
      const rule = rules[op];
      check(rule?.[0] && rule[1].includes(b.status));
      if (op === "Assign" || op === "Fill") {
        const [h] =
          await q`select * from hydrants where id=${u.hydrant} and available and zone=${b.zone} for update`;
        check(h, "Hydrant unavailable or outside the booking zone.");
      }
      if (op === "Assign") {
        const t = num("tanker"),
          d = num("driver");
        check(
          (
            await q`select id from tankers where id=${t} and available and capacity>=${b.volume} for update`
          ).length,
        );
        check(
          (
            await q`select id from users where id=${d} and role='Driver' and active for update`
          ).length,
        );
        await q`update bookings set driver=${d},tanker=${t},hydrant=${u.hydrant} where id=${id}`;
      }
      if (op === "Dispute")
        await q`update bookings set dispute=${value("reason")} where id=${id}`;
      if (op === "Resolve")
        await q`update bookings set resolution=${value("reason")} where id=${id}`;
      if (op === "Report failure")
        await q`update bookings set failure=${value("reason")} where id=${id}`;
      if (op === "Cancel" || op === "Report failure")
        await q`update bills set amount=0 where booking=${id}`;
      await q`update bookings set status=${rule[2]} where id=${id}`;
    });
  } catch (e) {
    return error(e);
  }
  revalidatePath("/");
  return "";
}
