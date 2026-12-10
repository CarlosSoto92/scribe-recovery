# Scribe/Recovery

**Corrige una vez. La IA lo recuerda si tú lo apruebas.**

Scribe/Recovery v2 convierte correcciones de Calidad en reglas aprobadas y reutilizables para reportes de no conformidad en manufactura. Se desarrolló para DevFest CDMX en diciembre de 2026.

[Release v2.0.0](https://github.com/CarlosSoto92/scribe-recovery/releases/tag/v2.0.0) · [Mapa del proyecto](https://carlossoto92.github.io/scribe-recovery/gobierno/) · [Guion del demo](docs/v2/DEMO.md) · [Licencia MIT](LICENSE)

## Cómo funciona

1. La persona de Calidad corrige un reporte desde el chat. El sistema propone una lección a partir de esa corrección.
2. Calidad aprueba la lección. Queda registrado quién la aprobó, cuándo y por qué.
3. El motor aplica la regla a los siguientes reportes del mismo tipo. Si cambia el proceso, Calidad puede retirarla y consultar el historial.

En el caso ficticio de DevFest, el primer reporte empieza con **0 de 3 reglas cumplidas**. Después de aprobar las lecciones, un reporte nuevo cumple **3 de 3** desde su primer borrador. El cierre exige evidencia de eficacia de la acción correctiva.

## Pruébalo en local

Requiere **Node.js 26**. El modo por palabras clave funciona con los casos ficticios incluidos y sin credenciales.

```bash
node v2/src/server/main.ts
```

Abre [el chat local](http://127.0.0.1:8787/) y sigue el [guion del demo](docs/v2/DEMO.md). El servidor guarda las lecciones en un archivo SQLite fuera del repositorio.

```bash
node --test v2/test/
bash v2/scripts/smoke.sh
```

El [contrato HTTP](v2/contract/openapi.json), la [especificación](docs/v2/SPEC.md) y el [flujo de n8n](docs/v2/n8n/README.md) describen cómo conectar otros clientes. El motor determinista aplica las reglas aprobadas y exporta una skill versionada. El adaptador de modelos interpreta el lenguaje natural y propone una regla del paquete.

## Agradecimientos

Gracias a **Frank (Francisco Frías)** por dirigir el desarrollo de v2 con Devin y revisar las integraciones, a **Fernando** por el flujo de n8n y a **Marisol** por aportar el criterio de Calidad, validar las reglas del reporte y definir qué evidencia hace falta para cerrarlo. **Carlos Soto** llevó producto y las decisiones del proyecto.

**Devin** implementó v2 bajo la dirección de Frank. **Claude** acompañó a Carlos en producto, especificación y gobernanza. Gracias a **GDG CDMX** por el espacio para construir el prototipo. [Equipo y contribuciones](docs/v2/EQUIPO.md)

## El experimento original

Scribe/Recovery empezó en el **RSI Hackathon de Kavak, OpenAI y Primero AI** en noviembre de 2026. Gracias al equipo de ese primer sprint por construir y documentar la prueba que dio origen a v2.

[Release v1.0.0 del RSI Hackathon](https://github.com/CarlosSoto92/scribe-recovery/releases/tag/v1.0.0-kavak-openai) · [Demo original](https://carlossoto92.github.io/scribe-recovery/demo/) · [Caso «Corrige una vez»](https://carlossoto92.github.io/scribe-recovery/corrige/) · [Retrospectiva de v1](docs/RETRO.md)

<details>
<summary>Leer el registro técnico y los resultados de v1</summary>

[Nota de laboratorio del experimento: resultados y límites](docs/NOTA_EXPERIMENTO.md).

MIT · [demo](docs/corrige/index.html) · [cómo probarlo](#para-expertos)

## En 30 segundos

¿Cuál es el error que le corriges a la IA una y otra vez?

Cada semana el mismo documento sale con el mismo error. Alguien lo corrige a mano. A la semana siguiente, otra vez.

Scribe guarda esa corrección como una lección. Recovery solo la usa si una persona la aprueba. El documento siguiente, del mismo tipo, ya sale con el arreglo. No hace falta reentrenar.

Tú decides qué aprende la IA. Puedes aprobar la lección y puedes retirarla.

[Ver el caso de las cotizaciones](docs/corrige/index.html)

![Cotización ficticia de la semana 2, ya con vigencia y pago](docs/assets/corrige-escritorio.png)

La empresa, los clientes y las cifras son inventados. En cada hoja dice FICTICIA.

## RSI, traducido

*Recursive self-improvement* (RSI) es una IA que mejora a partir de sus propios errores. Laboratorios de frontera como Anthropic, OpenAI y Google DeepMind la estudian, en otra liga.

El reto del RSI Hackathon de Kavak, OpenAI y Primero AI fue más aterrizado: mostrar, usando solo Codex, cómo se vería un pedacito de eso en un negocio como el de Kavak.

En tu día a día, RSI se traduce así: que lo que ya le corregiste a la IA no se vuelva a repetir. Este repo lo prueba con una sola idea, «Corrige una vez».

## El arnés

En el hackathon el equipo se dividió en dos. Una parte trabajó con las herramientas de Codex: modo plan, modo objetivo, MCP y más. Carlos construyó el arnés: lo que se arma alrededor del modelo. En inglés le dicen *harness*. Este repo es ese arnés, y lo fuimos avanzando durante el hackathon. El modelo se quedó igual; lo que mejoró fue todo lo que lo rodea.

| Pieza del arnés | Dónde vive en este repo |
| --- | --- |
| Instrucciones | [AGENTS.md](AGENTS.md), los asientos de [docs/SQUAD.md](docs/SQUAD.md) y los [playbooks](docs/playbooks/README.md) |
| Herramientas | Los scripts de [experiments/](experiments/README.md): evaluar, grabar las corridas de Codex y exportar la demo |
| Memoria | Las lecciones: cada corrección aprobada queda en un registro que solo se agrega ([arquitectura](docs/ARCHITECTURE.md)) |
| Revisiones | Una persona aprueba o retira cada lección, los checkers miden cada documento y otro agente revisó el código y encontró fallas reales ([retrospectiva](docs/RETRO.md)) |

## La historia, en un cartel

Una corrección aprobada, el experimento y sus límites, explicados para tu negocio.
[Lee la historia en un cartel](docs/historia/index.html).

## Resultados

Lo que se mide es si el documento trae lo que la casa pidió (una vigencia, una referencia, un folio). No es una nota de “qué tan bien escribe”.

**El resultado primario es el de Codex con el revisor estricto.** En la propuesta técnica, la regla era citar la ficha junto a cada cifra: sin la lección la cumplieron 0/6 documentos y con la lección aprobada, 5/6. En todas las corridas, el cumplimiento pasó de 10/30 (33.3 %) a 19/30 (63.3 %). La empresa es ficticia y hay un solo modelo.

**Codex (codex-cli 0.167, suscripción ChatGPT)**: N = 65 corridas (30 B−, 30 B+ y 5 C3). Cada repetición cuenta como un ensayo; se empareja por (doc_type, case, rep).

CLI exacto: 0.167.0. Fecha UTC: 2026-11-10T12:58:24.523613Z. Operador: Hack Ops. Fuente: `codex-20261110`.

El **revisor estricto** es el primario y conserva sus cifras. El **revisor tolerante** acepta markdown, tablas y el folio sin prefijo; sigue exigiendo las cifras y unidades de la nota, la cita junto al valor y la ausencia de promesas afirmativas.

El revisor tolerante se escribió después de ver estas 65 salidas y no estuvo preregistrado: es un análisis post hoc y un techo optimista; el revisor estricto sigue siendo el resultado primario.

| Condición | Revisor estricto (primario) | Tasa | Wilson 95 % | Revisor tolerante | Tasa | Wilson 95 % |
| --- | --- | --- | --- | --- | --- | --- |
| B- | 10/30 | 33.3 % | 19.2 % – 51.2 % | 24/30 | 80.0 % | 62.7 % – 90.5 % |
| B+ | 19/30 | 63.3 % | 45.5 % – 78.1 % | 30/30 | 100.0 % | 88.6 % – 100.0 % |
| C3 | 2/5 | 40.0 % | 11.8 % – 76.9 % | 4/5 | 80.0 % | 37.6 % – 96.4 % |

Signos bilaterales, pares por (doc_type, case, rep); los empates no entran.

| Revisor | Mejoran | Empeoran | Empatan | n sin empates | p bilateral |
| --- | --- | --- | --- | --- | --- |
| Revisor estricto (primario) | 11 | 2 | 17 | 13 | 0.0224609375 |
| Revisor tolerante | 6 | 0 | 24 | 6 | 0.03125 |

C3 usa la skill de OTRO tipo de documento. Se mide cumplimiento; no es el control de texto idéntico al stub ni demuestra ausencia de regresión.

Stub determinista: 0/15 → 15/15; Codex: 10/30 → 19/30. En esta grabación Codex sale peor que el writer determinista con lección. El stub tiene el arreglo codificado; esta comparación no prueba calidad general de un modelo.

B+ con revisor estricto: 19/30; con revisor tolerante: 30/30. El tolerante mejora la tasa. De los fallos B+ estrictos, 11 son falso negativo del checker y 0 siguen como fallo del modelo. La etiqueta «falso negativo del checker» es automática: «falla el estricto y pasa el tolerante»; no es una revisión humana independiente. El revisor L4 revisó los 11 casos B+ el 2026-11-10 y coincidió en lo general; eso no convierte la etiqueta en un dictamen editorial ni demuestra calidad general.

| Tipo | B- estricto | B- tolerante | B+ estricto | B+ tolerante | C3 estricto | C3 tolerante |
| --- | --- | --- | --- | --- | --- | --- |
| Cotización | 1/6 | 6/6 | 6/6 | 6/6 | 0/1 | 1/1 |
| Propuesta técnica | 0/6 | 0/6 | 5/6 | 6/6 | 0/1 | 0/1 |
| Ficha técnica | 1/6 | 6/6 | 0/6 | 6/6 | 0/1 | 1/1 |
| Reporte a cliente | 6/6 | 6/6 | 6/6 | 6/6 | 1/1 | 1/1 |
| Respuesta de soporte | 2/6 | 6/6 | 2/6 | 6/6 | 1/1 | 1/1 |

Revisor estricto (primario): en ficha_tecnica, B+ sale peor que B-: 1/6 → 0/6. El checker es un regex; estos números no identifican la causa.

Los fallos que persisten con el tolerante son las propuestas técnicas B− y una propuesta técnica C3: faltan referencias junto a las cifras. Cada fallo estricto está clasificado en el JSON y en la evaluación completa. «Fallo del modelo» indica que el fallo persiste con el tolerante. Son etiquetas automáticas, no dictámenes editoriales; la revisión L4 de los 11 casos B+ el 2026-11-10 coincidió en lo general y no demuestra calidad general.

Muestra pequeña: una versión del CLI, un día y un operador. Generación no determinista; las repeticiones de una misma nota no son del todo independientes. El checker es un regex y no mide calidad editorial general.

**Demostración del mecanismo, sin modelo.** Estos números son del **writer de demostración (determinista)**: el fallo y el arreglo están escritos a propósito, para ver el mecanismo. No son de un modelo.

| | Sin lección | Con lección |
| --- | --- | --- |
| Documentos que cumplen, de 15 casos nuevos | 0/15 | 15/15 |
| Porcentaje | 0.0 % | 100.0 % |
| Intervalo de Wilson 95 % | 0.0 % – 20.4 % | 79.6 % – 100.0 % |

Esos 15 son las semanas 2, 3 y 4 de cada tipo. La semana 1 no entra: ahí nació la lección. 15 mejoran y 0 empeoran.

El detalle está en [docs/EVAL.md](docs/EVAL.md). Los límites, en [docs/LIMITATIONS.md](docs/LIMITATIONS.md).

## Siguientes pasos

Lo que proponemos, a partir de lo que aprendimos. El detalle y las referencias están en [docs/SIGUIENTES_PASOS.md](docs/SIGUIENTES_PASOS.md).

1. Probarlo con más modelos, además de Codex.
2. Medir con personas, además de los checkers regex.
3. Aprobaciones de personas reales y datos más parecidos a los de una empresa.
4. Cuando haya muchas lecciones, recuperar la correcta para cada documento (RAG).
5. Preregistrar hipótesis, criterios y análisis antes de correr.

Este repo queda como registro; esos pasos irían en un experimento nuevo.

## Para expertos

Una lección tiene versión, estado y alcance. El alcance nuevo (`lesson.v2`) es el **tipo de documento**, no una nota concreta. La de la semana 1 vale para las semanas siguientes del mismo tipo, y no para otro tipo. `lesson.v1` sigue igual.

```mermaid
flowchart LR
  N[Nota] --> W{Writer}
  L[Lección approved] --> W
  W -->|demostración, determinista| T[Texto]
  W -->|Codex, 65 corridas grabadas| T
  T --> C[Checker]
  H[Persona] -->|aprueba o retira| L
```

Estados: propuesta, aprobada, rechazada o retirada. Solo la aprobada entra al writer. En el stub, propuesta, rechazada y retirada dejan el texto como si no hubiera lección; una lección de otro tipo tampoco lo cambia. El control C3 de Codex mide cumplimiento con una skill de otro tipo, sin exigir texto idéntico.

La evaluación del stub usa 20 notas sintéticas (5 tipos × 4 casos). Mide los 15 casos que no sirvieron para crear la lección. Compara sin lección y con lección, más cuatro controles: propuesta, rechazada, tipo equivocado y documento sin lección propia. La estadística es un conteo, un intervalo de Wilson al 95 % y una prueba exacta de signos. En el stub, la p bilateral de 15 mejoras y 0 empeoras es 0.00006103515625. Las tasas de Codex cuentan cada repetición de esos casos por separado, con el control C3 descrito arriba.

### Cómo reproducir

```bash
python3 -m unittest discover -s experiments
python3 experiments/eval_b2b.py --writer stub
python3 experiments/eval_b2b.py --replay experiments/recorded/codex-20261110
python3 experiments/export_static_demo.py
```

No piden red ni API key. El último comando regenera `docs/corrige/index.html` y no toca la demo anterior en `docs/demo/`.

Las corridas de Codex ya están grabadas. El replay verifica sus hashes, calcula las tasas y actualiza el JSON y `docs/EVAL.md` sin volver a generar documentos. `--writer stub` conserva el bloque `codex_recorded`. El exportador lee ese JSON para regenerar la demo. El plan para una futura grabación, sin llamar a Codex, es `python3 experiments/record_codex_runs.py --dry-run --controls`.

### Límites, en corto

Las notas sintéticas y el stub los escribimos nosotros; las salidas grabadas las generó Codex. Cada checker es un regex: el estricto busca literales; el tolerante admite formas acotadas y negaciones simples inmediatas. Una paráfrasis correcta aún puede fallar y una copia literal puede pasar. Las reglas no se adivinan: miden si se sigue la lección, no si el modelo “sabe”. La muestra es pequeña y las repeticiones de una nota no son del todo independientes. Solo se grabó una versión, un día y un operador; la generación no es determinista. La aprobación de estos ejemplos es simulada. Más detalle en [docs/LIMITATIONS.md](docs/LIMITATIONS.md).

### Feedback que buscamos

1. ¿Cuál es el error que le corriges a la IA una y otra vez, y cómo haces para no volver a corregirlo?
2. ¿La regla que medimos es una corrección que tú repetirías en un documento real?
3. ¿El checker castiga paráfrasis que para ti estarían bien?
4. ¿Qué debería pasar si dos lecciones se pisan?
5. ¿Quince casos te alcanzan para creerle a un modelo, o solo al mecanismo?
6. ¿Qué faltaría para que esto te sirviera en una operación de verdad?

Se responde en los comentarios del [post de LinkedIn sobre este experimento](https://www.linkedin.com/feed/update/urn:li:activity:7534205241161060352/). Los Issues del repo están desactivados: el experimento terminó y el repo queda como registro. Cómo escribir, y qué no enviar: [CONTRIBUTING.md](CONTRIBUTING.md).

Arquitectura: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Cómo se construyó

Proyecto del RSI Hackathon Kavak × OpenAI × Primero AI, 9 noviembre 2026, CDMX. Repo público MIT.

Codex escribió el producto en `codex exec`, un escritor por misión, sin red ni commit desde el sandbox. El operador hizo push y merge. Otro agente revisó y encontró fallas reales. Este párrafo cuenta el método; no trae prompts internos. Cómo nos dividimos y dónde vive cada pieza: [El arnés](#el-arnés).

Los asientos y el protocolo, para quien opera el repo: [AGENTS.md](AGENTS.md), [docs/SQUAD.md](docs/SQUAD.md), [docs/SQUAD_PROTOCOL.md](docs/SQUAD_PROTOCOL.md).

La demo anterior del hackathon sigue en [docs/demo/](docs/demo/index.html). Su URL pública no cambia.

## Retrospectiva

Qué se logró, qué no, y qué se improvisó: [docs/RETRO.md](docs/RETRO.md).

## Referencia OpenAI

Guías del proyecto para Codex y para la evidencia: [docs/openai/README.md](docs/openai/README.md). Docs MCP sigue documentado ahí como no conectado.

## Licencia

[MIT](LICENSE) · Copyright (c) 2026 Carlos Soto Santis

## Frontera de IP

Este repo público contiene el mecanismo y datos sintéticos. No incluye System Card, prompts internos, datos de clientes ni protocolos privados.

</details>
