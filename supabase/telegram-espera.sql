-- Lista de espera que avisa sola por Telegram. Se aplica después de schema.sql y telegram.sql.
--
-- SOLO AÑADE: una tabla nueva, sus funciones y una tarea programada. No cambia la estructura ni ninguna
-- función, regla o disparador que ya existiera. Lo único que escribe fuera de su tabla es lo mismo que hace
-- el dueño a mano: marca «avisado» en la lista de espera a quien el bot acaba de avisar (y al apuntarse, el
-- cliente entra en esa lista con la función de siempre, join_waitlist).
--
-- Cómo funciona: al apuntarse a un día lleno, el cliente toca «Avisarme por Telegram». Cada 5 minutos se mira
-- si ese día ya hay sitio para lo que quería (servicios, duración y persona), da igual por qué se liberó: una
-- cancelación, un cambio de hora o que el negocio abra más horas. Se avisa por orden de llegada, a tantas
-- personas como huecos haya; si a los 15 minutos el hueco sigue libre, a la siguiente. De 8:00 a 22:00.
--
-- Para quitarlo del todo, sin afectar a nada más:
--   select cron.unschedule('citora-espera-telegram');
--   drop function if exists public.waitlist_join(text, date, text, text, text, int, uuid[], uuid, text[]),
--     public.waitlist_status(text), public._waitlist_free(uuid), public._waitlist_due(timestamptz),
--     public._waitlist_claim(uuid), public._waitlist_unclaim(uuid), public._send_waitlist_telegram();
--   drop table if exists public.waitlist_telegram;

create table if not exists public.waitlist_telegram (
  waitlist_id uuid primary key references public.waitlist(id) on delete cascade,
  -- Enlace privado de este apunte: va en el botón que abre el bot
  token text not null unique default 'w' || replace(gen_random_uuid()::text, '-', ''),
  chat_id bigint, -- vacío hasta que pulsa Iniciar en Telegram
  -- Lo que quería reservar: se avisa solo si cabe
  duration_min int not null check (duration_min between 5 and 1440),
  service_ids uuid[],
  staff_id uuid,
  notified_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists waitlist_telegram_chat_idx on public.waitlist_telegram (chat_id);
alter table public.waitlist_telegram enable row level security;
-- Sin políticas y sin permisos para la web: solo por las funciones de abajo y la del bot (clave de servicio)
revoke all on public.waitlist_telegram from anon, authenticated;

-- El cliente se apunta (con join_waitlist, con sus mismas reglas) y recibe el enlace para activar Telegram.
-- Si ese teléfono ya estaba apuntado ese día, no se le da: el teléfono no está verificado y otra persona
-- podría quedarse con su aviso. p_known: citas guardadas en este móvil (ver telegram_booking).
create or replace function public.waitlist_join(p_slug text, p_date date, p_name text, p_phone text, p_note text default null,
                                                p_duration int default 60, p_services uuid[] default null, p_staff uuid default null,
                                                p_known text[] default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_business uuid;
  v_phone text := _clean_phone(p_phone);
  v_id uuid;
  v_token text;
begin
  select id into v_business from businesses where slug = lower(p_slug);
  if exists (select 1 from waitlist where business_id = v_business and day = p_date and customer_phone = v_phone and status = 'esperando') then
    return null;
  end if;
  perform join_waitlist(p_slug, p_date, p_name, p_phone, p_note);
  select id into v_id from waitlist
  where business_id = v_business and day = p_date and customer_phone = v_phone and status = 'esperando'
  order by created_at desc limit 1;
  if v_id is null then return null; end if;
  insert into waitlist_telegram (waitlist_id, chat_id, duration_min, service_ids, staff_id)
  values (v_id,
    (select l.chat_id from appointments x join telegram_links l on l.appointment_id = x.id
      where x.token = any (p_known[1:30]) and x.customer_phone = v_phone order by l.created_at desc limit 1),
    least(greatest(coalesce(p_duration, 60), 5), 1440), p_services[1:20], p_staff)
  on conflict (waitlist_id) do nothing
  returning token into v_token;
  return waitlist_status(v_token);
end;
$$;

-- Cómo va ese apunte. null = no existe o no hay bot conectado
create or replace function public.waitlist_status(p_token text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('bot', s.bot_username, 'token', w.token, 'linked', w.chat_id is not null)
  from waitlist_telegram w cross join telegram_settings s
  where w.token = p_token and s.id = 1 and s.enabled;
$$;

-- Horas libres ese día para lo que quería, con las mismas reglas que la web
create or replace function public._waitlist_free(p_id uuid)
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(g.slot order by g.slot), '{}')
  from waitlist_telegram t
  join waitlist w on w.id = t.waitlist_id
  join businesses b on b.id = w.business_id
  cross join lateral get_available_slots(b.slug, w.day, t.duration_min, t.staff_id, null, t.service_ids) g
  where t.waitlist_id = p_id and g.available;
$$;

-- A quién le toca aviso ahora
create or replace function public._waitlist_due(p_now timestamptz default now())
returns setof uuid language plpgsql stable security definer set search_path = public as $$
declare
  r record;
  v_key text := '';
  v_told int := 0; -- avisados hace poco (o en esta vuelta) para ese negocio y día: el hueco es primero suyo
begin
  if not exists (select 1 from telegram_settings where id = 1 and enabled) then return; end if;
  for r in
    select w.id, w.business_id, w.day
    from waitlist_telegram t
    join waitlist w on w.id = t.waitlist_id
    join businesses b on b.id = w.business_id
    where t.chat_id is not null and t.notified_at is null and w.status = 'esperando'
      and w.day >= (p_now at time zone b.timezone)::date
      and extract(hour from p_now at time zone b.timezone) between 8 and 21
      and plan_has(business_effective_plan(b.plan, b.trial_ends_at, b.paid_until), 'espera')
    order by w.business_id, w.day, w.created_at
  loop
    if v_key <> r.business_id::text || r.day::text then
      v_key := r.business_id::text || r.day::text;
      select count(*) into v_told from waitlist_telegram t join waitlist w on w.id = t.waitlist_id
      where w.business_id = r.business_id and w.day = r.day and t.notified_at > p_now - interval '15 minutes';
    end if;
    if cardinality(_waitlist_free(r.id)) > v_told then
      v_told := v_told + 1;
      return next r.id;
    end if;
  end loop;
end;
$$;

-- La función del bot pide permiso antes de cada aviso: vuelve a mirar que siga habiendo sitio, lo marca y
-- devuelve a qué chat escribir y qué horas hay. null = ya se avisó o ya no queda hueco
create or replace function public._waitlist_claim(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_free text[] := _waitlist_free(p_id);
  v_chat bigint;
begin
  if cardinality(v_free) = 0 then return null; end if;
  update waitlist_telegram set notified_at = now()
  where waitlist_id = p_id and notified_at is null and chat_id is not null
  returning chat_id into v_chat;
  if v_chat is null then return null; end if;
  update waitlist set status = 'avisado' where id = p_id and status = 'esperando';
  if not found then return null; end if;
  return jsonb_build_object('chat', v_chat, 'slots', to_jsonb(v_free));
end;
$$;

-- No se pudo enviar: vuelve a esperar (el bot lo reintenta, y el dueño lo sigue viendo sin avisar)
create or replace function public._waitlist_unclaim(p_id uuid)
returns void language sql volatile security definer set search_path = public as $$
  update waitlist_telegram set notified_at = null where waitlist_id = p_id;
  update waitlist set status = 'esperando' where id = p_id and status = 'avisado';
$$;

create or replace function public._send_waitlist_telegram()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_ids jsonb;
begin
  select jsonb_agg(id) into v_ids from (select id from _waitlist_due() as id limit 40) d;
  if v_ids is not null then perform _telegram_call(jsonb_build_object('kind', 'waitlist', 'ids', v_ids)); end if;
end;
$$;

-- Permisos: solo lo justo
revoke execute on function public.waitlist_join(text, date, text, text, text, int, uuid[], uuid, text[]), public.waitlist_status(text),
  public._waitlist_free(uuid), public._waitlist_due(timestamptz), public._waitlist_claim(uuid), public._waitlist_unclaim(uuid),
  public._send_waitlist_telegram()
  from public, anon, authenticated;
grant execute on function public.waitlist_join(text, date, text, text, text, int, uuid[], uuid, text[]), public.waitlist_status(text) to anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant select, insert, update, delete on public.waitlist_telegram to service_role;
    grant execute on function public._waitlist_claim(uuid), public._waitlist_unclaim(uuid) to service_role;
  end if;
end $$;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'citora-espera-telegram') then
    perform cron.unschedule('citora-espera-telegram');
  end if;
  perform cron.schedule('citora-espera-telegram', '*/5 * * * *', $cron$select public._send_waitlist_telegram();$cron$);
exception when others then
  raise notice 'pg_cron no está disponible: la lista de espera no avisará sola (%)', sqlerrm;
end $$;
