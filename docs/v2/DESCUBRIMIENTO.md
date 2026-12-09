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
| Métrica de éxito: recurrencia del error sin lección y con lección, como en v1 | Claude |
| Fuera de alcance | Todo el equipo |

Claude consolida las secciones y revisa que cada requisito tenga una prueba que lo verifique. Ya acordada la SPEC, genera `v2/spec.manifest.json`, con los componentes de v2 y sus comandos de validación.

### 5. Después, el código

El contrato (M2) sale directo de la SPEC, y las sesiones de Devin de cada quien se escriben a partir de ella. Nadie escribe código del dominio antes de que la SPEC esté aprobada en su PR.

## Créditos de Devin

El descubrimiento no gasta créditos: Fernando toma notas en el Issue y Claude redacta la SPEC a partir de ellas. Los 20 USD de cada quien quedan completos para construir y mejorar UX/UI cuando la SPEC esté lista.

## Terminado cuando

- `docs/v2/SPEC.md` está en un PR con la sección de cada quien.
- Marisol confirma en el PR que las 3 reglas y el ejemplo ficticio reflejan su trabajo.
- Carlos aprueba la SPEC; con eso se libera M2.
