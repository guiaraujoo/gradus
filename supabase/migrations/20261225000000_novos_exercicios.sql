-- =============================================================================
-- Gradus — novos exercícios do catálogo geral (glúteos e panturrilha)
--
-- As fotos ficam em supabase/fotos-catalogo/ e são enviadas pelo script
-- scripts/importar-fotos-catalogo.mjs. Seguro rodar mais de uma vez.
-- =============================================================================

with data (name, muscle_group, category, machine) as (
  values
    ('Glúteo no cabo (extensão de quadril)', 'Glúteos',     'cabo',          'Polia / Crossover'),
    ('Coice com caneleira',                  'Glúteos',     'livre',         null),
    ('Elevação pélvica unilateral',          'Glúteos',     'peso_corporal', 'Banco reto / inclinado'),
    ('Glute bridge',                         'Glúteos',     'peso_corporal', null),
    ('Abdução de quadril na polia',          'Glúteos',     'cabo',          'Polia / Crossover'),
    ('Agachamento sumô',                     'Glúteos',     'livre',         'Halteres'),
    ('Passada reversa',                      'Glúteos',     'livre',         'Halteres'),
    ('Extensão de quadril na máquina',       'Glúteos',     'maquina',       null),
    ('Panturrilha no Hack',                  'Panturrilha', 'maquina',       'Hack')
)
insert into public.exercises (name, muscle_group_id, category, machine_id)
select d.name, mg.id, d.category, m.id
from data d
join public.muscle_groups mg on mg.name = d.muscle_group
left join public.machines m on m.name = d.machine
on conflict do nothing;
