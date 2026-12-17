create table if not exists member(
 id serial primary key, name text not null, email text unique not null, hash text not null, admin boolean default false);
create table if not exists item(
 id serial primary key, kind text not null, car int references item, title text not null,
 details text not null, price numeric(10,2) default 0, stock int default 0 check(stock>=0),
 source text default '', evidence text default '', live boolean default false,
 author int references member, parent int references item, media text, image text default '',
 created timestamptz default now());
create table if not exists booking(
 id serial primary key, buyer int references member, part int references item,
 qty int check(qty>0), total numeric(12,2), address text, status text default 'Confirmed', created timestamptz default now());
create table if not exists cart(buyer int references member, part int references item, qty int check(qty between 1 and 99), primary key(buyer,part));

alter table item add column if not exists make text,
    add column if not exists model text,
    add column if not exists variant text,
    add column if not exists model_year integer;

alter table item add column if not exists specs text not null default '{}' check(jsonb_typeof(specs::jsonb)='object');

create table if not exists fitment(
 part int references item on delete cascade,
 vehicle int references item,
 primary key(part,vehicle)
);
insert into fitment select id,car from item where kind='Part' and live on conflict do nothing;

create table if not exists photo(
 id serial primary key,
 item_id integer not null references item on delete cascade,
 position integer not null check(position between 0 and 9),
 file_key uuid not null unique
);
create index if not exists photo_by_item on photo(item_id,position);
