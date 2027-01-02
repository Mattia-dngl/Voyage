-- Voyage: foto e PDF non passano più dal server (2 gennaio 2027). Toglie la tabella degli allegati e le sue funzioni. I codici e i programmi condivisi restano.
drop function if exists public.carica_allegato(text, text, text, int, int, text);
drop function if exists public.leggi_allegato(text, text, int);
drop function if exists public.tieni_allegati(text, text, text[]);
drop table if exists privato.allegati;
