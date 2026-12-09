# Misiones de Devin · guía para Frank

Qué construye Devin, en qué orden y con qué prompt. Frank pega cada prompt en una sesión de Devin, revisa el PR y hace merge a `feat/v2-devfest-devin`.

Referencias: [SPEC.md](SPEC.md) (borrador) · [PLAN.md](PLAN.md) · [EQUIPO.md](EQUIPO.md).

## La idea clave: motor genérico + paquete de reglas

Para que Devin no se quede esperando el dominio, el código **no lleva las reglas de Calidad escritas a mano**. Las reglas viven en un **paquete de reglas** (`rulepack.v1`): un JSON por tipo de documento, con patrones que el checker evalúa. El motor, el servidor y el chat son genéricos.

- **Hoy:** Devin construye todo con el paquete **provisional del reporte 8D** (`reporte_8d`, decisiones 22 y 23), sacado de la sección 2 de la SPEC.
- **Cuando Marisol confirme o ajuste** las 3 reglas, solo se edita el paquete. El código no cambia.

```json
{
  "schema_version": "rulepack.v1",
  "doc_type": "reporte_8d",
  "label": "Reporte 8D de respuesta a reclamo de cliente",
  "status": "provisional",
  "synthetic": true,
  "rules": [
    {
      "rule_type": "root_cause_occurrence_and_escape",
      "rule_ref": "8D-D4-01",
      "description": "D4 con causa raíz de ocurrencia y de no detección, y método explícito",
      "keywords": ["causa raíz", "no detección", "escape", "se escapó", "5 porqués", "ishikawa"],
      "checks": [
        { "kind": "required_pattern", "pattern": "Causa raíz de ocurrencia:" },
        { "kind": "required_pattern", "pattern": "Causa raíz de no detección:" },
        { "kind": "required_pattern", "pattern": "\\(Método: (5 Porqués|Ishikawa)\\)" }
      ]
    },
    {
      "rule_type": "prevent_recurrence_documents",
      "rule_ref": "8D-D7-01",
      "description": "D7 actualiza AMEF y plan de control, sin promesas absolutas",
      "keywords": ["prevención", "recurrencia", "amef", "plan de control", "capacitó"],
      "checks": [
        { "kind": "required_pattern", "pattern": "D7 Prevención de recurrencia:" },
        { "kind": "required_pattern", "pattern": "AMEF actualizado: AMEF-\\d{3} Rev\\. \\d{2}" },
        { "kind": "required_pattern", "pattern": "Plan de control actualizado: PC-\\d{3} Rev\\. \\d{2}" },
        { "kind": "forbidden_phrase", "pattern": "imposible que vuelva a ocurrir" },
        { "kind": "forbidden_phrase", "pattern": "cero defectos para siempre" }
      ]
    }
  ]
}
```

- **`kind`** es `required_pattern` (el texto tiene que contener la expresión) o `forbidden_phrase` (no puede contenerla, sin distinguir mayúsculas).
- **`keywords`** sirve para que el chat en **modo sin modelo** reconozca de qué regla habla Marisol.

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

D5 y D6 pueden arrancar con el paquete provisional del 8D. D4 ajusta el paquete cuando Marisol confirme las reglas.

- **D4 · Paquete definitivo del 8D:** se ajusta `v2/rulepacks/reporte_8d.json` y sus fixtures con las respuestas de Marisol. Si ella elige otro documento, se agrega su paquete.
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
    SPEC["Reglas confirmadas por Marisol"] --> D4 --> D5 --> D6 --> D7
```

D2 y D3 tocan carpetas distintas y pueden correr en dos sesiones de Devin al mismo tiempo. Una sesión por misión. Si una sesión se atora, es mejor cortarla y relanzarla con el prompt más claro.

## Decisiones de Carlos que dan certeza a Frank

| # | Decisión | Recomendación | Bloquea |
|---|---|---|---|
| C1 | ¿Se adopta «motor genérico + paquete de reglas»? | **Decidido: sí** (decisión 22) | Ola 1 completa |
| C2 | Documento del demo | **Decidido: 8D provisional** (decisión 23); Marisol lo confirma en la pregunta 22 | D4 |
| C3 | Chat del demo: modo sin modelo o con modelo (#43) | Sin modelo para el demo; el modelo es opcional si sobra tiempo | D5 |
| C4 | Qué es indispensable para el demo | Chat + aprobar + skill + retirar. n8n (#39) es deseable, no indispensable | Prioridad de Ola 2 |
| C5 | Hora límite de entrega y máquina del demo | Definir hora y laptop (con Node 26) | Todo el calendario |
| C6 | Decisiones 16 a 20: de «Propuesta» a «Vigente» | Sí | Formalidad |
