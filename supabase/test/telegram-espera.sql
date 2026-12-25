-- Pruebas de supabase/telegram-espera.sql. Todo dentro de una transacción que se deshace al final.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values ('dddddddd-0000-0000-0000-000000000001', 'espera@test.com');
set local role authenticated;
set local request.jwt.claim.sub = 'dddddddd-0000-0000-0000-000000000001';
select create_business('Espera', 'espera-test', 'barberia', '+53 5 555 1234', 'Calle 1', '#0ea5e9', '[{"name":"Corte","price":500,"duration_min":30}]',
  (select jsonb_agg(jsonb_build_object('weekday', d, 'is_open', true, 'slots', jsonb_build_array('10:00', '11:00'))) from generate_series(0, 6) d));
reset role;
insert into telegram_settings (bot_username) values ('CitoraBot') on conflict (id) do update set enabled = true;
create temp table k as select b.id as biz, b.timezone as tz, (now() at time zone b.timezone)::date + 3 as day from businesses b where slug = 'espera-test';
create temp table j (n int, r jsonb);
grant all on k, j to anon;
-- Mediodía y madrugada de mañana, hora del negocio
create function pg_temp.at(h int) returns timestamptz language sql as $$ select ((day - 2) + make_interval(hours => h)) at time zone tz from k $$;
create function pg_temp.w(n int) returns uuid language sql as $$ select waitlist_id from public.waitlist_telegram where token = (select r ->> 'token' from j where j.n = w.n) $$;
create function pg_temp.due(h int) returns uuid[] language sql as $$ select coalesce(array_agg(d), '{}') from public._waitlist_due(pg_temp.at(h)) d $$;
-- El día está lleno
insert into appointments (business_id, token, starts_at, ends_at, customer_name, customer_phone, total, status, source, lane)
select biz, 'espcita' || h, (day + make_interval(hours => h)) at time zone tz, (day + make_interval(hours => h, mins => 30)) at time zone tz, 'X', '5350000000', 1, 'confirmada', 'web', 0
from k, unnest(array[10, 11]) h;

set local role anon;
insert into j select n, waitlist_join('espera-test', (select day from k), 'Cliente ' || n, '535555000' || n, null, 30) from generate_series(1, 3) n;
do $$ begin
  assert (select count(*) from j where r ->> 'bot' = 'CitoraBot' and r ->> 'token' like 'w%' and r ->> 'linked' = 'false') = 3, 'los tres reciben su enlace';
  assert waitlist_join('espera-test', (select day from k), 'Otra', '5355550001', null, 30) is null, 'teléfono ya apuntado: no se da el enlace a otro';
  assert waitlist_status('w-inventado') is null, 'enlace inventado';
end $$;
reset role;
update waitlist set created_at = now() + (right(customer_phone, 1) || ' seconds')::interval where business_id = (select biz from k);

do $$
declare
  c jsonb;
begin
  assert (select count(*) from waitlist where business_id = (select biz from k)) = 3, 'sin duplicados';
  update waitlist_telegram set chat_id = 900 where waitlist_id in (pg_temp.w(1), pg_temp.w(2));
  assert pg_temp.due(12) = '{}', 'lleno: nadie';
  update appointments set status = 'cancelada' where token = 'espcita10';
  assert pg_temp.due(3) = '{}', 'de madrugada no';
  assert pg_temp.due(12) = array[pg_temp.w(1)], 'un hueco: solo el primero';
  c := _waitlist_claim(pg_temp.w(1));
  assert c = '{"chat": 900, "slots": ["10:00"]}', 'aviso: ' || c::text;
  assert _waitlist_claim(pg_temp.w(1)) is null, 'solo una vez';
  assert (select status from waitlist where id = pg_temp.w(1)) = 'avisado', 'el dueño lo ve avisado';
  update waitlist_telegram set notified_at = pg_temp.at(12) - interval '5 minutes' where waitlist_id = pg_temp.w(1);
  assert pg_temp.due(12) = '{}', 'el hueco es del primero durante 15 minutos';
  update waitlist_telegram set notified_at = pg_temp.at(12) - interval '16 minutes' where waitlist_id = pg_temp.w(1);
  assert pg_temp.due(12) = array[pg_temp.w(2)], 'luego, el siguiente';
  perform _waitlist_unclaim(pg_temp.w(1));
  assert (select status from waitlist where id = pg_temp.w(1)) = 'esperando', 'si falla el envío, vuelve a esperar';
  update appointments set status = 'cancelada' where token = 'espcita11';
  assert pg_temp.due(12) = array[pg_temp.w(1), pg_temp.w(2)], 'dos huecos: dos avisos; el tercero no activó Telegram';
  update waitlist_telegram set duration_min = 90 where waitlist_id = pg_temp.w(1);
  update appointments set status = 'confirmada' where token = 'espcita11';
  assert pg_temp.due(12) = array[pg_temp.w(2)], 'si lo que quería no cabe, pasa al siguiente';
  update waitlist set status = 'descartado' where id = pg_temp.w(2);
  assert pg_temp.due(12) = '{}', 'quitado por el dueño: no';
  update waitlist_telegram set duration_min = 30 where waitlist_id = pg_temp.w(1);
  update appointments set status = 'confirmada' where token = 'espcita10';
  assert _waitlist_claim(pg_temp.w(1)) is null and (select status from waitlist where id = pg_temp.w(1)) = 'esperando', 'si ya lo cogieron, no se avisa';
  update appointments set status = 'cancelada' where token = 'espcita10';
  update telegram_settings set enabled = false;
  assert pg_temp.due(12) = '{}', 'en pausa';
end $$;

do $$
declare
  r text; q text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    foreach q in array array['select * from waitlist_telegram', 'select _waitlist_due()', 'select _waitlist_free(null)', 'select _waitlist_claim(null)',
      'select _waitlist_unclaim(null)', 'select _send_waitlist_telegram()'] loop
      begin
        execute format('set local role %I', r);
        execute q;
        raise exception 'SIN_ERROR';
      exception when others then
        assert sqlerrm <> 'SIN_ERROR', r || ' puede hacer: ' || q;
      end;
      reset role;
    end loop;
  end loop;
end $$;
rollback;
\echo PRUEBAS DE LISTA DE ESPERA PASADAS
