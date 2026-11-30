# Sistema de nomina - Express + PostgreSQL

Manejo de sesion con Express y express-session, modulo de seguridad (permisos
por metodo y por opcion segun el perfil, cache de permisos en memoria y un solo
endpoint `POST /toProcess` que ejecuta los metodos de negocio) y el subsistema
de nomina: empleados, cargos y salarios, conceptos con formulas, asignaciones,
horas trabajadas, prenomina, nomina y recibos.

## Estructura

```
server.js                    dispatcher: sesion, /auth, /api y /toProcess
config/db.js                 pool de PostgreSQL
db/DBComponent.js            objeto de base de datos: db.exe("sentencia", [params])
db/sentences1.yaml           todas las sentencias SQL por nombre
services/session.service.js  validate, createSession, sessionExist, getSession, closeSession
services/formula.service.js  calculador de las formulas de los conceptos
security/Security.js         objeto de seguridad (mapas de permisos y transacciones)
subsystems/security/         clases del subsistema de seguridad (mantenimiento y bitacora)
subsystems/payroll/          clases del subsistema de nomina
sql/init.sql                 tablas y datos iniciales
sql/demo.sql                 datos de prueba (empleados, cargos, conceptos, periodos, horas)
sql/horas-semana-2026-11-23.csv  archivo de horas de ejemplo para cargar
frontend/                    pantallas (React + Vite)
```

Requisitos: Node.js, pnpm y PostgreSQL. Los comandos son para PowerShell y se
corren desde la carpeta del proyecto.

## 1. Instalar dependencias

```powershell
pnpm install
```

## 2. Configurar la base de datos

En Windows `psql` no suele estar en el PATH, asi que primero se guarda su ruta
(cambiar el 18 por la version de PostgreSQL instalada):

```powershell
$psql = "C:\Program Files\PostgreSQL\18\bin\psql.exe"
```

Crear la base de datos:

```powershell
& $psql -U postgres -c "CREATE DATABASE session_project;"
```

Si ya existia de una version anterior (con la tabla `persona` o `remuneration`,
o sin la tabla `concept_formula` o `payroll_concept`), no sirve, porque el modelo
cambio y `init.sql` no pasa los datos viejos. Aunque `init.sql` cree la tabla que
falta, no cambia las que ya existian. Se puede crear otra con otro nombre, usar
ese nombre en los comandos y ponerlo en `DB_NAME` del `.env`, o borrarla (se
pierden todos sus datos) y volver a crearla:

```powershell
& $psql -U postgres -c "DROP DATABASE session_project WITH (FORCE);"
```

Crear las tablas y los datos iniciales corriendo el script:

```powershell
& $psql -U postgres -d session_project -f sql/init.sql
```

Tablas de seguridad: `person`, `user`, `profile`, `user_profile`, `subsystem`,
`option`, `class`, `method`, `permission_method`, `permission_option` y `log`
(bitacora).

Tablas de nomina: `person_type` y `person_person_type` (una persona es empleado
si tiene el tipo Empleado; ahi van su fecha de ingreso, su frecuencia de pago y
si esta activo), `position` (cargos), `position_salary` (historial de salarios
de cada cargo), `person_position` (cargo de cada empleado y como cobra),
`concept_type` (con su signo), `concept`, `concept_formula` (historial de formulas
de cada concepto), `person_concept` (conceptos asignados a cada persona, para
siempre o para un periodo), `period`, `hours_load`, `worked_hours`, `payroll`
(prenomina y nomina), `payroll_concept` (los conceptos de cada nomina, con la
formula, el nombre, el tipo y el signo que tenian al generarla) y
`payroll_detail` (el monto de cada persona en cada concepto).

Todas las tablas tienen un `id` como unica llave primaria. Las parejas que no se
pueden repetir (por ejemplo, un usuario con el mismo perfil) llevan `UNIQUE`.

Datos iniciales: los subsistemas `security` y `payroll` con sus clases y
metodos, el perfil `admin` con permiso sobre todos ellos, el tipo de persona
`Empleado` y el usuario `admin` (clave `admin123`). Lo demas se crea desde las
pantallas.

Para tener datos de prueba (opciones del menu, el perfil `nomina` con el usuario
`mrodriguez` clave `nomina123`, el perfil `consulta`, 5 cargos con sus salarios,
12 empleados, conceptos con sus formulas, asignaciones, periodos y horas):

```powershell
& $psql -U postgres -d session_project -f sql/demo.sql
```

Los dos scripts se pueden correr mas de una vez sin error.

La tabla `session` se crea sola la primera vez que arranca el servidor.

## 3. Configurar variables de entorno

Copiar `.env.example` como `.env`:

```powershell
Copy-Item .env.example .env
```

Y en `.env` poner las credenciales reales de PostgreSQL. `SESSION_SECRET` no
puede quedar vacio, porque sin el express-session no arranca:

```
DB_USER=postgres
DB_HOST=localhost
DB_NAME=session_project
DB_PASSWORD=tu_password_real
DB_PORT=5432
SESSION_SECRET=algo_largo_y_aleatorio
PORT=3000
```

## 4. Levantar el servidor

```powershell
pnpm start
```

Al arrancar, el objeto de seguridad carga los permisos y las transacciones en
memoria. Deberia aparecer: `Servidor corriendo en http://localhost:3000`

## 5. Pantallas

En otra terminal:

```powershell
cd frontend
pnpm install
pnpm dev
```

Abrir `http://localhost:5173`. Vite pasa `/auth`, `/api` y `/toProcess` al
servidor del puerto 3000, asi que el servidor tiene que estar corriendo.

Con los datos de prueba: `admin` ve todo (seguridad y nomina) y `mrodriguez`
(perfil `nomina`) solo ve las opciones de nomina. El perfil `consulta` solo ve la
opcion Nómina, con sus periodos y recibos: no crea ni cambia nada. Para darle
otra pantalla hay que activarle, en Permisos, la opcion del menu y los metodos
que usa esa pantalla.

## 6. Sesion

### Login
```
POST http://localhost:3000/auth/login
Body (JSON):
{
  "username": "admin",
  "password": "admin123"
}
```

Proceso: si ya tiene sesion responde "Ya tiene sesion"; si no, valida contra la
BD. Si el usuario no existe, esta inactivo o la clave es incorrecta responde 404
"Usuario no existe"; si es correcta crea la sesion y responde "Sesion creada ok".

El session object queda en `req.session.userData` con `userID`, `userName` y
`profile` (el id del perfil con el que entra).

### Ver la sesion
```
GET http://localhost:3000/api/profile
```

### Logout
```
POST http://localhost:3000/auth/logout
```

### Elegir o cambiar de perfil
Si el usuario tiene varios perfiles, el login responde "Elige un perfil" con la
lista, y se elige uno:
```
POST http://localhost:3000/auth/select-profile
Body (JSON):
{
  "profileId": 2
}
```
La misma ruta sirve con la sesion abierta para cambiar de perfil sin volver a
hacer login.

### Menu
```
GET http://localhost:3000/api/menu
```
Devuelve las opciones a las que tiene permiso el perfil de la sesion.

### Crear usuarios
No hay registro abierto: los usuarios los crea un usuario con permiso desde el
mantenimiento de seguridad (`tx` 1, ver abajo).

## 7. Ejecutar metodos: POST /toProcess

El cliente no manda el nombre de la clase ni del metodo, solo el numero de
transaccion y los parametros:

```
POST http://localhost:3000/toProcess
Body (JSON):
{
  "tx": 4,
  "params": ["analista"]
}
```

El servidor revisa en orden: tiene sesion (401 si no), existe la transaccion
(404 si no), tiene permiso el perfil (403 si no). Si todo esta bien ejecuta el
metodo, guarda en la bitacora (`log`) quien lo hizo (usuario, perfil y `tx`) y
devuelve su respuesta.

Transacciones del subsistema de seguridad:

| tx | Clase | Metodo | params |
|----|-------|--------|--------|
| 1 | User | create | `[document, first_name, last_name, username, email, password, [perfiles]]` |
| 2 | User | setActive | `[userId, true/false]` |
| 3 | User | addProfile | `[userId, profileId]` |
| 4 | Profile | create | `[name]` |
| 5 | Permission | grantMethod | `[profileId, methodId, true/false]` |
| 6 | Permission | grantOption | `[profileId, optionId, true/false]` |
| 7 | Subsystem | create | `[description]` |
| 8 | Option | create | `[subsystemId, description]` |
| 9 | Option | delete | `[optionId]` |
| 10 | Class | create | `[subsystemId, description]` |
| 11 | Class | delete | `[classId]` |
| 12 | Method | create | `[classId, description, tx]` |
| 13 | Method | delete | `[methodId]` |
| 14 | Profile | list | `[]` (cada perfil con cuantos usuarios lo tienen) |
| 15 | Permission | list | `[profileId, subsystemId, classId]` (metodos de la clase y opciones del subsistema con su value) |
| 16 | Subsystem | list | `[]` |
| 17 | Class | list | `[subsystemId]` |
| 18 | Permission | grantClass | `[profileId, classId, true/false]` (todos los metodos de la clase) |
| 19 | User | list | `[]` (usuarios con su persona y sus perfiles) |
| 20 | Profile | update | `[profileId, name]` |
| 21 | Profile | delete | `[profileId]` (solo si ningun usuario lo tiene; borra sus permisos) |
| 43 | Log | list | `[]` (bitacora: las ultimas 500 transacciones) |
| 44 | Option | list | `[subsystemId]` (opciones del menu del subsistema) |
| 45 | Method | list | `[classId]` (metodos de la clase con su tx) |
| 56 | User | update | `[userId, first_name, last_name, email]` |
| 57 | User | removeProfile | `[userId, profileId]` (no quita el ultimo; cierra las sesiones con ese perfil) |

La pantalla **Sistema** usa las tx 7 a 13, 16, 17, 44 y 45 para crear
subsistemas, opciones, clases y metodos y borrarlos. Los nombres de subsistemas,
clases y metodos solo llevan letras y numeros (van en el key de los permisos y
en la ruta del archivo de la clase), y las opciones no llevan guion bajo. Una
clase solo se borra si ya no tiene metodos. Un metodo borrado sale de los mapas
y deja de ejecutarse al momento; uno nuevo necesita su archivo en
`subsystems/<subsistema>/<Clase>.js` y se carga al reiniciar el servidor.

Transacciones del subsistema de nomina:

| tx | Clase | Metodo | params |
|----|-------|--------|--------|
| 22 | Employee | list | `[]` |
| 23 | Employee | create | `[document, first_name, last_name, hire_date]` |
| 24 | Employee | update | `[personId, hire_date]` |
| 25 | Employee | setActive | `[personId, true/false]` |
| 26 | ConceptType | list | `[]` (cada tipo con cuantos conceptos tiene) |
| 27 | ConceptType | create | `[description, sign]` |
| 28 | Concept | list | `[]` (con su formula activa y las anteriores) |
| 29 | Concept | create | `[conceptTypeId, description, expression, applies_to_all]` |
| 30 | Concept | update | `[conceptId, conceptTypeId, description, applies_to_all, active]` |
| 31 | Concept | delete | `[conceptId]` (solo si no salio en ninguna nomina ni prenomina) |
| 32 | Assignment | create | `[personId, conceptId, periodId, amount]` (periodId `null` = siempre) |
| 33 | Assignment | delete | `[assignmentId]` (no se quitan las de un periodo cerrado) |
| 34 | Period | list | `[]` |
| 35 | Period | create | `[frequency, start_date]` |
| 36 | Hours | list | `[periodId]` (empleados con cargo de la frecuencia del periodo) |
| 37 | Hours | load | `[periodId, fileName, [{ document, hours }]]` |
| 38 | Hours | set | `[periodId, personId, hours]` (correccion a mano) |
| 39 | Payroll | list | `[periodId]` |
| 40 | Payroll | generate | `[periodId]` (prenomina, las veces que haga falta) |
| 41 | Payroll | close | `[periodId]` (nomina, una sola vez; cierra el periodo) |
| 42 | Payroll | detail | `[payrollId]` (recibos por empleado con sus totales) |
| 46 | Position | list | `[]` (cargos con todos sus salarios y cuantos empleados lo tienen) |
| 47 | Position | create | `[description]` |
| 48 | Position | update | `[positionId, description]` |
| 49 | Position | delete | `[positionId]` (solo si nunca se le puso a nadie; borra sus salarios) |
| 50 | Position | setSalary | `[positionId, pay_type, frequency, amount]` (por hora, frequency `null`) |
| 51 | Employee | assignPosition | `[personId, positionId, pay_type, frequency]` |
| 52 | ConceptType | update | `[conceptTypeId, description, sign]` |
| 53 | ConceptType | delete | `[conceptTypeId]` (solo si no tiene conceptos) |
| 54 | Concept | setFormula | `[conceptId, expression]` (la anterior queda inactiva) |
| 55 | Assignment | list | `[]` (conceptos asignados a los empleados) |

Cargos y salarios: un cargo puede tener un salario activo por cada tipo de pago y
frecuencia (por hora no lleva frecuencia). Un aumento no cambia el salario
anterior: lo deja inactivo y guarda uno nuevo. Cada empleado tiene un solo cargo
activo. Al asignarlo (tx 51) tambien se guarda su frecuencia, y si el cargo no
tiene un salario activo para ese tipo de pago y frecuencia no se guarda nada. Un
empleado sin cargo no entra en la nomina. La pantalla **Cargos** usa las tx 22 y
46 a 51.

`frequency`: `semanal`, `quincenal` o `mensual`. `pay_type`: `fijo` (amount es
el sueldo del periodo) o `hora` (amount es la tarifa por hora). `sign`: `+`
acredita o `-` debita, y va en el tipo de concepto.

Formulas: la cantidad de un concepto no va en el concepto, va en su formula. Se
escriben con numeros (los decimales con punto), `+ - * /`, parentesis y estos
datos:

- `salario`: el sueldo del periodo (por hora, la tarifa por las horas).
- `horas`: las horas trabajadas en el periodo.
- `monto`: la cantidad que se pone al asignar el concepto a un empleado. Una
  formula con `monto` no puede ser de un concepto para todos.

Por ejemplo, `salario * 0.04` o `horas * 100 / 40`. El calculador
(`services/formula.service.js`) solo acepta eso y no ejecuta el texto como
codigo. El resultado se redondea a 2 decimales y no puede ser negativo, porque
el signo lo da el tipo. Cambiar una formula guarda una fila nueva y la anterior
queda inactiva. Si la formula no es valida, las tx 29, 30, 32 y 54 devuelven
`{ "error": "..." }` con el motivo.

Asignaciones: un concepto que no es para todos se asigna a cada empleado para
siempre o solo en la nomina de un periodo abierto de su frecuencia. En ese
periodo la asignacion reemplaza a la de siempre (no se suman).

Como se calcula (clase `Payroll`): para cada empleado activo, con cargo y con la
frecuencia del periodo, que ya habia ingresado antes de que termine, el sueldo
del periodo sale del salario activo de su cargo: el sueldo fijo, o sus horas por
la tarifa. Si ingreso a mitad del periodo, el sueldo fijo es proporcional a los
dias calendario desde su ingreso (por ejemplo, una quincena del 1 al 15 de 720
con ingreso el 11 da 720 x 5 / 15 = 240). Se usa el salario activo al momento de
generar.
Despues se calculan las formulas de los conceptos activos que son para todos y
de los que tiene asignados. Neto = lo que acredita menos lo que debita. Si una
formula no se puede calcular (por ejemplo, divide entre cero) no se guarda nada
y las tx 40 y 41 devuelven `{ "error": "..." }` con el concepto y el empleado.
El recibo guarda la formula que se uso y el nombre, el tipo y el signo de cada
concepto, asi que no cambia si despues se edita el concepto.

Horas: se cargan por periodo de dos formas, con un archivo (tx 37) o a mano para
los empleados del periodo (tx 38 por cada uno), tambien los de salario fijo
porque hay formulas que usan las horas, y se corrigen fila por fila (tx 38). Si
el periodo no existe se puede crear desde la misma pantalla (tx 35).

Periodos: la semana va de lunes a domingo, la quincena del 1 al 15 o del 16 a
fin de mes y el mes del 1 al ultimo dia. Al crear uno solo se manda la
frecuencia y el dia de inicio; el fin lo calcula el servidor. Si el inicio no
cuadra con la frecuencia, no se crea.

Archivo de horas: CSV con dos columnas, `cedula,horas` (la primera linea puede
ser el titulo). Solo se cargan los empleados del periodo, las demas cedulas se
ignoran. Si una cedula esta repetida o tiene horas negativas, no se carga nada y
la tx 37 devuelve `{ "error": "..." }` con la cedula. Hay uno de ejemplo en
`sql/horas-semana-2026-11-23.csv`. En los datos de prueba la semana del 30 de
noviembre queda sin horas, para cargarlas en la demostracion.

Los permisos y transacciones nuevos se cargan en memoria al reiniciar el
servidor.

## 8. Coleccion de Postman

El archivo `peticiones.postman_collection.json` trae las peticiones de prueba.
En Postman: Import, elegir el archivo y correrlas en orden.

## 9. Verificar sesiones en PostgreSQL

```powershell
& $psql -U postgres -d session_project -c "SELECT * FROM session;"
```

Al bloquear un usuario se borran sus filas de esta tabla, asi que se le cierra
la sesion aunque la tenga abierta.
