-- Recordatorios automáticos por Telegram para los clientes (gratis, también en Cuba).
--
-- SOLO AÑADE: dos tablas nuevas, sus funciones y una tarea programada. No cambia ni borra ninguna tabla,
-- columna, función ni dato que ya existiera: de las citas y los negocios solo lee. Se puede aplicar las
-- veces que haga falta. Va aparte de schema.sql, y después de él (ver .github/workflows/deploy-db.yml).
--
-- Cómo funciona: en la página de su cita, el cliente toca «Recordármela por Telegram», se abre el bot y pulsa
-- Iniciar. El bot (supabase/functions/telegram) apunta su chat para esa cita y le escribe el día antes a las
-- 18:00 del negocio. En sus próximas citas desde el mismo móvil se activa solo (ver telegram_booking).
-- No se ve nada en la web hasta que conectes el bot en /admin → Ajustes → Técnico.
--
-- Para quitarlo del todo, sin afectar a nada más:
--   select cron.unschedule('citora-telegram');
--   drop function if exists public.telegram_booking(text, text[]), public._telegram_due(timestamptz), public._telegram_claim(uuid),
--     public._send_telegram_reminders(), public._telegram_call(jsonb, text), public.admin_telegram_status(),
--     public.admin_telegram_connect(text), public.admin_telegram_pause(boolean);
--   drop table if exists public.telegram_links, public.telegram_settings;

-- El bot conectado (una sola fila). La clave del bot NO se guarda aquí: es un secreto de la función
create table if not exists public.telegram_settings (
  id int primary key default 1 check (id = 1),
  bot_username text not null,
  -- Cómo termina la dirección de la función en Supabase (a veces le pone una al azar, ej. swift-worker)
  function_name text not null default 'telegram' check (function_name ~ '^[A-Za-z0-9_-]{1,60}$'),
  enabled boolean not null default true,
  connected_at timestamptz not null default now()
);
alter table public.telegram_settings enable row level security;

-- Qué chat de Telegram quiere el recordatorio de cada cita
create table if not exists public.telegram_links (
  appointment_id uuid primary key references public.appointments(id) on delete cascade,
  chat_id bigint not null,
  -- Hora de la cita que ya se recordó: si la cita se cambia de día, vuelve a tocar recordatorio
  reminded_for timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists telegram_links_chat_idx on public.telegram_links (chat_id);
alter table public.telegram_links enable row level security;

-- Sin políticas y sin permisos para la web: solo por las funciones de abajo y la del bot (clave de servicio)
revoke all on public.telegram_settings, public.telegram_links from anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant select, insert, update, delete on public.telegram_settings, public.telegram_links to service_role;
  end if;
end $$;

-- Para la página de la cita: qué bot hay y si esta cita ya tiene recordatorio. null = no hay bot, no se
-- enseña nada. p_known: otras citas guardadas en este móvil. Si una del mismo teléfono ya tiene Telegram,
-- esta se activa sola. No basta con el teléfono (no está verificado: cualquiera podría escribir el de otra
-- persona y enterarse de sus citas); hace falta tener también el enlace privado de aquella cita.
create or replace function public.telegram_booking(p_token text, p_known text[] default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  a record;
  v_bot text;
  v_chat bigint;
begin
  select bot_username into v_bot from telegram_settings where id = 1 and enabled;
  if v_bot is null then return null; end if;
  select id, customer_phone, status, starts_at into a from appointments where token = p_token;
  if not found then return null; end if;

  select chat_id into v_chat from telegram_links where appointment_id = a.id;
  if v_chat is null and a.customer_phone <> '' and a.status in ('pendiente', 'confirmada') and a.starts_at > now() then
    select l.chat_id into v_chat
    from appointments x join telegram_links l on l.appointment_id = x.id
    where x.token = any (p_known[1:30]) and x.customer_phone = a.customer_phone
    order by l.created_at desc limit 1;
    if v_chat is not null then
      insert into telegram_links (appointment_id, chat_id) values (a.id, v_chat) on conflict (appointment_id) do nothing;
    end if;
  end if;
  return jsonb_build_object('bot', v_bot, 'linked', v_chat is not null);
end;
$$;

-- Citas de mañana a las que les toca recordatorio ahora: a las 18:00 del negocio. Si a esa hora falló el
-- envío, se reintenta a las 19:00 y a las 20:00 (solo a quien ya lo tenía activado a las 18:00).
create or replace function public._telegram_due(p_now timestamptz default now())
returns setof uuid language sql stable security definer set search_path = public as $$
  select a.id
  from telegram_links l
  join appointments a on a.id = l.appointment_id
  join businesses b on b.id = a.business_id
  cross join lateral (select p_now at time zone b.timezone as here) h
  where exists (select 1 from telegram_settings where id = 1 and enabled)
    and a.starts_at > p_now and a.starts_at < p_now + interval '2 days'
    and a.status in ('pendiente', 'confirmada') and a.deposit_hold_until is null
    and l.reminded_for is distinct from a.starts_at
    and (a.starts_at at time zone b.timezone)::date = h.here::date + 1
    and (extract(hour from h.here) = 18
         or (extract(hour from h.here) in (19, 20)
             and l.created_at at time zone b.timezone < h.here::date + time '18:00'))
  order by a.starts_at;
$$;

-- La función del bot pide permiso antes de cada envío: marca la cita como recordada y devuelve a qué chat
-- escribir, o null si ya estaba. Así dos llamadas a la vez nunca mandan el mismo recordatorio dos veces.
create or replace function public._telegram_claim(p_appointment uuid)
returns bigint language sql volatile security definer set search_path = public as $$
  update telegram_links l set reminded_for = a.starts_at
  from appointments a
  where l.appointment_id = p_appointment and a.id = l.appointment_id and l.reminded_for is distinct from a.starts_at
  returning l.chat_id;
$$;

-- Llama a la función del bot. Está en el mismo proyecto que la de los avisos push y usa su misma clave:
-- no hay nada nuevo que configurar. Nunca lanza error. false = los avisos push no están configurados
create or replace function public._telegram_call(p_body jsonb, p_function text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_url text;
  v_secret text;
begin
  select replace(push_function_url, '/notify-push', '/' || coalesce(p_function, (select function_name from telegram_settings where id = 1), 'telegram')),
    push_shared_secret into v_url, v_secret
  from platform_settings where id = 1 and push_function_url like '%/notify-push';
  if v_url is null or coalesce(btrim(v_secret), '') = '' then return false; end if;
  perform net.http_post(
    url := v_url,
    body := p_body,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    timeout_milliseconds := 30000
  );
  return true;
exception when others then
  return false;
end;
$$;

-- Cada hora: manda los que tocan, de 40 en 40
create or replace function public._send_telegram_reminders()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_ids jsonb;
begin
  for v_ids in
    select jsonb_agg(id) from (select id, (row_number() over () - 1) / 40 as n from _telegram_due() as id) d group by n
  loop
    perform _telegram_call(jsonb_build_object('kind', 'remind', 'ids', v_ids));
  end loop;
end;
$$;

-- /admin → Ajustes → Técnico: conectar el bot, ver cómo va y pausarlo
create or replace function public.admin_telegram_status()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  return (select jsonb_build_object('bot', s.bot_username, 'function', s.function_name, 'enabled', s.enabled, 'connected_at', s.connected_at,
            'customers', (select count(distinct chat_id) from telegram_links),
            'reminded', (select count(*) from telegram_links where reminded_for is not null))
          from telegram_settings s where s.id = 1);
end;
$$;

create or replace function public.admin_telegram_connect(p_function text default 'telegram')
returns boolean language plpgsql volatile security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  if coalesce(p_function, '') !~ '^[A-Za-z0-9_-]{1,60}$' then raise exception 'NO_DISPONIBLE'; end if;
  return _telegram_call(jsonb_build_object('kind', 'setup', 'function', p_function), p_function);
end;
$$;

create or replace function public.admin_telegram_pause(p_paused boolean)
returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'NO_AUTORIZADO'; end if;
  update telegram_settings set enabled = not p_paused where id = 1;
end;
$$;

-- Permisos: solo lo justo
revoke execute on function public.telegram_booking(text, text[]), public._telegram_due(timestamptz), public._telegram_claim(uuid), public._send_telegram_reminders(),
  public._telegram_call(jsonb, text), public.admin_telegram_status(), public.admin_telegram_connect(text), public.admin_telegram_pause(boolean)
  from public, anon, authenticated;
grant execute on function public.telegram_booking(text, text[]) to anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public._telegram_claim(uuid) to service_role;
  end if;
end $$;
grant execute on function public.admin_telegram_status(), public.admin_telegram_connect(text), public.admin_telegram_pause(boolean) to authenticated;

-- Tarea programada, cada hora. Aparte de citora-recordatorios (avisos push y correo), que sigue igual
do $$
begin
  if exists (select 1 from cron.job where jobname = 'citora-telegram') then
    perform cron.unschedule('citora-telegram');
  end if;
  perform cron.schedule('citora-telegram', '1 * * * *', $cron$select public._send_telegram_reminders();$cron$);
exception when others then
  raise notice 'pg_cron no está disponible: los recordatorios por Telegram no saldrán solos (%)', sqlerrm;
end $$;
