-- Aggregate only. The random key cannot be used to join groups or identify accounts.
create unlogged table gallery_internal.presence (
  browser uuid primary key,
  zone text not null check (zone in ('web','walk','patio')),
  seen timestamptz not null
);
alter table gallery_internal.presence enable row level security;
revoke all on gallery_internal.presence from public, anon, authenticated;

create function public.gallery_pulse(visitor uuid, area text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare stamp timestamptz := now();
begin
  if visitor is null or area is null or area not in ('web','walk','patio') then
    raise exception 'Invalid presence';
  end if;
  perform pg_advisory_xact_lock(31941,813);
  delete from gallery_internal.presence where seen <= stamp - interval '90 seconds';
  -- Bound anonymous writes even when callers rotate keys.
  if (select count(*) from gallery_internal.presence) < 4096 then
    insert into gallery_internal.presence as p(browser,zone,seen) values(visitor,area,stamp)
    on conflict (browser) do update set zone=excluded.zone,seen=excluded.seen
    where p.seen < stamp - interval '12 seconds' or p.zone <> area;
  else
    update gallery_internal.presence set zone=area,seen=stamp where browser=visitor;
  end if;
  return (select jsonb_build_array(count(*) filter(where zone='web'),
    count(*) filter(where zone='walk'), count(*) filter(where zone='patio'))
    from gallery_internal.presence);
end $$;
revoke all on function public.gallery_pulse(uuid,text) from public;
grant execute on function public.gallery_pulse(uuid,text) to anon,authenticated;

-- Keep the first four tuple fields compatible with already open clients.
create or replace function public.gallery_updates(lease uuid,px real,pz real,angle real,since_id bigint default 0,known text default '') returns jsonb
language plpgsql security definer set search_path='' as $$
declare v gallery_internal.visits; peers jsonb; revision text; messages jsonb; result jsonb:='{}';
begin
 select * into v from gallery_internal.visits where ticket=lease and actor is not distinct from auth.uid() and expires_at>now();
 if not found then return null;end if;
 if px between -8 and 8 and pz between -9 and 9 and angle between -10000 and 10000 then
  if (v.x,v.z,v.yaw) is distinct from (px,pz,angle) or v.expires_at<now()+interval '55 seconds' then
   update gallery_internal.visits set x=px,z=pz,yaw=angle,expires_at=now()+interval '100 seconds' where ticket=lease;
  end if;
 end if;
 select coalesce(jsonb_agg(jsonb_build_array(peer,x,z,yaw,nick) order by peer),'[]') into peers from gallery_internal.visits where room=v.room and instance=v.instance and ticket<>lease and expires_at>now();
 revision:=md5(peers::text);
 if revision is distinct from known then result:=jsonb_build_object('r',revision,'p',peers);end if;
 select jsonb_agg(to_jsonb(m) order by id) into messages from (select id,nick,body,created_at from gallery_internal.chat where room=v.room and instance=v.instance and id>greatest(since_id,0) and created_at>now()-interval '15 minutes' order by id desc limit 40) m;
 if messages is not null then result:=result||jsonb_build_object('m',messages);end if;
 return result;
end $$;
revoke all on function public.gallery_updates(uuid,real,real,real,bigint,text) from public;
grant execute on function public.gallery_updates(uuid,real,real,real,bigint,text) to anon,authenticated;
