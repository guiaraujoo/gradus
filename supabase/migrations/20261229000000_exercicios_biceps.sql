-- =============================================================================
-- Gradus — novos exercícios do catálogo geral (bíceps)
--
-- As fotos ficam em supabase/fotos-catalogo/ e são enviadas pelo script
-- scripts/importar-fotos-catalogo.mjs. Seguro rodar mais de uma vez.
-- =============================================================================

with data (name, muscle_group, category, machine) as (
  values
    ('Rosca inversa com barra',           'Bíceps', 'livre', 'Barra livre'),
    ('Rosca martelo na polia com corda',  'Bíceps', 'cabo',  'Polia / Crossover'),
    ('Rosca bayesian',                    'Bíceps', 'cabo',  'Polia / Crossover'),
    ('Rosca no banco inclinado',          'Bíceps', 'livre', 'Halteres')
)
insert into public.exercises (name, muscle_group_id, category, machine_id)
select d.name, mg.id, d.category, m.id
from data d
join public.muscle_groups mg on mg.name = d.muscle_group
left join public.machines m on m.name = d.machine
on conflict do nothing;
