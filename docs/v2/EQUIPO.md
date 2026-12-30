# Equipo v2 · DevFest 2026 CDMX

> Hackathon de Devin, DevFest 2026 CDMX, 9 dic 2026. Esta página dice quién es quién en v2 y qué le toca a cada quien. La v1 quedó congelada en el tag `v1.0.0-kavak-openai`. Su squad sigue documentado en [SQUAD.md](../SQUAD.md).

> **Proyecto terminado.** Esta página describe cómo trabajó el equipo el día del evento. La rama `feat/v2-devfest-devin` entró a `main` con el PR #48 y se borró. Codex cubrió a Claude al final del día (decisión 26). Las reglas de hoy están en [AGENTS.md](../../AGENTS.md).

Todo empieza con el descubrimiento: [DESCUBRIMIENTO.md](DESCUBRIMIENTO.md). El plan del día y las misiones están en [PLAN.md](PLAN.md). Las decisiones de v2 son las filas 16 a 20 de [DECISIONS.md](../DECISIONS.md).

## Asientos

| Asiento | GitHub | Qué le toca | Carpetas que le pertenecen | Entrega hoy | Su trabajo lo revisa |
|---|---|---|---|---|---|
| **Carlos** · Producto / L4 | @CarlosSoto92 | Alcance del MVP, criterios de aceptación, autorizaciones T2, merge a `main`, demo de 3 min | Todo. Dueño único de `docs/demo/` y `docs/corrige/` (demo pública v1) | Alcance, guion del demo, `L4_DECISION` cuando haga falta | — |
| **Frank** · Dev / agentes | @Francisco-Frias | **Dueño técnico de v2.** Dirige a Devin: le pasa cada misión, revisa sus PRs y hace merge a la rama de integración. Arquitectura e integraciones | `v2/` (todo el código, vía Devin) | Las sesiones de Devin y el `REVIEW` de cada PR | Carlos |
| **Fernando** · n8n + Gemini | @5618440548 | Flujos visuales: entrada de notas, aviso de lecciones por aprobar; consume la API por HTTP/JSON | `docs/v2/n8n/` (workflows exportados y guía) | Workflow de n8n funcionando contra la API | Frank |
| **Marisol** · Calidad / ISO | @marsoll23-glitch | Documento industrial objetivo, 3 reglas ISO típicas, trazabilidad de aprobación; **aprobadora humana** en el demo | `docs/v2/dominio/` | Caso ficticio y las 3 reglas; aprobar o rechazar lecciones en vivo | Carlos y Frank |
| **Claude** · producto | cuenta de laboratorio del nodo | Con Carlos: producto e idea de negocio. Consolida la SPEC, escribe las specs de los Issues para Devin y revisa que cada PR cumpla la SPEC. **No escribe código de producto** | `docs/v2/*.md` (SPEC, producto, gobernanza) | SPEC consolidada, specs de los Issues, `docs/v2/PRODUCTO.md` | Carlos |
| **Devin** · PRs acotados | Devin desde la MacBook de Frank; sus commits salen como «DataRuben» | **Todo el código de v2:** contrato, motor de lecciones y skills, servidor, chat de Marisol, pruebas y prueba de humo | `v2/**` | Un PR por misión, con su spec | Frank |

En pausa durante v2: Codex, CTO Sintético, Hack Ops, Cursor y Antigravity. Sus asientos de v1 siguen en [SQUAD.md](../SQUAD.md). Carlos puede reactivarlos con una fila nueva en `DECISIONS.md`.

## Qué no toca nadie

- `docs/demo/` y `docs/corrige/`: preservan la demo pública v1.0.0. Solo Carlos.
- `experiments/results/eval_b2b.json` y `experiments/eval_b2b.py`: las pruebas regeneran `docs/corrige/index.html` a partir de ellos. Si cambian, cambia la demo pública.
- El código Python de v1 (`src/`, `experiments/`): v2 se construye en TypeScript dentro de `v2/`, sin modificarlo (decisión 20).
- Secretos, prompts internos, datos de clientes o documentos reales. El caso de Marisol entra al repo en versión ficticia, sin copiar texto de normas de pago. Marisol aparece solo con su nombre, nunca con su apellido.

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

Devin trabaja en su propia nube y no ocupa memoria de LT-01. Su máquina necesita Node 26 para correr las pruebas.

El stack de v2 es TypeScript en Node 26, sin dependencias, y corre en local (decisión 20; detalle en [PLAN.md](PLAN.md)). El servidor escucha en `127.0.0.1`. Si n8n corre en el mismo LT-01, no hace falta exponer nada. Abrirlo a la red del evento o a internet es T2.
