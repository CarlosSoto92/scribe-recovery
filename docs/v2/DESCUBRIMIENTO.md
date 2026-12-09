# Descubrimiento y SPEC · M1

Primero el problema de Marisol y después el código. Esta guía lleva al equipo, en unas 2 horas, de la pregunta «¿qué error corriges una y otra vez?» a una SPEC acordada en `docs/v2/SPEC.md`. Quién es quién: [EQUIPO.md](EQUIPO.md). Plan del día: [PLAN.md](PLAN.md).

## El puente: RSI = acción correctiva

El README de v1 traduce RSI así: que lo que ya le corregiste a la IA no se vuelva a repetir. En un sistema de gestión de calidad tipo ISO 9001, Calidad hace eso todos los días con la **acción correctiva**: detecta una no conformidad, la corrige, busca la causa, toma una acción para que no se repita y verifica que funcionó. Todo queda documentado.

| Scribe/Recovery | Calidad |
|---|---|
| Error que la IA repite | No conformidad recurrente |
| Corrección → lección `proposed` | Acción correctiva propuesta |
| Aprobación por una persona (`approved_by`, `reason`) | Aprobación del responsable de Calidad |
| Checker: cumple o no cumple | Verificación de la eficacia |
| `retired` | Documento obsoleto retirado (control de documentos) |
| Historial que solo se agrega | Registros para auditoría |
| De 0/15 a 15/15 en v1 | ¿Bajó la recurrencia del error? |

Frase candidata para el demo: *lo que Calidad ya le corrigió a la IA, la IA no lo repite, y cada lección tiene su aprobación como una acción correctiva.*

Este paralelo es una hipótesis del equipo. Marisol confirma en el paso 2 si es fiel a cómo trabaja Calidad.

## La experiencia: un chat que aprende y genera skills

Marisol revisa documentos de Calidad en un **chat**, con sus palabras, como lo haría con una persona: «otra vez este reporte no trae la causa raíz verificada». Por detrás:

1. **Se propone una lección.** El comentario se convierte en una regla `proposed`.
2. **Ella decide en el mismo chat, con un clic:** «¿Guardo esto como regla para todos los documentos de este tipo? [Aprobar] [Solo este documento] [Descartar]». La compuerta humana se mantiene, dentro de la conversación.
3. **El documento se corrige.** El actual y los siguientes del mismo tipo.
4. **Las lecciones aprobadas se vuelven una skill.** Hay una skill versionada por tipo de documento (formato `SKILL.md`: nombre, descripción, instrucciones) que cualquier agente puede usar. Si Marisol retira una lección, sale una versión nueva sin esa regla.

El historial de lecciones es la fuente de verdad; la skill es una vista que se genera a partir de él. La idea de fondo: **el criterio de la experta se vuelve conocimiento reusable por agentes, trazable como una acción correctiva.**

Dos límites que la SPEC tiene que resolver:

- **El chat necesita un modelo de lenguaje** para convertir lo que Marisol escribe en una regla. Llamarlo con llave es T2: Carlos fija el proveedor, el modelo, el presupuesto y el periodo (decisión 21, abierta). Para pruebas y como respaldo del demo, el chat tiene un **modo sin modelo**, con frases guiadas o botones de intención.
- **No toda regla se puede verificar con regex.** Las 3 reglas del demo se eligen para que el checker las mida de forma determinista. Las que necesitan criterio quedan como «revisión de Marisol», sin checker automático.

## El material de Marisol en Drive

Marisol está subiendo su experiencia a una página de Google Drive. Ese material es privado y puede tener datos reales: **no se copia al repo**. Carlos y Claude lo leen, sacan de ahí los errores recurrentes, las reglas y la forma de trabajar, y escriben en la SPEC una versión ficticia equivalente. Lo que entra al repo es el patrón, nunca el documento de la empresa.

## Agenda

### 1. Encuadre · 15 min · Carlos

Explicar el reto RSI con la tabla de arriba y hacer la pregunta central: ¿qué error corriges una y otra vez?

### 2. Entrevista a Marisol · 40 min

Carlos pregunta, Fernando toma notas en el Issue de M1 y Frank escucha pensando en lo técnico.

- ¿Qué documentos revisas cada semana? Por ejemplo: reporte de no conformidad, 8D, reporte de inspección, certificado de calidad, instrucción de trabajo.
- ¿Qué error encuentras una y otra vez en ellos? ¿Quién los escribe?
- ¿Cómo sabes, solo leyendo el texto, que algo está mal? Esto define qué puede medir un checker.
- ¿Qué te pide un auditor como evidencia de que algo se aprobó?
- Cuando una regla cambia, ¿cómo retiras la anterior?
- ¿Cuánto tiempo te cuesta corregir esos errores, y qué pasa si se escapan?
- ¿El paralelo RSI = acción correctiva es fiel a tu trabajo? ¿Qué le falta?
- ¿Cómo escribes hoy una revisión? Comparte 3 ejemplos inventados, con tus palabras.
- ¿Cuándo una corrección es «solo para este documento» y cuándo es «regla para siempre»?
- ¿Qué tendría que traer una skill para que un auditor la acepte como acción correctiva documentada?

**Sin datos reales.** Se anota cómo se ve el error, no el documento de la empresa: nada de nombres de clientes, números de parte, folios ni cifras reales. Después se inventa un caso ficticio equivalente, con la empresa marcada «FICTICIA» y correos `.example`.

### 3. Priorizar · 20 min · todo el equipo

De los errores que salgan, elegir **1 tipo de documento y 3 reglas** que sean:

- **Frecuentes:** duelen de verdad.
- **Verificables en el texto:** el checker las mide de forma determinista, sin juez LLM.
- **Claras en un demo de 3 minutos.**

| Error candidato | Frecuente (1–3) | Verificable en texto (1–3) | Claro en demo (1–3) | Total |
|---|---|---|---|---|
| | | | | |

### 4. Escribir la SPEC · 45 min · cada quien su sección

El resultado es `docs/v2/SPEC.md`, en un PR contra `feat/v2-devfest-devin`.

| Sección | La escribe |
|---|---|
| Problema y por qué importa (el puente RSI ↔ acción correctiva) | Carlos |
| Las 3 reglas: qué se ve cuando cumple y cuando falla, con ejemplos ficticios | Marisol |
| Historias de usuario de quien escribe, quien aprueba y el auditor, con criterios de aceptación «Dado / Cuando / Entonces» | Marisol + Carlos |
| Flujo de entrada y avisos: qué ve Marisol y cuándo | Fernando |
| Contrato, estados de la lección, requisitos no funcionales (local, sin dependencias, trazabilidad) | Frank |
| Métrica de éxito: recurrencia del error sin lección y con lección, como en v1 | Carlos + Claude |
| Fuera de alcance | Todo el equipo |

Claude consolida las secciones y revisa que cada requisito tenga una prueba que lo verifique. Con la SPEC acordada, Claude escribe las specs de los Issues de Devin, y Frank lo dirige para que genere el código, incluido `v2/spec.manifest.json` con los componentes de v2 y sus comandos de validación.

### 5. Después, el código

El contrato (M2) sale directo de la SPEC. Frank lanza a Devin con la spec de cada Issue, y en paralelo Carlos y Claude trabajan producto y negocio (M9). Nadie escribe código del dominio antes de que la SPEC esté aprobada en su PR.

## Créditos de Devin

El descubrimiento no gasta créditos: Fernando toma notas en el Issue y Claude redacta la SPEC a partir de ellas. Los 20 USD de cada quien quedan completos para construir y mejorar UX/UI cuando la SPEC esté lista.

## Terminado cuando

- `docs/v2/SPEC.md` está en un PR con la sección de cada quien.
- Marisol confirma en el PR que las 3 reglas y el ejemplo ficticio reflejan su trabajo.
- Carlos aprueba la SPEC; con eso se libera M2.
