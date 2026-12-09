# Decisiones

Registro corto de decisiones reversibles del hackathon.

| # | Fecha | Decisión | Quién | Estado |
|---|-------|----------|-------|--------|
| 1 | 2026-11-09 | Repo público `scribe-recovery-openai` en CarlosSoto92, licencia MIT | Carlos / CTO Sintético | Hecho |
| 2 | 2026-11-09 | Stack sin fijar; estructura mínima `src/`, `experiments/`, `docs/` | Hack Ops | Provisional |
| 3 | 2026-11-09 | Codex trabaja en ramas `feat/*` y abre PR; nadie hace push directo a `main` | Hack Ops | Vigente |
| 4 | 2026-11-09 | Codex es el único que ejecuta; CTO, Antigravity y Hack Ops ordenan su harness (ver docs/SQUAD.md) | Carlos | Vigente |
| 5 | 2026-11-09 | Protocolo ligero: Issue + RELEASE/CLAIM/RETURN/REVIEW; tiers T0/T1/T2 | CTO + Carlos | Vigente |
| 6 | 2026-11-09 | Autoridad de ejecución única: Codex ejecuta; Antigravity diagnostica y recomienda (B1 del CTO) | Carlos | Vigente |
| 7 | 2026-11-09 | T2 por perímetro (proveedor, modelo, presupuesto, periodo) como L4_DECISION (B2 del CTO) | Carlos | Vigente |
| 8 | 2026-11-09 | Secretos solo en 1Password: `op run` con referencias `op://` y SDK con service account de alcance mínimo | Carlos | Vigente |
| 9 | 2026-11-09 | Agentes empleados Builder → Tester → Scribe en secuencia; máximo 1 a la vez en LT01; sin Ollama | CTO + Antigravity | Vigente |
| 10 | 2026-11-09 | Descartado: ampliar la superficie de Antigravity a `harness/` (choca con la decisión 6) | Carlos | Descartada |
| 11 | 2026-11-09 | Pendiente: cómo se proyecta el demo; un túnel público es T2 | Carlos | Abierta |
| 12 | 2026-11-09 | Dos fases: Fase 0 prototipo solo con suscripción de Codex (sin API ni secretos); Fase 1 funcional con API de OpenAI pagada por token + 1Password. 1Password queda en espera hasta Fase 1 | Carlos | Vigente |
| 13 | 2026-11-09 | Frontera producto / nodo: Codex es el único ejecutor de código del MVP; Antigravity opera el entorno LT01 (diagnóstico, instalación, configuración, preflight) dentro de autorizaciones L4, sin producto ni T2 implícito. Reemplaza el alcance de #4, #6 y #10 solo en lo que toca a operar el nodo; esas filas siguen vigentes para el producto | Carlos (vía CTO) | Vigente |
| 14 | 2026-11-09 | Aislamiento/lock de sesiones T1 + revisión cruzada: CLAIM declara SESSION_ID/WORKTREE_PATH/BRANCH/START_PIN/LOCKED_PATHS/OWNER; una escritora por superficie; productor en pausa tras RETURN; Cursor (vía Grok) revisa read-only el SHA exacto sin escribir la rama del productor. Originado en colisión LT-01 Issue #2 / PR #4 (CTO DOC_REQUEST) | Carlos (vía CTO) | Vigente |
| 15 | 2026-11-10 | `lesson.v2` convive con `lesson.v1`: el alcance nuevo es el tipo de documento (`b2b_document` + `doc_type` + `rule_type`), no el `note_id`. El writer stub de `src/scribe_b2b.py` prueba el mecanismo y los controles; no es evidencia de calidad de un LLM | Spec WOW aprobado por Carlos | Vigente |
| 16 | 2026-12-09 | v2 (DevFest 2026): Devin escribe el código en PRs acotados, dirigido y revisado por Frank. Claude acompaña a Carlos en producto, negocio y specs, sin escribir código de producto. Las decisiones 4, 6 y 13 siguen vigentes para v1. Asientos de v2 en `docs/v2/EQUIPO.md` | Carlos | Propuesta |
| 17 | 2026-12-09 | Rama de integración de v2: `feat/v2-devfest-devin`. Ahí hacen merge Carlos o Frank; solo Carlos lleva la rama a `main`, después del demo. La v1 del hackathon de noviembre queda congelada en `v1.0.0-kavak-openai` | Carlos | Propuesta |
| 18 | 2026-12-09 | Coordinación de v2 en Issues + Project; una misión por Issue con la plantilla «Misión v2». Se mantienen CLAIM, RETURN y REVIEW; el RELEASE lo emiten Carlos o Frank | Carlos | Propuesta |
| 19 | 2026-12-09 | Marisol es la dueña del dominio ISO y la aprobadora humana del demo. Su caso entra al repo en versión ficticia: sin datos reales ni texto de normas de pago | Carlos | Propuesta |
| 20 | 2026-12-09 | Stack base de v2: TypeScript en Node 26 (ejecución nativa de TS, sin compilar), solo módulos integrados (`node:http`, `node:sqlite`, `node:test`, `node:crypto`), sin `node_modules`. Todo v2 vive en `v2/` y corre en local en LT-01. El motor de lecciones se porta a TS; el código Python de v1 (`src/`, `experiments/`) queda como registro y sus pruebas siguen igual. Reemplaza la propuesta FastAPI del plan inicial | Carlos | Propuesta |
| 21 | 2026-12-09 | Pendiente: proveedor del modelo de lenguaje para el chat de Marisol (perímetro T2: proveedor, modelo, presupuesto, periodo). Mientras tanto el chat tiene un modo sin modelo para pruebas y como respaldo del demo | Carlos | Abierta |
| 22 | 2026-12-09 | Motor genérico + paquetes de reglas (`rulepack.v1`): las reglas de Calidad viven en JSON por tipo de documento, no en el código. Cambiar o agregar un documento es escribir un paquete | Carlos | Vigente |
| 23 | 2026-12-09 | Documento provisional del demo: reporte 8D (`reporte_8d`), con 3 reglas provisionales (D3 contención cuantificada, D4 causa de ocurrencia y de no detección, D7 AMEF y plan de control actualizados). Marisol lo confirma o ajusta en la entrevista base; si cambia, solo cambia el paquete | Carlos | Reemplazada por la 24 (el 8D queda como prueba técnica, fuera del demo) |
| 24 | 2026-12-09 | Documento del demo: reporte de no conformidad (`rnc_calidad`) con acción correctiva y plan de reacción, elegido y aprobado por Marisol en la entrevista base (PR #33). El demo muestra solo el RNC; la aprobadora aparece como «Marisol», sin apellido. 3 reglas: documento vigente en piso con copias obsoletas retiradas (`RNC-DOC-01`), AMEF y plan de control actualizados (`RNC-AMEF-01`) y plan de reacción con parámetros (`RNC-REAC-01`), más una compuerta de cierre: no se cierra sin validar la eficacia con evidencia objetiva. El paquete `reporte_8d` se conserva como prueba técnica, fuera del demo | Carlos (con Marisol) | Vigente |
