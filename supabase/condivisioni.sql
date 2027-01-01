-- Voyage: condividere un programma con un codice
create schema if not exists privato;
revoke all on schema privato from public, anon, authenticated;
create table privato.condivisioni (
  codice text primary key check (codice ~ '^[A-HJ-NP-Z2-9]{8}$'),
  chiave bytea not null,
  contenuto jsonb not null check (pg_column_size(contenuto) < 300000),
  creato timestamptz not null default now(),
  aggiornato timestamptz not null default now(),
  scade timestamptz not null
);
alter table privato.condivisioni enable row level security;
revoke all on privato.condivisioni from public, anon, authenticated;
create index condivisioni_creato on privato.condivisioni (creato);
create index condivisioni_scade on privato.condivisioni (scade);

create function privato.scadenza(p_fine date) returns timestamptz language sql stable set search_path = '' as
$$ select least(greatest(now(), coalesce(p_fine, current_date)::timestamptz) + interval '60 days', now() + interval '2 years') $$;

create function privato.valido(p_chiave text, p_contenuto jsonb) returns void language plpgsql immutable set search_path = '' as $$
begin
  if p_chiave is null or length(p_chiave) not between 32 and 128 then raise exception 'chiave non valida'; end if;
  if p_contenuto is null or jsonb_typeof(p_contenuto) <> 'object' or length(p_contenuto::text) > 250000 then raise exception 'contenuto non valido'; end if;
end $$;
revoke all on all functions in schema privato from public, anon, authenticated;

create function public.condividi(p_chiave text, p_contenuto jsonb, p_fine date) returns text language plpgsql volatile security definer set search_path = '' as $$
declare c text; b bytea;
begin
  perform privato.valido(p_chiave, p_contenuto);
  delete from privato.condivisioni where scade < now();
  if (select count(*) from privato.condivisioni where creato > now() - interval '1 hour') >= 100 or (select count(*) from privato.condivisioni) >= 20000 then raise exception 'troppe condivisioni'; end if;
  for t in 1..5 loop
    b := extensions.gen_random_bytes(8); c := '';
    for i in 0..7 loop c := c || substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', (get_byte(b, i) & 31) + 1, 1); end loop;
    insert into privato.condivisioni (codice, chiave, contenuto, scade) values (c, sha256(convert_to(p_chiave, 'UTF8')), p_contenuto, privato.scadenza(p_fine)) on conflict do nothing;
    if found then return c; end if;
  end loop;
  raise exception 'riprova';
end $$;

create function public.aggiorna_condivisione(p_codice text, p_chiave text, p_contenuto jsonb, p_fine date) returns boolean language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privato.valido(p_chiave, p_contenuto);
  update privato.condivisioni set contenuto = p_contenuto, aggiornato = now(), scade = privato.scadenza(p_fine) where codice = p_codice and chiave = sha256(convert_to(p_chiave, 'UTF8')) and scade > now();
  return found;
end $$;

create function public.leggi_condivisione(p_codice text) returns jsonb language sql stable security definer set search_path = '' as
$$ select jsonb_build_object('contenuto', contenuto, 'aggiornato', aggiornato) from privato.condivisioni where codice = p_codice and scade > now() $$;

create function public.chiudi_condivisione(p_codice text, p_chiave text) returns boolean language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from privato.condivisioni where codice = p_codice and chiave = sha256(convert_to(p_chiave, 'UTF8')); return found;
end $$;

revoke all on function public.condividi(text, jsonb, date), public.aggiorna_condivisione(text, text, jsonb, date), public.leggi_condivisione(text), public.chiudi_condivisione(text, text) from public, authenticated;
grant execute on function public.condividi(text, jsonb, date), public.aggiorna_condivisione(text, text, jsonb, date), public.leggi_condivisione(text), public.chiudi_condivisione(text, text) to anon;
