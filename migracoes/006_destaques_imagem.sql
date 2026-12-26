-- GiLF Eventos — 006: fotografia nos Destaques (aplicada no Supabase como ge_006_destaques_imagem).
alter table public.destaques add column if not exists imagem text check (imagem is null or imagem ~ '^https://');
-- v_destaques passa a incluir a coluna imagem (no fim).
