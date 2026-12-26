-- GiLF Eventos — 007: eventos patrocinados (aplicada no Supabase como ge_007_eventos_patrocinado).
alter table public.eventos add column if not exists patrocinado boolean not null default false;
-- v_eventos passa a incluir e.patrocinado (no fim). Preços dos planos em definicoes (chave 'planos': {destaque, bilheteira, pro}).
