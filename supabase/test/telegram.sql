-- Pruebas de supabase/telegram.sql. Todo dentro de una transacción que se deshace al final.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values ('cccccccc-0000-0000-0000-000000000001', 'tg@test.com'), ('cccccccc-0000-0000-0000-000000000009', 'tgadmin@test.com');
insert into platform_admins values ('cccccccc-0000-0000-0000-000000000009');
set local role authenticated;
set local request.jwt.claim.sub = 'cccccccc-0000-0000-0000-000000000001';
select create_business('Tele', 'tele-test', 'barberia', '+53 5 555 1234', 'Calle 1', '#0ea5e9', '[{"name":"Corte","price":500,"duration_min":30}]', '[]');
reset role;
update businesses set timezone = 'America/Havana' where slug = 'tele-test';
-- Cita a las 10:00 de La Habana (15:00 UTC en invierno) de un día de enero lejano
insert into appointments (business_id, token, starts_at, ends_at, customer_name, customer_phone, total, status, source, lane)
select b.id, 'tgtoken' || n || '-0000000000', timestamptz '2099-01-10 15:00Z' + n * interval '1 day', timestamptz '2099-01-10 15:30Z' + n * interval '1 day',
  'Ana', case when n = 3 then '5355550000' else '5355551111' end, 500, 'confirmada', 'web', 0
from businesses b, generate_series(0, 3) n where b.slug = 'tele-test';

create function pg_temp.a(n int) returns uuid language sql as $$ select id from public.appointments where token = 'tgtoken' || n || '-0000000000' $$;
create function pg_temp.due(ts timestamptz) returns int language sql as $$ select count(*)::int from public._telegram_due(ts) d where d = pg_temp.a(0) $$;

-- Sin bot no se enseña nada ni sale nada
do $$ begin assert telegram_booking('tgtoken0-0000000000') is null, 'sin bot, null'; end $$;
insert into telegram_links (appointment_id, chat_id, created_at) values (pg_temp.a(0), 777, '2099-01-01');
do $$ begin assert pg_temp.due('2099-01-09 23:05Z') = 0, 'sin bot no sale nada'; end $$;
insert into telegram_settings (bot_username) values ('CitoraBot');

do $$ begin
  assert telegram_booking('tgtoken0-0000000000') = '{"bot":"CitoraBot","linked":true}', 'ya activada';
  assert telegram_booking('no-existe') is null, 'cita que no existe';
  assert telegram_booking('tgtoken1-0000000000') ->> 'linked' = 'false', 'el teléfono solo no basta';
  assert telegram_booking('tgtoken1-0000000000', array['otro-enlace']) ->> 'linked' = 'false', 'ni un enlace inventado';
  assert telegram_booking('tgtoken3-0000000000', array['tgtoken0-0000000000']) ->> 'linked' = 'false', 'otro teléfono: no se hereda';
  assert telegram_booking('tgtoken1-0000000000', array['tgtoken0-0000000000']) ->> 'linked' = 'true', 'mismo móvil y teléfono: se activa sola';
  assert (select chat_id from telegram_links where appointment_id = pg_temp.a(1)) = 777, 'con el mismo chat';
  -- La víspera a las 18:00 de La Habana son las 23:00 UTC
  assert pg_temp.due('2099-01-09 22:30Z') = 0, 'a las 17:30 todavía no';
  assert pg_temp.due('2099-01-09 23:01Z') = 1, 'a las 18:01 sí';
  assert pg_temp.due('2099-01-10 01:01Z') = 1, 'a las 20:01 se reintenta';
  assert pg_temp.due('2099-01-10 02:01Z') = 0, 'a las 21:01 ya no';
  assert pg_temp.due('2099-01-08 23:01Z') = 0, 'dos días antes no';
  update telegram_links set created_at = '2099-01-09 23:30Z' where appointment_id = pg_temp.a(0);
  assert pg_temp.due('2099-01-10 00:01Z') = 0, 'si lo activó después de las 18:00, no se reintenta';
  update telegram_links set created_at = '2099-01-01', reminded_for = '2099-01-10 15:00Z' where appointment_id = pg_temp.a(0);
  assert pg_temp.due('2099-01-09 23:01Z') = 0, 'ya recordada';
  update telegram_links set reminded_for = '2099-01-05 15:00Z' where appointment_id = pg_temp.a(0);
  assert pg_temp.due('2099-01-09 23:01Z') = 1, 'si se cambió de día, vuelve a tocar';
  assert _telegram_claim(pg_temp.a(0)) = 777 and _telegram_claim(pg_temp.a(0)) is null, 'solo se puede mandar una vez';
  update telegram_links set reminded_for = null where appointment_id = pg_temp.a(0);
  update telegram_settings set enabled = false;
  assert pg_temp.due('2099-01-09 23:01Z') = 0 and telegram_booking('tgtoken0-0000000000') is null, 'en pausa';
  update telegram_settings set enabled = true;
  update appointments set status = 'cancelada' where id = pg_temp.a(0);
  assert pg_temp.due('2099-01-09 23:01Z') = 0, 'cancelada: no';
end $$;

-- Permisos: la web no ve los chats ni puede lanzar envíos; solo el administrador conecta y pausa
do $$
declare
  r text; q text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    foreach q in array array['select * from telegram_links', 'select * from telegram_settings', 'delete from telegram_links',
      'select _telegram_due()', 'select _telegram_claim(null)', 'select _send_telegram_reminders()', $q$select _telegram_call('{}')$q$, 'select admin_telegram_connect()',
      'select admin_telegram_status()', 'select admin_telegram_pause(true)'] loop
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
set local role anon;
do $$ begin assert telegram_booking('tgtoken1-0000000000') ->> 'linked' = 'true', 'el visitante sí ve la suya'; end $$;
reset role;
set local role authenticated;
set local request.jwt.claim.sub = 'cccccccc-0000-0000-0000-000000000009';
do $$ begin assert admin_telegram_status() ->> 'bot' = 'CitoraBot', 'el administrador ve el estado'; end $$;
do $$ begin
  perform admin_telegram_connect('../otra');
  raise exception 'SIN_ERROR';
exception when others then assert sqlerrm = 'NO_DISPONIBLE', 'dirección rara: ' || sqlerrm; end $$;
reset role;
-- Al borrar la cita, se borra su chat
delete from appointments where id = pg_temp.a(1);
do $$ begin assert (select count(*) from telegram_links where chat_id = 777) = 1, 'se borra con la cita'; end $$;
rollback;
\echo PRUEBAS DE TELEGRAM PASADAS
