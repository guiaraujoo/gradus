-- =============================================================================
-- Gradus — dados iniciais do catálogo geral (F03)
-- Roda automaticamente no `supabase db reset` (ambiente local).
-- No projeto hospedado, rode uma vez pelo SQL Editor do Supabase.
-- É seguro rodar mais de uma vez (on conflict do nothing).
-- =============================================================================

insert into public.muscle_groups (name) values
  ('Peito'),
  ('Costas'),
  ('Ombros'),
  ('Bíceps'),
  ('Tríceps'),
  ('Antebraço'),
  ('Quadríceps'),
  ('Posterior de coxa'),
  ('Glúteos'),
  ('Panturrilha'),
  ('Abdômen'),
  ('Lombar'),
  ('Corpo inteiro')
on conflict (name) do nothing;

insert into public.machines (name, description) values
  ('Barra livre', 'Barra olímpica ou reta com anilhas'),
  ('Halteres', 'Pesos livres de mão'),
  ('Polia / Crossover', 'Estação de cabos com polias ajustáveis'),
  ('Smith', 'Barra guiada em trilho'),
  ('Leg press 45°', 'Leg press inclinado'),
  ('Cadeira extensora', null),
  ('Mesa / cadeira flexora', null),
  ('Pulley', 'Puxada alta'),
  ('Peck deck', 'Voador'),
  ('Banco reto / inclinado', null),
  ('Hack', 'Agachamento hack'),
  ('Cadeira abdutora / adutora', null)
on conflict (name) do nothing;

-- Exercícios do catálogo geral (owner_id = null)
with data (name, muscle_group, category, machine) as (
  values
    -- Peito
    ('Supino reto com barra',            'Peito',             'livre',         'Barra livre'),
    ('Supino inclinado com barra',       'Peito',             'livre',         'Barra livre'),
    ('Supino reto com halteres',         'Peito',             'livre',         'Halteres'),
    ('Supino inclinado com halteres',    'Peito',             'livre',         'Halteres'),
    ('Supino declinado',                 'Peito',             'livre',         'Barra livre'),
    ('Crucifixo com halteres',           'Peito',             'livre',         'Halteres'),
    ('Crossover',                        'Peito',             'cabo',          'Polia / Crossover'),
    ('Voador (peck deck)',               'Peito',             'maquina',       'Peck deck'),
    ('Flexão de braço',                  'Peito',             'peso_corporal', null),
    ('Supino inclinado na máquina',       'Peito',             'maquina',       null),
    ('Supino reto na máquina',            'Peito',             'maquina',       null),
    ('Supino articulado',                 'Peito',             'maquina',       null),
    ('Supino declinado com halteres',     'Peito',             'livre',         'Halteres'),
    ('Crucifixo inclinado com halteres',  'Peito',             'livre',         'Halteres'),
    ('Crucifixo na polia alta',           'Peito',             'cabo',          'Polia / Crossover'),
    ('Crossover na polia alta',           'Peito',             'cabo',          'Polia / Crossover'),
    ('Flexão inclinada',                  'Peito',             'peso_corporal', null),
    -- Costas
    ('Puxada frontal',                   'Costas',            'maquina',       'Pulley'),
    ('Puxada com triângulo',             'Costas',            'maquina',       'Pulley'),
    ('Barra fixa',                       'Costas',            'peso_corporal', null),
    ('Remada curvada com barra',         'Costas',            'livre',         'Barra livre'),
    ('Remada unilateral com halter',     'Costas',            'livre',         'Halteres'),
    ('Remada baixa',                     'Costas',            'cabo',          'Polia / Crossover'),
    ('Remada cavalinho',                 'Costas',            'livre',         'Barra livre'),
    ('Puxada frontal com pegada supinada', 'Costas',            'maquina',       'Pulley'),
    ('Puxada frontal com pegada neutra',  'Costas',            'maquina',       'Pulley'),
    ('Puxada unilateral na polia',        'Costas',            'cabo',          'Polia / Crossover'),
    ('Puxada articulada',                 'Costas',            'maquina',       null),
    ('Remada curvada com halteres',       'Costas',            'livre',         'Halteres'),
    ('Remada cavalinho com apoio no peito', 'Costas',            'livre',         'Halteres'),
    ('Remada máquina articulada',         'Costas',            'maquina',       null),
    ('Remada unilateral na polia',        'Costas',            'cabo',          'Polia / Crossover'),
    ('Remada alta na polia',              'Costas',            'cabo',          'Polia / Crossover'),
    ('Pullover na polia',                 'Costas',            'cabo',          'Polia / Crossover'),
    ('Pulldown com corda',               'Costas',            'cabo',          'Polia / Crossover'),
    -- Ombros
    ('Desenvolvimento com halteres',     'Ombros',            'livre',         'Halteres'),
    ('Desenvolvimento com barra',        'Ombros',            'livre',         'Barra livre'),
    ('Desenvolvimento no Smith',         'Ombros',            'maquina',       'Smith'),
    ('Elevação lateral',                 'Ombros',            'livre',         'Halteres'),
    ('Elevação lateral na polia',        'Ombros',            'cabo',          'Polia / Crossover'),
    ('Elevação frontal',                 'Ombros',            'livre',         'Halteres'),
    ('Crucifixo inverso',                'Ombros',            'livre',         'Halteres'),
    ('Desenvolvimento Arnold',            'Ombros',            'livre',         'Halteres'),
    ('Desenvolvimento na máquina',        'Ombros',            'maquina',       null),
    ('Elevação lateral inclinada',        'Ombros',            'livre',         'Halteres'),
    ('Elevação lateral unilateral na polia', 'Ombros',            'cabo',          'Polia / Crossover'),
    ('Elevação frontal com anilha',       'Ombros',            'livre',         null),
    ('Elevação frontal na polia',         'Ombros',            'cabo',          'Polia / Crossover'),
    ('Crucifixo inverso na máquina',      'Ombros',            'maquina',       'Peck deck'),
    ('Face pull',                        'Ombros',            'cabo',          'Polia / Crossover'),
    ('Encolhimento com halteres',        'Ombros',            'livre',         'Halteres'),
    -- Bíceps
    ('Rosca direta com barra',           'Bíceps',            'livre',         'Barra livre'),
    ('Rosca alternada com halteres',     'Bíceps',            'livre',         'Halteres'),
    ('Rosca martelo',                    'Bíceps',            'livre',         'Halteres'),
    ('Rosca Scott',                      'Bíceps',            'livre',         'Barra livre'),
    ('Rosca concentrada',                'Bíceps',            'livre',         'Halteres'),
    ('Rosca na polia',                   'Bíceps',            'cabo',          'Polia / Crossover'),
    ('Rosca inversa com barra',           'Bíceps',            'livre',         'Barra livre'),
    ('Rosca martelo na polia com corda',  'Bíceps',            'cabo',          'Polia / Crossover'),
    ('Rosca bayesian',                    'Bíceps',            'cabo',          'Polia / Crossover'),
    ('Rosca no banco inclinado',          'Bíceps',            'livre',         'Halteres'),
    -- Tríceps
    ('Tríceps na polia (barra)',         'Tríceps',           'cabo',          'Polia / Crossover'),
    ('Tríceps corda',                    'Tríceps',           'cabo',          'Polia / Crossover'),
    ('Tríceps testa',                    'Tríceps',           'livre',         'Barra livre'),
    ('Tríceps francês',                  'Tríceps',           'livre',         'Halteres'),
    ('Mergulho nas paralelas',           'Tríceps',           'peso_corporal', null),
    ('Supino fechado',                   'Tríceps',           'livre',         'Barra livre'),
    -- Antebraço
    ('Rosca de punho',                   'Antebraço',         'livre',         'Barra livre'),
    -- Quadríceps
    ('Agachamento livre',                'Quadríceps',        'livre',         'Barra livre'),
    ('Agachamento no Smith',             'Quadríceps',        'maquina',       'Smith'),
    ('Agachamento hack',                 'Quadríceps',        'maquina',       'Hack'),
    ('Leg press 45°',                    'Quadríceps',        'maquina',       'Leg press 45°'),
    ('Cadeira extensora',                'Quadríceps',        'maquina',       'Cadeira extensora'),
    ('Afundo',                           'Quadríceps',        'livre',         'Halteres'),
    ('Agachamento frontal',              'Quadríceps',        'livre',         'Barra livre'),
    ('Agachamento com calcanhar elevado', 'Quadríceps',       'livre',         'Barra livre'),
    ('Leg press horizontal',             'Quadríceps',        'maquina',       null),
    ('Leg press 90 graus',               'Quadríceps',        'maquina',       null),
    ('Leg press unilateral',             'Quadríceps',        'maquina',       'Leg press 45°'),
    ('Cadeira extensora unilateral',     'Quadríceps',        'maquina',       'Cadeira extensora'),
    ('Passada com halteres',             'Quadríceps',        'livre',         'Halteres'),
    ('Step-up (subida no banco)',        'Quadríceps',        'livre',         'Halteres'),
    ('Sissy squat',                      'Quadríceps',        'peso_corporal', null),
    ('Agachamento búlgaro',              'Quadríceps',        'livre',         'Halteres'),
    ('Agachamento goblet',               'Quadríceps',        'livre',         'Halteres'),
    -- Posterior de coxa
    ('Mesa flexora',                     'Posterior de coxa', 'maquina',       'Mesa / cadeira flexora'),
    ('Cadeira flexora',                  'Posterior de coxa', 'maquina',       'Mesa / cadeira flexora'),
    ('Stiff',                            'Posterior de coxa', 'livre',         'Barra livre'),
    ('Levantamento terra romeno',        'Posterior de coxa', 'livre',         'Barra livre'),
    ('Mesa flexora unilateral',           'Posterior de coxa', 'maquina',       'Mesa / cadeira flexora'),
    ('Cadeira flexora unilateral',        'Posterior de coxa', 'maquina',       'Mesa / cadeira flexora'),
    ('Flexora em pé',                     'Posterior de coxa', 'maquina',       null),
    ('Flexora em pé unilateral',          'Posterior de coxa', 'maquina',       null),
    ('Good morning',                      'Posterior de coxa', 'livre',         'Barra livre'),
    ('Levantamento terra sumô',           'Posterior de coxa', 'livre',         'Barra livre'),
    ('Stiff unilateral',                  'Posterior de coxa', 'livre',         'Halteres'),
    ('Nordic curl',                       'Posterior de coxa', 'peso_corporal', null),
    -- Glúteos
    ('Elevação pélvica',                 'Glúteos',           'livre',         'Barra livre'),
    ('Cadeira abdutora',                 'Glúteos',           'maquina',       'Cadeira abdutora / adutora'),
    ('Coice na polia',                   'Glúteos',           'cabo',          'Polia / Crossover'),
    ('Glúteo no cabo (extensão de quadril)', 'Glúteos',       'cabo',          'Polia / Crossover'),
    ('Coice com caneleira',              'Glúteos',           'livre',         null),
    ('Elevação pélvica unilateral',      'Glúteos',           'peso_corporal', 'Banco reto / inclinado'),
    ('Glute bridge',                     'Glúteos',           'peso_corporal', null),
    ('Abdução de quadril na polia',      'Glúteos',           'cabo',          'Polia / Crossover'),
    ('Agachamento sumô',                 'Glúteos',           'livre',         'Halteres'),
    ('Passada reversa',                  'Glúteos',           'livre',         'Halteres'),
    ('Extensão de quadril na máquina',   'Glúteos',           'maquina',       null),
    ('Cadeira adutora',                  'Quadríceps',        'maquina',       'Cadeira abdutora / adutora'),
    -- Panturrilha
    ('Panturrilha em pé',                'Panturrilha',       'maquina',       null),
    ('Panturrilha sentado',              'Panturrilha',       'maquina',       null),
    ('Panturrilha no leg press',         'Panturrilha',       'maquina',       'Leg press 45°'),
    ('Panturrilha no Hack',              'Panturrilha',       'maquina',       'Hack'),
    -- Abdômen e lombar
    ('Abdominal supra',                  'Abdômen',           'peso_corporal', null),
    ('Abdominal na polia',               'Abdômen',           'cabo',          'Polia / Crossover'),
    ('Elevação de pernas',               'Abdômen',           'peso_corporal', null),
    ('Prancha',                          'Abdômen',           'peso_corporal', null),
    ('Extensão lombar (banco romano)',   'Lombar',            'peso_corporal', null),
    -- Corpo inteiro
    ('Levantamento terra',               'Corpo inteiro',     'livre',         'Barra livre')
)
insert into public.exercises (name, muscle_group_id, category, machine_id)
select d.name, mg.id, d.category, m.id
from data d
join public.muscle_groups mg on mg.name = d.muscle_group
left join public.machines m on m.name = d.machine
on conflict do nothing;
