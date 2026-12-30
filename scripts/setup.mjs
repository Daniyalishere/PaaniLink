import postgres from "postgres";
import { readFile } from "node:fs/promises";
import bcrypt from "bcryptjs";
if (!process.env.DATABASE_URL) throw Error("Set DATABASE_URL in .env.local");
const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1 });
try {
  await sql.begin(async (q) => {
    await q.unsafe(
      await readFile(new URL("./schema.sql", import.meta.url), "utf8"),
    );
    for (const z of ["Gulshan", "North Nazimabad", "Clifton"])
      await q`insert into zones(name) values(${z}) on conflict do nothing`;
    if (process.argv.includes("--admin")) {
      const [email, name] = process.argv.slice(3);
      const password = process.env.ADMIN_PASSWORD;
      if (
        !email ||
        !name ||
        !password ||
        password.length < 12 ||
        Buffer.byteLength(password) > 72
      )
        throw Error("Provide email, name and ADMIN_PASSWORD (12–72 bytes)");
      await q`insert into users(email,name,password,role) values(${email.toLowerCase()},${name},${await bcrypt.hash(password, 12)},'Administrator')`;
    }
    if (!process.argv.includes("--demo")) return;
    if (process.env.DEMO_MODE !== "true")
      throw Error("Set DEMO_MODE=true for sample data");
    if ((await q`select id from users limit 1`).length)
      throw Error("Demo requires an empty users table");
    const hash = await bcrypt.hash("Paani@2026", 12);
    const zones = await q`select * from zones order by id`;
    const ids = {};
    for (const [i, z] of zones.entries()) {
      const [h] =
        await q`insert into hydrants(name,zone) values(${z.name + " Hydrant"},${z.id}) returning id`;
      for (const [role, key, name] of [
        ["Zone Officer", "officer", "Sana Ali"],
        ["Hydrant Operator", "operator", "Bilal Shah"],
        ...(!i
          ? [
              ["Administrator", "admin", "Hira Ahmed"],
              ["Customer", "customer", "Ayesha Khan"],
              ["Driver", "driver", "Omar Raza"],
              ["Driver", "driver2", "Ali Abbas"],
            ]
          : []),
      ]) {
        const login = key + (i ? i + 1 : "");
        const [u] =
          await q`insert into users(name,email,password,role,zone,hydrant) values(${name},${login + "@paanilink.test"},${hash},${role},${role === "Zone Officer" ? z.id : null},${role === "Hydrant Operator" ? h.id : null}) returning id`;
        ids[login] = u.id;
      }
      if (!i) ids.h = h.id;
    }
    const [truck] =
      await q`insert into tankers(plate,capacity) values('KHI-4821',3000),('KHI-6290',2000),('KHI-1124',3000) returning id`;
    for (const [i, status] of [
      "Confirmed",
      "Cancelled",
      "Confirmed",
      "Delivered",
      "Approved",
      "Pending",
      "In transit",
    ].entries()) {
      const assigned = ["Confirmed", "Delivered", "In transit"].includes(
        status,
      );
      const v = [1000, 2000, 3000, 1000, 2000, 1000, 2000][i];
      const [b] =
        await q`insert into bookings(customer,zone,address,phone,volume,day,slot,status,tanker,driver,hydrant) values(${ids.customer},${zones[0].id},'House 14, Block 7, Gulshan-e-Iqbal','03001234567',${v},(now() at time zone 'Asia/Karachi')::date + ${[-24, -18, -10, -3, 1, 2, 0][i]}::int,'9 AM – 12 PM',${status},${assigned ? truck.id : null},${assigned ? ids.driver : null},${assigned ? ids.h : null}) returning id`;
      await q`insert into bills(booking,amount,paid) values(${b.id},${status === "Cancelled" ? 0 : v * 2},${status === "Confirmed"})`;
    }
    await q`insert into subsidies(customer,zone,reason) values(${ids.customer},${zones[0].id},'Household water assistance requested.')`;
  });
  console.log("Database ready");
} finally {
  await sql.end();
}
