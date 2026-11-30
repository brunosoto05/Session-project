-- Datos de prueba para ver el sistema funcionando (se corre despues de init.sql).
-- Son datos inventados. Se puede correr mas de una vez sin error.

-- El archivo esta en UTF-8 (para que los acentos se guarden bien en Windows)
SET client_encoding = 'UTF8';

-- Opciones del menu y quien las ve
INSERT INTO option (subsystem_id, description)
SELECT s.id, o.description
FROM (VALUES
        ('security', 'Usuarios'),
        ('security', 'Perfiles'),
        ('security', 'Permisos'),
        ('security', 'Bitácora'),
        ('security', 'Sistema'),
        ('payroll', 'Empleados'),
        ('payroll', 'Cargos'),
        ('payroll', 'Tipos de concepto'),
        ('payroll', 'Conceptos'),
        ('payroll', 'Asignaciones'),
        ('payroll', 'Horas'),
        ('payroll', 'Nómina')
     ) AS o(subsystem, description)
JOIN subsystem s ON s.description = o.subsystem
ON CONFLICT (subsystem_id, description) DO NOTHING;

INSERT INTO permission_option (profile_id, option_id, value)
SELECT p.id, o.id, true
FROM profile p, option o
WHERE p.name = 'admin'
ON CONFLICT (profile_id, option_id) DO NOTHING;

-- Perfil del encargado de la nomina: solo el subsistema de nomina
INSERT INTO profile (name) VALUES ('nomina')
ON CONFLICT (name) DO NOTHING;

INSERT INTO permission_method (profile_id, method_id, value)
SELECT p.id, m.id, true
FROM profile p, method m
JOIN class c ON c.id = m.class_id
JOIN subsystem s ON s.id = c.subsystem_id
WHERE p.name = 'nomina' AND s.description = 'payroll'
ON CONFLICT (profile_id, method_id) DO NOTHING;

INSERT INTO permission_option (profile_id, option_id, value)
SELECT p.id, o.id, true
FROM profile p, option o
JOIN subsystem s ON s.id = o.subsystem_id
WHERE p.name = 'nomina' AND s.description = 'payroll'
ON CONFLICT (profile_id, option_id) DO NOTHING;

-- Usuario del encargado (clave: nomina123)
INSERT INTO person (document, first_name, last_name)
VALUES ('15887412', 'María', 'Rodríguez')
ON CONFLICT (document) DO NOTHING;

INSERT INTO "user" (person_id, username, email, password_hash)
SELECT id, 'mrodriguez', 'mrodriguez@prueba.local', '$2b$10$xKbxg03szHnEFxAvJZOSC.F0D1odoY.EuYX0POybhkLyW/nMXO1gO'
FROM person
WHERE document = '15887412'
ON CONFLICT (username) DO NOTHING;

INSERT INTO user_profile (user_id, profile_id)
SELECT u.id, p.id
FROM "user" u, profile p
WHERE u.username = 'mrodriguez' AND p.name = 'nomina'
ON CONFLICT DO NOTHING;

-- Perfil de consulta: solo ve la pantalla de nomina, con sus periodos y recibos.
-- Lo demas se le puede activar desde la pantalla Permisos
INSERT INTO profile (name) VALUES ('consulta')
ON CONFLICT (name) DO NOTHING;

INSERT INTO permission_method (profile_id, method_id, value)
SELECT p.id, m.id, true
FROM profile p, method m
JOIN class c ON c.id = m.class_id
JOIN subsystem s ON s.id = c.subsystem_id
WHERE p.name = 'consulta' AND s.description = 'payroll'
  AND (c.description, m.description) IN (('Period', 'list'), ('Payroll', 'list'), ('Payroll', 'detail'))
ON CONFLICT (profile_id, method_id) DO NOTHING;

INSERT INTO permission_option (profile_id, option_id, value)
SELECT p.id, o.id, true
FROM profile p, option o
JOIN subsystem s ON s.id = o.subsystem_id
WHERE p.name = 'consulta' AND s.description = 'payroll' AND o.description = 'Nómina'
ON CONFLICT (profile_id, option_id) DO NOTHING;

-- Otro tipo de persona, para que se vea que una persona puede tener varios
INSERT INTO person_type (description) VALUES ('Gerente')
ON CONFLICT (description) DO NOTHING;

-- Cargos
INSERT INTO position (description) VALUES
    ('Gerente'), ('Encargado de nómina'), ('Analista'), ('Asistente'), ('Operador')
ON CONFLICT (description) DO NOTHING;

-- Salarios de cada cargo (sueldo del periodo si es fijo, tarifa si es por hora).
-- El de Analista tuvo un aumento: el de 650 queda inactivo
INSERT INTO position_salary (position_id, pay_type, frequency, amount, valid_from, active)
SELECT po.id, s.pay_type, s.frequency, s.amount, s.valid_from::date, s.active
FROM (VALUES
        ('Gerente', 'fijo', 'mensual', 3100.00, '2026-01-01', true),
        ('Encargado de nómina', 'fijo', 'mensual', 2400.00, '2026-01-01', true),
        ('Analista', 'fijo', 'quincenal', 650.00, '2026-01-01', false),
        ('Analista', 'fijo', 'quincenal', 720.00, '2026-07-01', true),
        ('Asistente', 'fijo', 'quincenal', 610.00, '2026-01-01', true),
        ('Operador', 'hora', NULL, 6.50, '2026-01-01', true)
     ) AS s(position_name, pay_type, frequency, amount, valid_from, active)
JOIN position po ON po.description = s.position_name
WHERE NOT EXISTS (SELECT 1 FROM position_salary ps WHERE ps.position_id = po.id);

-- Empleados: cedula, nombres, apellidos, ingreso, frecuencia, cargo, tipo de pago
CREATE TEMP TABLE demo_employee (
    document VARCHAR(20), first_name VARCHAR(80), last_name VARCHAR(80),
    hire_date DATE, frequency VARCHAR(10), position_name VARCHAR(80), pay_type VARCHAR(5)
);

INSERT INTO demo_employee VALUES
    ('15887412', 'María', 'Rodríguez', '2019-03-01', 'mensual', 'Encargado de nómina', 'fijo'),
    ('18234567', 'José', 'Pérez', '2020-06-15', 'quincenal', 'Analista', 'fijo'),
    ('20456789', 'Ana', 'González', '2021-01-10', 'quincenal', 'Analista', 'fijo'),
    ('16789012', 'Luis', 'Martínez', '2018-09-03', 'quincenal', 'Analista', 'fijo'),
    ('22345678', 'Carmen', 'Hernández', '2022-02-14', 'quincenal', 'Asistente', 'fijo'),
    ('19876543', 'Pedro', 'López', '2020-11-23', 'quincenal', 'Asistente', 'fijo'),
    ('24567890', 'Daniela', 'Díaz', '2023-04-17', 'semanal', 'Operador', 'hora'),
    ('25678901', 'Andrés', 'Moreno', '2023-07-03', 'semanal', 'Operador', 'hora'),
    ('26789012', 'Gabriela', 'Rojas', '2024-01-08', 'semanal', 'Operador', 'hora'),
    ('27890123', 'Miguel', 'Castillo', '2024-05-20', 'semanal', 'Operador', 'hora'),
    ('14321987', 'Rosa', 'Medina', '2015-08-01', 'mensual', 'Gerente', 'fijo'),
    ('21987654', 'Carlos', 'Suárez', '2021-10-04', 'quincenal', 'Asistente', 'fijo');

INSERT INTO person (document, first_name, last_name)
SELECT document, first_name, last_name FROM demo_employee
ON CONFLICT (document) DO NOTHING;

INSERT INTO person_person_type (person_id, person_type_id, hire_date, frequency)
SELECT p.id, pt.id, d.hire_date, d.frequency
FROM demo_employee d
JOIN person p ON p.document = d.document
JOIN person_type pt ON pt.description = 'Empleado'
ON CONFLICT DO NOTHING;

-- Solo a quien nunca ha tenido cargo, para no cambiar lo que se asigno desde la pantalla
INSERT INTO person_position (person_id, position_id, pay_type)
SELECT p.id, po.id, d.pay_type
FROM demo_employee d
JOIN person p ON p.document = d.document
JOIN position po ON po.description = d.position_name
WHERE NOT EXISTS (SELECT 1 FROM person_position pp WHERE pp.person_id = p.id);

-- Rosa Medina tambien es gerente
INSERT INTO person_person_type (person_id, person_type_id)
SELECT p.id, pt.id
FROM person p, person_type pt
WHERE p.document = '14321987' AND pt.description = 'Gerente'
ON CONFLICT DO NOTHING;

-- Tipos de concepto (con su signo) y conceptos
INSERT INTO concept_type (description, sign) VALUES
    ('Sueldo', '+'), ('Bono', '+'), ('Descuento de ley', '-'),
    ('Descuento opcional', '-'), ('Préstamo', '-')
ON CONFLICT (description) DO NOTHING;

CREATE TEMP TABLE demo_concept (
    type_name VARCHAR(50), description VARCHAR(80), expression VARCHAR(200), applies_to_all BOOLEAN
);

INSERT INTO demo_concept VALUES
    ('Sueldo', 'Sueldo', 'salario', true),
    ('Bono', 'Bono de alimentación', 'horas * 100 / 40', true),
    ('Bono', 'Bono de productividad', 'monto', false),
    ('Descuento de ley', 'Seguro Social Obligatorio', 'salario * 0.04', true),
    ('Descuento de ley', 'Régimen Prestacional de Empleo', 'salario * 0.005', true),
    ('Descuento de ley', 'FAOV (vivienda)', 'salario * 0.01', true),
    ('Descuento opcional', 'Caja de ahorros', 'salario * 0.10', false),
    ('Préstamo', 'Préstamo personal', 'monto', false),
    ('Préstamo', 'Vale', 'monto', false);

INSERT INTO concept (concept_type_id, description, applies_to_all)
SELECT ct.id, d.description, d.applies_to_all
FROM demo_concept d
JOIN concept_type ct ON ct.description = d.type_name
ON CONFLICT (description) DO NOTHING;

INSERT INTO concept_formula (concept_id, expression)
SELECT c.id, d.expression
FROM demo_concept d
JOIN concept c ON c.description = d.description
WHERE NOT EXISTS (SELECT 1 FROM concept_formula f WHERE f.concept_id = c.id);

DROP TABLE demo_concept;

-- Periodos (la semana del 30 de noviembre queda sin horas, para cargarlas en la demostracion)
INSERT INTO period (frequency, start_date, end_date) VALUES
    ('quincenal', '2026-11-01', '2026-11-15'),
    ('quincenal', '2026-11-16', '2026-11-30'),
    ('semanal', '2026-11-16', '2026-11-22'),
    ('semanal', '2026-11-23', '2026-11-29'),
    ('semanal', '2026-11-30', '2026-12-06'),
    ('mensual', '2026-11-01', '2026-11-30')
ON CONFLICT (frequency, start_date) DO NOTHING;

-- Conceptos asignados: sin fecha son para siempre, con fecha solo en la quincena que
-- empieza ese dia. A Pedro se le descuentan 60 de su prestamo, pero esa quincena 100
INSERT INTO person_concept (person_id, concept_id, period_id, amount)
SELECT p.id, c.id, pe.id, a.amount
FROM (VALUES
        ('16789012', 'Bono de productividad', NULL, 80.00),
        ('20456789', 'Bono de productividad', NULL, 50.00),
        ('27890123', 'Bono de productividad', NULL, 25.00),
        ('18234567', 'Caja de ahorros', NULL, NULL),
        ('16789012', 'Caja de ahorros', NULL, NULL),
        ('14321987', 'Caja de ahorros', NULL, NULL),
        ('22345678', 'Caja de ahorros', NULL, NULL),
        ('19876543', 'Préstamo personal', NULL, 60.00),
        ('19876543', 'Préstamo personal', '2026-11-16', 100.00),
        ('25678901', 'Préstamo personal', NULL, 15.00),
        ('18234567', 'Vale', '2026-11-16', 40.00)
     ) AS a(document, concept, start_date, amount)
JOIN person p ON p.document = a.document
JOIN concept c ON c.description = a.concept
LEFT JOIN period pe ON pe.frequency = 'quincenal' AND pe.start_date = a.start_date::date
ON CONFLICT (person_id, concept_id, COALESCE(period_id, 0)) DO NOTHING;

-- Horas de la semana del 16 al 22 ya cargadas (como si se hubiera importado un archivo)
INSERT INTO hours_load (period_id, file_name, loaded_at)
SELECT id, 'horas-semana-2026-11-16.csv', '2026-11-23 08:30'
FROM period
WHERE frequency = 'semanal' AND start_date = '2026-11-16'
  AND NOT EXISTS (SELECT 1 FROM hours_load h WHERE h.file_name = 'horas-semana-2026-11-16.csv');

INSERT INTO worked_hours (person_id, period_id, hours, source, load_id)
SELECT p.id, h.period_id, w.hours, 'importado', h.id
FROM (VALUES
        ('24567890', 40.0),
        ('25678901', 38.5),
        ('26789012', 42.0),
        ('27890123', 36.0)
     ) AS w(document, hours)
JOIN person p ON p.document = w.document
JOIN hours_load h ON h.file_name = 'horas-semana-2026-11-16.csv'
ON CONFLICT (person_id, period_id) DO NOTHING;

-- Horas de los empleados con salario fijo (las usa el bono de alimentacion).
-- Carmen trabajo la mitad de las horas de sus quincenas
INSERT INTO worked_hours (person_id, period_id, hours, source)
SELECT p.id, pe.id,
       CASE WHEN d.frequency = 'mensual' THEN 160
            WHEN d.document = '22345678' THEN 40
            ELSE 80 END,
       'manual'
FROM demo_employee d
JOIN person p ON p.document = d.document
JOIN period pe ON pe.frequency = d.frequency
WHERE d.pay_type = 'fijo' AND pe.start_date BETWEEN '2026-11-01' AND '2026-11-16'
ON CONFLICT (person_id, period_id) DO NOTHING;

DROP TABLE demo_employee;
