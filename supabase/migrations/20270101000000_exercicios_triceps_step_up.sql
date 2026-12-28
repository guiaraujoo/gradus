-- =============================================================================
-- Gradus — novos exercícios do catálogo geral (tríceps e glúteos)
--
-- As fotos ficam em supabase/fotos-catalogo/ e são enviadas pelo script
-- scripts/importar-fotos-catalogo.mjs. Seguro rodar mais de uma vez.
-- =============================================================================

with data (name, muscle_group, category) as (
  values
    ('Tríceps na máquina sentado',     'Tríceps', 'maquina'),
    ('Step-up na máquina unilateral',  'Glúteos', 'maquina')
)
insert into public.exercises (name, muscle_group_id, category)
select d.name, mg.id, d.category
from data d
join public.muscle_groups mg on mg.name = d.muscle_group
on conflict do nothing;
