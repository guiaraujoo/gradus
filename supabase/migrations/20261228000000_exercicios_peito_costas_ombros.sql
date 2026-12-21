-- =============================================================================
-- Gradus — novos exercícios do catálogo geral (peito, costas e ombros)
--
-- As fotos ficam em supabase/fotos-catalogo/ e são enviadas pelo script
-- scripts/importar-fotos-catalogo.mjs. Seguro rodar mais de uma vez.
-- =============================================================================

with data (name, muscle_group, category, machine) as (
  values
    ('Supino inclinado na máquina',           'Peito',  'maquina',       null),
    ('Supino reto na máquina',                'Peito',  'maquina',       null),
    ('Supino articulado',                     'Peito',  'maquina',       null),
    ('Supino declinado com halteres',         'Peito',  'livre',         'Halteres'),
    ('Crucifixo inclinado com halteres',      'Peito',  'livre',         'Halteres'),
    ('Crucifixo na polia alta',               'Peito',  'cabo',          'Polia / Crossover'),
    ('Crossover na polia alta',               'Peito',  'cabo',          'Polia / Crossover'),
    ('Flexão inclinada',                      'Peito',  'peso_corporal', null),
    ('Puxada frontal com pegada supinada',    'Costas', 'maquina',       'Pulley'),
    ('Puxada frontal com pegada neutra',      'Costas', 'maquina',       'Pulley'),
    ('Puxada unilateral na polia',            'Costas', 'cabo',          'Polia / Crossover'),
    ('Puxada articulada',                     'Costas', 'maquina',       null),
    ('Remada curvada com halteres',           'Costas', 'livre',         'Halteres'),
    ('Remada cavalinho com apoio no peito',   'Costas', 'livre',         'Halteres'),
    ('Remada máquina articulada',             'Costas', 'maquina',       null),
    ('Remada unilateral na polia',            'Costas', 'cabo',          'Polia / Crossover'),
    ('Remada alta na polia',                  'Costas', 'cabo',          'Polia / Crossover'),
    ('Pullover na polia',                     'Costas', 'cabo',          'Polia / Crossover'),
    ('Desenvolvimento Arnold',                'Ombros', 'livre',         'Halteres'),
    ('Desenvolvimento na máquina',            'Ombros', 'maquina',       null),
    ('Elevação lateral inclinada',            'Ombros', 'livre',         'Halteres'),
    ('Elevação lateral unilateral na polia',  'Ombros', 'cabo',          'Polia / Crossover'),
    ('Elevação frontal com anilha',           'Ombros', 'livre',         null),
    ('Elevação frontal na polia',             'Ombros', 'cabo',          'Polia / Crossover'),
    ('Crucifixo inverso na máquina',          'Ombros', 'maquina',       'Peck deck')
)
insert into public.exercises (name, muscle_group_id, category, machine_id)
select d.name, mg.id, d.category, m.id
from data d
join public.muscle_groups mg on mg.name = d.muscle_group
left join public.machines m on m.name = d.machine
on conflict do nothing;
