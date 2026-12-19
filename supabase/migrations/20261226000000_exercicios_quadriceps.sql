-- =============================================================================
-- Gradus — novos exercícios do catálogo geral (quadríceps)
--
-- As fotos ficam em supabase/fotos-catalogo/ e são enviadas pelo script
-- scripts/importar-fotos-catalogo.mjs. Seguro rodar mais de uma vez.
-- =============================================================================

with data (name, muscle_group, category, machine) as (
  values
    ('Agachamento frontal',               'Quadríceps', 'livre',         'Barra livre'),
    ('Agachamento com calcanhar elevado', 'Quadríceps', 'livre',         'Barra livre'),
    ('Leg press horizontal',              'Quadríceps', 'maquina',       null),
    ('Leg press 90 graus',                'Quadríceps', 'maquina',       null),
    ('Leg press unilateral',              'Quadríceps', 'maquina',       'Leg press 45°'),
    ('Cadeira extensora unilateral',      'Quadríceps', 'maquina',       'Cadeira extensora'),
    ('Passada com halteres',              'Quadríceps', 'livre',         'Halteres'),
    ('Step-up (subida no banco)',         'Quadríceps', 'livre',         'Halteres'),
    ('Sissy squat',                       'Quadríceps', 'peso_corporal', null)
)
insert into public.exercises (name, muscle_group_id, category, machine_id)
select d.name, mg.id, d.category, m.id
from data d
join public.muscle_groups mg on mg.name = d.muscle_group
left join public.machines m on m.name = d.machine
on conflict do nothing;
