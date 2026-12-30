create table if not exists zones(id serial primary key,name text unique not null);
create table if not exists hydrants(id serial primary key,name text unique not null,zone int references zones not null,available boolean not null default true);
create table if not exists users(
 id serial primary key,name text not null,email text unique not null,password text not null,
 role text not null check(role in ('Customer','Administrator','Zone Officer','Hydrant Operator','Driver')),
 zone int references zones,hydrant int references hydrants,active boolean not null default true
);
create table if not exists sessions(token text primary key,account int references users on delete cascade,expires timestamptz not null);
create table if not exists tankers(id serial primary key,plate text unique not null,capacity int not null check(capacity>0),available boolean not null default true);
create table if not exists bookings(
 id serial primary key,customer int references users not null,zone int references zones not null,
 address text not null,phone text not null,volume int not null check(volume in(1000,2000,3000)),
 day date not null,slot text not null,status text not null default 'Pending'
 check(status in ('Pending','Approved','Assigned','Filled','Dispatched','In transit','Delivered','Failed','Confirmed','Cancelled','Disputed','Resolved')),
 tanker int references tankers,driver int references users,hydrant int references hydrants,
 failure text, dispute text,resolution text, created timestamptz default now()
);
create index if not exists customer_history on bookings(customer,id desc);
create index if not exists zone_queue on bookings(zone,status);
create unique index if not exists busy_driver on bookings(driver) where status in ('Assigned','Filled','Dispatched','In transit');
create unique index if not exists busy_tanker on bookings(tanker) where status in ('Assigned','Filled','Dispatched','In transit');
create table if not exists subsidies(id serial primary key,customer int references users not null,zone int references zones not null,reason text not null,status text not null default 'Pending' check(status in ('Pending','Approved','Rejected')));
create unique index if not exists subsidy_per_zone on subsidies(customer,zone) where status <> 'Rejected';
create table if not exists bills(id serial primary key,booking int unique references bookings not null,amount integer not null check(amount>=0),paid boolean not null default false);
