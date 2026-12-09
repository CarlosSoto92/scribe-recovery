# Misiones de Devin · guía para Frank

Qué construye Devin, en qué orden y con qué prompt. Frank pega cada prompt en una sesión de Devin, revisa el PR y hace merge a `feat/v2-devfest-devin`.

Referencias: [SPEC.md](SPEC.md) (borrador) · [PLAN.md](PLAN.md) · [EQUIPO.md](EQUIPO.md).

## La idea clave: motor genérico + paquete de reglas

Para que Devin no se quede esperando el dominio, el código **no lleva las reglas de Calidad escritas a mano**. Las reglas viven en un **paquete de reglas** (`rulepack.v1`): un JSON por tipo de documento, con patrones que el checker evalúa. El motor, el servidor y el chat son genéricos.

- **Ola 1 (hecha):** Devin construyó todo con el paquete **provisional del reporte 8D** (`reporte_8d`, decisión 23).
- **Marisol ya eligió (decisión 24):** el demo usa el **reporte de no conformidad** (`rnc_calidad`) con 3 reglas y una **compuerta de cierre**. Es un paquete nuevo, y el código del motor casi no cambia: solo se agrega la compuerta (D4). El 8D se queda en el código como prueba técnica, fuera del demo. La aprobadora en ejemplos y demo es «Marisol», sin apellido.

```json
{
  "schema_version": "rulepack.v1",
  "doc_type": "rnc_calidad",
  "label": "Reporte de no conformidad con acción correctiva y plan de reacción",
  "status": "confirmado_por_calidad",
  "synthetic": true,
  "rules": [
    {
      "rule_type": "current_document_revision",
      "rule_ref": "RNC-DOC-01",
      "description": "La acción deja en piso solo la revisión vigente del documento y retira las copias obsoletas",
      "keywords": ["revisión", "revision", "rev.", "vigente", "obsoleta", "obsoletas", "formato", "en piso", "copias", "imprime"],
      "checks": [
        { "kind": "required_pattern", "pattern": "Documento vigente: [A-Z]{2,4}-\\d{3} Rev\\. \\d{2}" },
        { "kind": "required_pattern", "pattern": "Copias obsoletas retiradas de piso: Sí" }
      ]
    },
    {
      "rule_type": "fmea_control_plan_updated",
      "rule_ref": "RNC-AMEF-01",
      "description": "Si la acción cambia el proceso, se revisan los modos de falla y se actualizan AMEF y plan de control, sin promesas absolutas",
      "keywords": ["amef", "modo de falla", "modos de falla", "plan de control", "lecciones aprendidas", "capacitó", "capacito", "imposible"],
      "checks": [
        { "kind": "required_pattern", "pattern": "AMEF actualizado: AMEF-\\d{3} Rev\\. \\d{2}" },
        { "kind": "required_pattern", "pattern": "Plan de control actualizado: PC-\\d{3} Rev\\. \\d{2}" },
        { "kind": "forbidden_phrase", "pattern": "imposible que vuelva a ocurrir" },
        { "kind": "forbidden_phrase", "pattern": "cero defectos para siempre" }
      ]
    },
    {
      "rule_type": "reaction_plan_parameters",
      "rule_ref": "RNC-REAC-01",
      "description": "Plan de reacción con parámetro, límite numérico, acción y responsable para que el proceso no se salga de control",
      "keywords": ["plan de reacción", "plan de reaccion", "parámetro", "parametro", "límite", "limite", "fuera de control", "se sale de control", "responsable"],
      "checks": [
        { "kind": "required_pattern", "pattern": "Plan de reacción:" },
        { "kind": "required_pattern", "pattern": "Parámetro controlado: \\S" },
        { "kind": "required_pattern", "pattern": "Límite de control: [^\\n]*\\d" },
        { "kind": "required_pattern", "pattern": "Acción si sale de control: [^\\n]+\\(Responsable: [^)\\n]+\\)" }
      ]
    }
  ],
  "closure_gate": {
    "closed_pattern": "Estado: Cerrada",
    "required_patterns": [
      "Validación de eficacia: [^\\n]*(PPM|[Gg]ráfica de control|[Aa]nálisis de proceso)",
      "Fecha de validación: \\d{4}-\\d{2}-\\d{2}"
    ],
    "message": "No se cierra sin validar la eficacia de los nuevos controles con evidencia objetiva (PPM, gráfica de control o análisis de proceso)."
  }
}
```

- **`kind`** es `required_pattern` (el texto tiene que contener la expresión) o `forbidden_phrase` (no puede contenerla, sin distinguir mayúsculas).
- **`keywords`** sirve para que el chat en **modo sin modelo** reconozca de qué regla habla Marisol.
- **`closure_gate`** (opcional, se agrega en D4): si el texto cumple `closed_pattern` pero le falta alguno de `required_patterns`, el checker responde `closure: "blocked"` con el `message`. Si no dice «Cerrada», responde `closure: "open"`. No cuenta en el 0/3 → 3/3. Un paquete sin `closure_gate`, como el del 8D, sigue siendo válido.

## Reglas para todas las sesiones de Devin

Van al inicio de cada prompt. Están incluidas abajo como `REGLAS COMUNES`.

```text
REGLAS COMUNES
- Repo: CarlosSoto92/scribe-recovery-openai. Parte de la rama feat/v2-devfest-devin y abre el PR contra ella, usando la plantilla de PR del repo.
- Lee primero AGENTS.md (sección v2), docs/v2/SPEC.md y docs/v2/MISIONES_DEVIN.md.
- Stack: TypeScript ejecutado directo con Node 26 (`node archivo.ts`, sin compilar). Solo módulos integrados: node:http, node:sqlite, node:test, node:crypto, node:fs, node:path. PROHIBIDO npm install, node_modules, frameworks o dependencias externas.
- Solo toca los archivos permitidos de la misión. Nunca toques docs/demo/, docs/corrige/, experiments/ ni src/ (son el registro de v1).
- Nada de datos reales: empresas «FICTICIA», correos .example, nombres inventados.
- Sin secretos ni llamadas a modelos de lenguaje con llave.
- El servidor escucha solo en 127.0.0.1. Nunca lo expongas a internet.
- Antes de abrir el PR: `node --test v2/test/` en verde y `python3 -m unittest discover -s experiments` sin fallas nuevas (línea base: 144 pasan, 1 falla conocida).
- Si necesitas salirte de estas reglas, detente y pregunta en el PR.
```

## Ola 1 · arranca ya (no depende del dominio)

### D1 · Base, contrato y ciclo de vida de lecciones · Issue #35

```text
[REGLAS COMUNES]

MISIÓN D1 (Issue #35): base de v2, contrato y ciclo de vida de lecciones.

Crea:
1. v2/package.json: {"type":"module"}, engines node >=26, scripts "test": "node --test test/". Sin dependencias.
2. v2/spec.manifest.json: componentes engine, server y web, con su validate_command.
3. v2/contract/lesson.v3.md y v2/src/engine/lesson.ts: el esquema lesson.v3 de la sección 5 de docs/v2/SPEC.md (source obligatorio; reviewed_by en toda transición; approved_by solo en approved).
4. Máquina de estados: proposed→approved, proposed→rejected, approved→retired. Cada transición es una versión nueva (version+1); los campos de regla y source no cambian entre versiones; las transiciones inválidas lanzan error.
5. v2/contract/rulepack.v1.md y v2/src/engine/rulepack.ts: valida el formato de paquete de reglas de docs/v2/MISIONES_DEVIN.md.
6. v2/rulepacks/reporte_8d.json: paquete provisional del reporte 8D con las 3 reglas de la sección 2 de la SPEC (containment_quantified, root_cause_occurrence_and_escape, prevent_recurrence_documents; status "provisional").
7. v2/contract/openapi.json: escrito a mano, con todos los endpoints /v2 de la sección 5 de la SPEC y ejemplos de request y response.
8. Pruebas en v2/test/engine/: esquema válido e inválido, todas las transiciones válidas e inválidas, rulepack válido e inválido.

Archivos permitidos: v2/package.json, v2/spec.manifest.json, v2/contract/**, v2/src/engine/lesson.ts, v2/src/engine/rulepack.ts, v2/rulepacks/**, v2/test/engine/**.
Verificación: node --test v2/test/
```

### D2 · Motor: checker, writer y generador de skills · Issue #36 · después de D1

```text
[REGLAS COMUNES]

MISIÓN D2 (Issue #36): motor de lecciones genérico. Usa lesson.ts y rulepack.ts de D1.

1. v2/src/engine/checker.ts: evalúa un texto contra un rulepack; devuelve por regla {rule_type, rule_ref, ok, failures[]}.
2. v2/src/engine/writer.ts: writer DETERMINISTA, igual que en v1. La nota (note.v2: doc_type, note_id, facts[] con {text, rule_type|null}, synthetic:true) trae los hechos. Sin lección approved para un rule_type, el writer omite los hechos de esa regla. Con la lección approved, los incluye. Solo las lecciones approved del mismo doc_type entran al writer.
3. v2/src/engine/skills.ts: a partir de las lecciones approved vigentes de un doc_type, genera SKILL.md (frontmatter name y description; luego cada regla con rule_ref, quién aprobó y cuándo). Versión = número de transiciones approved/retired de ese doc_type. Determinista: misma entrada, mismo texto.
4. v2/fixtures/reporte_8d/case-01..04.json: notas ficticias de 8D (usa docs/v2/dominio/caso-ficticio.md).
5. Pruebas: sin lecciones 0/3 reglas; con 3 approved 3/3 en case-02..04; proposed, rejected y retired no cambian el texto; una lección de otro doc_type no aplica; al retirar una lección la skill sube de versión sin esa regla.

Archivos permitidos: v2/src/engine/**, v2/fixtures/**, v2/test/engine/**.
Verificación: node --test v2/test/
```

### D3 · Servidor y almacenamiento que solo agrega · Issue #37 · después de D1, en paralelo con D2

```text
[REGLAS COMUNES]

MISIÓN D3 (Issue #37): servidor HTTP y almacenamiento.

1. v2/src/server/store.ts: node:sqlite con una tabla de eventos de lección y triggers BEFORE UPDATE y BEFORE DELETE que abortan. Base FUERA del repo (--db, por defecto ~/.local/share/scribe-v2/v2.db). Rechaza una ruta dentro del repo.
2. v2/src/server/main.ts: node:http en 127.0.0.1:8787 (configurable), CORS, JSON. Endpoints de lecciones y auditoría de v2/contract/openapi.json: GET /health, GET /openapi.json, GET /v2/lessons, GET /v2/lessons/{id}/history, POST /v2/lessons/{id}/approve|reject|retire, GET /v2/audit?format=csv. Ningún cambio de estado por GET.
3. Errores en JSON con código HTTP claro (400 validación, 404 no existe, 409 transición inválida).
4. Pruebas en v2/test/server/ que levantan el servidor en un puerto libre y lo cierran al terminar: transiciones, historial, CSV, y que un UPDATE directo a SQLite falla.

Archivos permitidos: v2/src/server/**, v2/test/server/**.
Verificación: node --test v2/test/
```

## Ola 2 · cuando D2 y D3 estén listas

Antes del merge de D3 van sus 2 correcciones de la revisión (comentario en el PR #44): CORS solo para el origen de la app, `415` si un POST no es JSON, y `reviewed_at` sellado por el servidor. D5 y D6 pueden arrancar con el 8D y pasar al RNC cuando D4 esté lista.

### D4 · Paquete del RNC y compuerta de cierre · Issue por abrir · después de D2

```text
[REGLAS COMUNES]

MISIÓN D4: paquete del reporte de no conformidad (decisión 24) y compuerta de cierre.

1. v2/rulepacks/rnc_calidad.json: copia exacta del paquete de docs/v2/MISIONES_DEVIN.md (3 reglas + closure_gate).
2. v2/src/engine/rulepack.ts y v2/contract/rulepack.v1.md: closure_gate opcional {closed_pattern, required_patterns[], message}. Un paquete sin closure_gate sigue siendo válido.
3. v2/src/engine/checker.ts: además del resultado por regla, devuelve closure: "open" | "blocked" | "valid" (+ message si está bloqueado).
4. v2/src/engine/writer.ts: nunca escribe "Estado: Cerrada" ni evidencia de eficacia que no venga en la nota; sin evidencia, escribe "Estado: Abierta, en validación de eficacia."
5. v2/fixtures/rnc_calidad/case-01..04.json: notas ficticias de docs/v2/dominio/caso-ficticio.md (case-01 = RNC-2026-118; case-02..04 de la tabla de casos adicionales).
6. Pruebas: sin lecciones 0/3; con 3 approved 3/3 en case-02..04; el antes del caso da closure "blocked"; el después da "open"; con las líneas de cierre da "valid"; el paquete reporte_8d sigue pasando sus pruebas.

Archivos permitidos: v2/rulepacks/**, v2/fixtures/**, v2/src/engine/**, v2/contract/rulepack.v1.md, v2/test/engine/**.
Verificación: node --test v2/test/
```
- **D5 · Chat en modo sin modelo y endpoints restantes** (#37): `POST /v2/notes`, `/v2/drafts`, `/v2/check`, `/v2/feedback`, `/v2/chat` y `GET /v2/skills[/{doc_type}]`. El chat reconoce la regla por `keywords` y responde la lección `proposed` con las acciones [Aprobar], [Solo este documento] y [Descartar].
- **D6 · Chat de Marisol** (#38): interfaz web en `v2/src/web/`, con el documento a la izquierda y el chat a la derecha. Aprueba con `POST`, muestra el antes y después y la skill vigente con [Retirar].

## Ola 3 · cierre

- **D7 · Prueba de humo** (#40): `v2/scripts/smoke.sh` recorre todo el ciclo y apaga el servidor.
- **Demo** (#41): ensayo con Marisol.

## Orden y paralelismo

```mermaid
flowchart LR
    D1 --> D2
    D1 --> D3
    D2 --> D5
    D3 --> D5
    D5 --> D6
    D2 --> D4
    SPEC["RNC confirmado por Marisol"] --> D4 --> D5 --> D6 --> D7
```

D2 y D3 tocan carpetas distintas y pueden correr en dos sesiones de Devin al mismo tiempo. Una sesión por misión. Si una sesión se atora, es mejor cortarla y relanzarla con el prompt más claro.

## Decisiones de Carlos que dan certeza a Frank

| # | Decisión | Recomendación | Bloquea |
|---|---|---|---|
| C1 | ¿Se adopta «motor genérico + paquete de reglas»? | **Decidido: sí** (decisión 22) | Ola 1 completa |
| C2 | Documento del demo | **Decidido: RNC con plan de reacción** (decisión 24), elegido y aprobado por Marisol; el demo muestra solo el RNC y el 8D queda como prueba técnica | D4 |
| C3 | Chat del demo: modo sin modelo o con modelo (#43) | Sin modelo para el demo; el modelo es opcional si sobra tiempo | D5 |
| C4 | Qué es indispensable para el demo | Chat + aprobar + skill + retirar. n8n (#39) es deseable, no indispensable | Prioridad de Ola 2 |
| C5 | Hora límite de entrega y máquina del demo | Definir hora y laptop (con Node 26) | Todo el calendario |
| C6 | Decisiones 16 a 20: de «Propuesta» a «Vigente» | Sí | Formalidad |
