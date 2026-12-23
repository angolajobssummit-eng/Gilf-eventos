-- GiLF Eventos — 003: moeda por evento (Kz, €, AED, US$), imagem de capa e lotes com datas (Early Bird).
alter table eventos add column if not exists moeda text not null default 'AOA';
alter table eventos drop constraint if exists eventos_moeda_chk;
alter table eventos add constraint eventos_moeda_chk check (moeda in ('AOA', 'EUR', 'AED', 'USD'));
alter table eventos add column if not exists imagem text not null default '';

create or replace view v_eventos as
  select e.id, e.grupo_id, e.titulo, e.descricao, e.inicio, e.fim, e.formato, e.local, e.endereco, e.cidade, e.preco, e.preco_texto,
         e.vagas, e.certificado, e.oficial, e.link, e.estado, e.criado_em,
         (select count(*) from inscricoes i where i.evento_id = e.id and i.estado = 'confirmado')::int as n_confirmados,
         e.bilhetes,
         coalesce((select jsonb_object_agg(x.t, x.n) from (select i.tipo_bilhete as t, count(*) as n from inscricoes i
                    where i.evento_id = e.id and i.estado = 'confirmado' group by 1) x), '{}'::jsonb) as vendidos,
         e.moeda, e.imagem
  from eventos e join grupos g on g.id = e.grupo_id
  where e.estado in ('publicado', 'cancelado') and g.estado = 'aprovado';

-- Lotes: cada tipo de bilhete pode ter "desde" e "ate" (datas AAAA-MM-DD, hora de Luanda). Fora do período não se vende.
create or replace function lote_aberto(b jsonb) returns boolean language sql stable as $$
  select (nullif(b->>'desde', '') is null or now() >= ((b->>'desde') || ' 00:00 Africa/Luanda')::timestamptz)
     and (nullif(b->>'ate', '') is null or now() < ((b->>'ate') || ' 00:00 Africa/Luanda')::timestamptz + interval '1 day')
$$;

-- comprar_bilhete: recusa lotes fora de prazo
create or replace function comprar_bilhete(p_evento text, p_tipo text default '', p_objectivo text default '', p_b2b boolean default true)
returns table (r_estado text, r_codigo text, r_valor int, r_pagamento text, r_tipo text, r_expira timestamptz)
language plpgsql security definer set search_path = public as $$
declare v_e eventos; v_ja inscricoes; v_tipo jsonb; v_nome text := ''; v_preco int; v_lot int; v_n int; v_conf int;
        v_est text; v_pag text; v_prazo int; v_exp timestamptz;
begin
  if auth.uid() is null then raise exception 'Precisa de entrar na sua conta.'; end if;
  select e.* into v_e from eventos e join grupos g on g.id = e.grupo_id
   where e.id = p_evento and e.estado = 'publicado' and g.estado = 'aprovado' for update of e;
  if not found then raise exception 'Evento indisponível.'; end if;
  if coalesce(v_e.fim, v_e.inicio) < now() then raise exception 'Este evento já terminou.'; end if;
  perform libertar_expiradas(p_evento);

  select * into v_ja from inscricoes where evento_id = p_evento and perfil_id = auth.uid();
  if found and v_ja.estado <> 'cancelado' then
    return query select v_ja.estado, v_ja.codigo, v_ja.valor, v_ja.pagamento, v_ja.tipo_bilhete, v_ja.expira_em; return;
  end if;

  if jsonb_array_length(coalesce(v_e.bilhetes, '[]'::jsonb)) > 0 then
    select b into v_tipo from jsonb_array_elements(v_e.bilhetes) b where b->>'id' = p_tipo limit 1;
    if v_tipo is null then raise exception 'Escolha um tipo de bilhete.'; end if;
    if not lote_aberto(v_tipo) then raise exception 'O lote «%» não está à venda nesta data. Escolha o lote em vigor.', v_tipo->>'nome'; end if;
    v_nome := coalesce(v_tipo->>'nome', '');
    v_preco := nullif(v_tipo->>'preco', '')::int;
    v_lot := nullif(v_tipo->>'lotacao', '')::int;
    if v_lot is not null then
      select count(*) into v_n from inscricoes where evento_id = p_evento and estado = 'confirmado' and tipo_bilhete = v_nome;
      if v_n >= v_lot then raise exception 'O bilhete «%» está esgotado.', v_nome; end if;
    end if;
  else
    v_preco := v_e.preco;
  end if;

  select count(*) into v_conf from inscricoes where evento_id = p_evento and estado = 'confirmado';
  v_est := case when v_conf >= v_e.vagas then 'espera' else 'confirmado' end;
  v_pag := case when v_preco = 0 then 'gratis' else 'pendente' end;   -- preço > 0 ou "sob consulta"
  select coalesce((valor->>'prazo_horas')::int, 48) into v_prazo from definicoes where chave = 'pagamento';
  v_exp := case when v_pag = 'pendente' and coalesce(v_preco, 0) > 0 and v_est = 'confirmado' then now() + make_interval(hours => coalesce(v_prazo, 48)) else null end;

  insert into inscricoes (evento_id, perfil_id, codigo, estado, objectivo, quer_b2b, tipo_bilhete, valor, pagamento, metodo, pago_em, expira_em)
  values (p_evento, auth.uid(), 'GE-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)), v_est,
          coalesce(p_objectivo, ''), coalesce(p_b2b, true), v_nome, coalesce(v_preco, 0), v_pag, '', null, v_exp)
  on conflict (evento_id, perfil_id) do update
    set estado = excluded.estado, objectivo = excluded.objectivo, quer_b2b = excluded.quer_b2b, criado_em = now(), check_in_em = null,
        tipo_bilhete = excluded.tipo_bilhete, valor = excluded.valor, pagamento = excluded.pagamento, metodo = '', pago_em = null, expira_em = excluded.expira_em
    where inscricoes.estado = 'cancelado';
  insert into grupo_membros (grupo_id, perfil_id) values (v_e.grupo_id, auth.uid()) on conflict do nothing;
  return query select i.estado, i.codigo, i.valor, i.pagamento, i.tipo_bilhete, i.expira_em from inscricoes i where i.evento_id = p_evento and i.perfil_id = auth.uid();
end $$;


notify pgrst, 'reload schema';
