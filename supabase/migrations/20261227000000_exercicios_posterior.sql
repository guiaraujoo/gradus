-- =============================================================================
-- Gradus — novos exercícios do catálogo geral (posterior de coxa)
--
-- As fotos ficam em supabase/fotos-catalogo/ e são enviadas pelo script
-- scripts/importar-fotos-catalogo.mjs. Seguro rodar mais de uma vez.
-- =============================================================================

with data (name, muscle_group, category, machine) as (
  values
    ('Mesa flexora unilateral',     'Posterior de coxa', 'maquina',       'Mesa / cadeira flexora'),
    ('Cadeira flexora unilateral',  'Posterior de coxa', 'maquina',       'Mesa / cadeira flexora'),
    ('Flexora em pé',               'Posterior de coxa', 'maquina',       null),
    ('Flexora em pé unilateral',    'Posterior de coxa', 'maquina',       null),
    ('Good morning',                'Posterior de coxa', 'livre',         'Barra livre'),
    ('Levantamento terra sumô',     'Posterior de coxa', 'livre',         'Barra livre'),
    ('Stiff unilateral',            'Posterior de coxa', 'livre',         'Halteres'),
    ('Nordic curl',                 'Posterior de coxa', 'peso_corporal', null)
)
insert into public.exercises (name, muscle_group_id, category, machine_id)
select d.name, mg.id, d.category, m.id
from data d
join public.muscle_groups mg on mg.name = d.muscle_group
left join public.machines m on m.name = d.machine
on conflict do nothing;
