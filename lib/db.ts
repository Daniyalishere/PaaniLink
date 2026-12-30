import "server-only";
import postgres from "postgres";
import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
const cache = globalThis as typeof globalThis & { db?: postgres.Sql };
export function db() {
  if (!process.env.DATABASE_URL)
    throw Error("Configure DATABASE_URL in .env.local");
  return (cache.db ??= postgres(process.env.DATABASE_URL, {
    prepare: false,
    max: 4,
    idle_timeout: 15,
    connect_timeout: 12,
  }));
}
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
export async function viewer() {
  const token = (await cookies()).get("paani")?.value;
  if (!token) return null;
  const [user] =
    await db()`select u.id,u.role,u.name,u.email,u.zone,u.hydrant from users u join sessions s on s.account=u.id where s.token=${digest(token)} and s.expires>now() and u.active`;
  return user ?? null;
}
export async function session(id?: number) {
  const jar = await cookies(),
    old = jar.get("paani")?.value;
  if (old) await db()`delete from sessions where token=${digest(old)}`;
  if (!id) {
    jar.delete("paani");
    return;
  }
  const token = randomBytes(32).toString("hex");
  await db()`insert into sessions values(${digest(token)},${id},now()+interval '12 hours')`;
  jar.set("paani", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 43200,
  });
}
