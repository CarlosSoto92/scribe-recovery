# Equipo v2 · DevFest 2026 CDMX

> Hackathon de Devin, DevFest 2026 CDMX, 9 dic 2026. Esta página dice quién es quién en v2 y qué le toca a cada quien. La v1 quedó congelada en el tag `v1.0.0-kavak-openai`. Su squad sigue documentado en [SQUAD.md](../SQUAD.md).

El plan del día y las misiones están en [PLAN.md](PLAN.md). Las decisiones de v2 son las filas 16 a 19 de [DECISIONS.md](../DECISIONS.md).

## Asientos

| Asiento | GitHub | Qué le toca | Carpetas que le pertenecen | Entrega hoy | Su trabajo lo revisa |
|---|---|---|---|---|---|
| **Carlos** · Producto / L4 | @CarlosSoto92 | Alcance del MVP, criterios de aceptación, autorizaciones T2, merge a `main`, demo de 3 min | Todo. Dueño único de `docs/demo/` y `docs/corrige/` (demo pública v1) | Alcance, guion del demo, `L4_DECISION` cuando haga falta | — |
| **Frank** · Dev / agentes | @Francisco-Frias | Arquitectura del backend e integraciones; redacta y delega misiones a Devin; revisa PRs; merge a la rama de integración | Revisión de `src/` y `api/` | Specs de las misiones de Devin y `REVIEW` de los PRs | Carlos |
| **Fernando** · n8n + Gemini | @5618440548 | Flujos visuales: entrada de notas, aviso de lecciones por aprobar; consume la API por HTTP/JSON | `docs/v2/n8n/` (workflows exportados y guía) | Workflow de n8n funcionando contra la API | Frank |
| **Marisol** · Calidad / ISO | pendiente de acceso | Documento industrial objetivo, 3 reglas ISO típicas, trazabilidad de aprobación; **aprobadora humana** en el demo | `docs/v2/dominio/` | Caso ficticio y las 3 reglas; aprobar o rechazar lecciones en vivo | Carlos y Frank |
| **Claude** · LT-01 | cuenta de laboratorio del nodo | Contrato (`lesson.v3` y OpenAPI), motor de reglas, integración y prueba de humo en LT-01 | `src/scribe_iso.py`, `experiments/test_iso_*.py`, `docs/v2/CONTRATO.md`, `docs/v2/*.md` de gobernanza | Contrato congelado, motor con pruebas, guion de curl | Frank |
| **Devin** · PRs acotados | GitHub App de Devin | API, almacenamiento, página de aprobación, pruebas de la API | `api/**` | Un PR por misión, con su spec | Frank |

En pausa durante v2: Codex, CTO Sintético, Hack Ops, Cursor y Antigravity. Sus asientos de v1 siguen en [SQUAD.md](../SQUAD.md). Carlos puede reactivarlos con una fila nueva en `DECISIONS.md`.

## Qué no toca nadie

- `docs/demo/` y `docs/corrige/`: preservan la demo pública v1.0.0. Solo Carlos.
- `experiments/results/eval_b2b.json` y `experiments/eval_b2b.py`: las pruebas regeneran `docs/corrige/index.html` a partir de ellos. Si cambian, cambia la demo pública.
- `src/scribe_b2b.py` y `lesson.v2`: v2 se construye al lado, sin modificarlos.
- Secretos, prompts internos, datos de clientes o documentos reales. El caso de Marisol entra al repo en versión ficticia, sin copiar texto de normas de pago.

## Cómo fluye una misión en v2

```mermaid
flowchart LR
    C["Carlos o Frank<br/>RELEASE en el Issue"] --> O["Dueño<br/>CLAIM"]
    O --> PR["PR contra<br/>feat/v2-devfest-devin<br/>+ RETURN"]
    PR --> R["Revisor<br/>REVIEW: PASS o CORRECCIÓN"]
    R -->|CORRECCIÓN| O
    R -->|PASS| M["Carlos o Frank<br/>merge a integración"]
    M -->|después del demo| L4["Carlos<br/>merge a main"]
```

1. **Una misión = un Issue**, con la plantilla «Misión v2», la etiqueta `v2` y una etiqueta `dueño:*`. El Issue lleva los archivos permitidos y el comando de verificación.
2. **RELEASE:** Carlos o Frank liberan la misión en el Issue.
3. **CLAIM:** el dueño comenta qué rama y qué archivos aparta. Una sola persona o agente escribe cada carpeta.
4. **RETURN:** el PR va contra `feat/v2-devfest-devin` y sigue la plantilla de PR.
5. **REVIEW:** lo hace alguien distinto de quien escribió. Si es CORRECCIÓN, se arregla en el mismo PR.
6. **Merge:** Carlos o Frank hacen merge a la rama de integración. Solo Carlos lleva la rama a `main`, después del demo.

El formato de CLAIM, RETURN y REVIEW es el de [SQUAD_PROTOCOL.md](../SQUAD_PROTOCOL.md), salvo que el RELEASE lo emiten Carlos o Frank en lugar del CTO Sintético.

## Riesgo y autorizaciones (T2)

Lo que sigue necesita el ok de Carlos, acción por acción, como `L4_DECISION` en el Issue:

- **Exponer la API a internet**, por ejemplo un túnel para que llegue n8n en la nube. Es la decisión 11, que sigue abierta.
- **Llamar a Gemini o a otro proveedor de modelos** con llave. Necesita su propio perímetro: proveedor, modelo, presupuesto y periodo.
- **Usar datos reales** de cualquier tipo.

Las llaves viven en 1Password, como dice [AGENTS.md](../../AGENTS.md). Nunca van en el repo, en n8n exportado ni en comentarios.

## Condiciones de LT-01

- Un solo agente escribiendo a la vez en el nodo.
- Los servidores de prueba se cierran al terminar.
- Nada de modelos locales.

Devin trabaja en su propia nube y no ocupa memoria de LT-01.
