-- Voyage: foto e PDF dei biglietti visibili a chi ha il codice. Si esegue dopo condivisioni.sql; eseguirlo due volte non fa danni.
create table if not exists privato.allegati (
  codice text not null references privato.condivisioni (codice) on delete cascade,
  id text not null check (id ~ '^[a-z0-9]{6,40}$'),
  n int not null,
  parti int not null check (parti between 1 and 40),
  peso int not null,
  dati bytea not null,
  creato timestamptz not null default now(),
  primary key (codice, id, n),
  check (n >= 0 and n < parti)
);
alter table privato.allegati alter column dati set storage external;
alter table privato.allegati enable row level security;
revoke all on privato.allegati from public, anon, authenticated;
create index if not exists allegati_creato on privato.allegati (creato);

-- Ogni file arriva a pezzi. Solo chi ha creato il codice può caricare. Limiti: 20 MB a file, 60 MB a viaggio, 350 MB in tutto.
create or replace function public.carica_allegato(p_codice text, p_chiave text, p_id text, p_n int, p_parti int, p_dati text) returns text language plpgsql volatile security definer set search_path = '' as $$
declare d bytea;
begin
  perform 1 from privato.condivisioni where codice = p_codice and chiave = sha256(convert_to(p_chiave, 'UTF8')) and scade > now() for update;
  if not found then return 'no'; end if;
  if p_dati is null or length(p_dati) > 800000 then raise exception 'pezzo non valido'; end if;
  d := decode(p_dati, 'base64');
  delete from privato.allegati where codice = p_codice and id = p_id and (n = p_n or parti <> p_parti);
  if (select coalesce(sum(peso), 0) from privato.allegati where codice = p_codice) + length(d) > 62914560
    or (select coalesce(sum(peso), 0) from privato.allegati) + length(d) > 367001600
    or (select coalesce(sum(peso), 0) from privato.allegati where creato > now() - interval '1 hour') + length(d) > 157286400 then return 'pieno'; end if;
  insert into privato.allegati (codice, id, n, parti, peso, dati) values (p_codice, p_id, p_n, p_parti, length(d), d);
  return 'ok';
end $$;

create or replace function public.leggi_allegato(p_codice text, p_id text, p_n int) returns jsonb language sql stable security definer set search_path = '' as
$$ select jsonb_build_object('parti', a.parti, 'dati', encode(a.dati, 'base64')) from privato.allegati a join privato.condivisioni c using (codice) where a.codice = p_codice and a.id = p_id and a.n = p_n and c.scade > now() $$;

-- Toglie dal server i file che non servono più.
create or replace function public.tieni_allegati(p_codice text, p_chiave text, p_id text[]) returns boolean language plpgsql volatile security definer set search_path = '' as $$
begin
  perform 1 from privato.condivisioni where codice = p_codice and chiave = sha256(convert_to(p_chiave, 'UTF8'));
  if not found then return false; end if;
  delete from privato.allegati where codice = p_codice and not (id = any (coalesce(p_id, '{}')));
  return true;
end $$;

revoke all on function public.carica_allegato(text, text, text, int, int, text), public.leggi_allegato(text, text, int), public.tieni_allegati(text, text, text[]) from public, authenticated;
grant execute on function public.carica_allegato(text, text, text, int, int, text), public.leggi_allegato(text, text, int), public.tieni_allegati(text, text, text[]) to anon;
