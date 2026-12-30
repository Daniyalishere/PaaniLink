import { db, viewer } from "../lib/db";
import { busy, today } from "../lib/shared";
import { Access, Dashboard } from "./ui";
export default async function Page() {
  const u = await viewer();
  if (!u) return <Access demo={process.env.DEMO_MODE === "true"} />;
  const q = db(),
    admin = u.role === "Administrator",
    op = u.role === "Hydrant Operator",
    customer = u.role === "Customer",
    officer = u.role === "Zone Officer";
  const scope = admin
    ? q`true`
    : customer
      ? q`b.customer=${u.id}`
      : officer
        ? q`b.zone=${u.zone}`
        : op
          ? q`(b.hydrant=${u.hydrant} or (b.status='Approved' and b.zone=(select zone from hydrants where id=${u.hydrant})))`
          : q`b.driver=${u.id}`;
  const [zones, bookings, subsidies, hydrants, tankers, staff] =
    await Promise.all([
      q`select * from zones order by id`,
      q`select b.id,b.zone,b.address,b.phone,b.volume,b.slot,b.status,b.failure,b.dispute,b.resolution,b.day::text as date,c.name as client,d.name as person,t.plate,h.name as source,${admin || customer ? q`i.amount,i.paid` : q`null as amount,null as paid`} from bookings b join users c on c.id=b.customer left join users d on d.id=b.driver left join tankers t on t.id=b.tanker left join hydrants h on h.id=b.hydrant left join bills i on i.booking=b.id where ${scope} order by b.id desc`,
      admin || officer || customer
        ? q`select s.*,c.name as client from subsidies s join users c on c.id=s.customer where ${admin ? q`true` : customer ? q`s.customer=${u.id}` : q`s.zone=${u.zone}`} order by s.id desc`
        : [],
      admin || op
        ? q`select * from hydrants where ${admin ? q`true` : q`id=${u.hydrant}`} order by id`
        : [],
      admin || op
        ? q`select t.*,exists(select 1 from bookings where tanker=t.id and status in ${q(busy)}) as busy from tankers t order by id`
        : [],
      admin || op
        ? q`select u.id,u.name,u.role,u.active,u.zone,u.hydrant,exists(select 1 from bookings where driver=u.id and status in ${q(busy)}) as busy from users u where ${admin ? q`role in ('Driver','Zone Officer','Hydrant Operator')` : q`role='Driver'`} order by id`
        : [],
    ]);
  return (
    <Dashboard
      data={JSON.parse(
        JSON.stringify({
          u,
          zones,
          bookings,
          subsidies,
          hydrants,
          tankers,
          staff,
          date: today(),
        }),
      )}
    />
  );
}
