# Siguientes pasos

Lo que el equipo propone a partir del experimento del RSI Hackathon. Este repo queda como registro: estos pasos irían en un experimento nuevo, con su propio repo o rama.

Cada paso sale de un límite que ya está escrito en [LIMITATIONS.md](LIMITATIONS.md) o de lo que la [nota del experimento](NOTA_EXPERIMENTO.md) dice que probaríamos después.

## 1. Más modelos, además de Codex

**Hoy:** un modelo, una versión, un día y un operador ([límite 5](LIMITATIONS.md)).

**Paso:** repetir la misma tarea con más escritores y familias de modelos, e incluir una condición de revisión cruzada entre familias: que un modelo revise lo que escribió otro.

## 2. Medir con personas, además de las reglas automáticas

**Hoy:** dos revisores basados en regex ([límite 2](LIMITATIONS.md)). Una paráfrasis correcta puede fallar y una copia literal puede pasar.

**Paso:** calibrar el checker con etiquetas humanas y medir cuánto coinciden el revisor automático y las personas.

## 3. Aprobaciones reales y datos más parecidos a los de una empresa

**Hoy:** la aprobación de los ejemplos es simulada ([límite 7](LIMITATIONS.md)), las notas las escribimos nosotros ([límite 1](LIMITATIONS.md)) y el formato esperado ya viene en el dato.

**Paso:** que personas reales aprueben o retiren las lecciones, y usar notas con datos crudos, donde el formato esperado no venga ya en el dato. Sin datos de clientes en este repo público.

## 4. Muchas lecciones: recuperar la correcta (RAG)

**Hoy:** hay una lección por tipo de documento ([límite 6](LIMITATIONS.md)) y el sistema no usa RAG ni embeddings ([arquitectura](ARCHITECTURE.md)).

**Paso:** cuando se acumulen muchas lecciones, recuperar las que aplican a cada documento con generación aumentada por recuperación (RAG) y medir qué pasa cuando dos lecciones se pisan. Es una de las preguntas abiertas del [README](../README.md#feedback-que-buscamos).

## 5. Preregistrar

**Paso:** escribir hipótesis, criterios y análisis antes de correr, para que ningún revisor se ajuste después de ver los resultados, como pasó con el revisor tolerante.

## Lo que dice la investigación

«Corrige una vez» cambia lo que el modelo recibe, no sus pesos. Ese camino tiene literatura:

| Trabajo | Idea | Referencia |
| --- | --- | --- |
| Reflexion (Shinn et al., NeurIPS 2023) | El agente reflexiona en texto sobre sus fallas y guarda esa reflexión como memoria para el siguiente intento | [arXiv:2303.11366](https://arxiv.org/abs/2303.11366) |
| Dynamic Cheatsheet (Suzgun et al., EACL 2026) | Una memoria externa guarda, durante el uso, las estrategias que funcionaron; sin reentrenar | [arXiv:2504.07952](https://arxiv.org/abs/2504.07952) |
| ACE, Agentic Context Engineering (Zhang et al., ICLR 2026) | El contexto es un manual que crece con generación, reflexión y curaduría; advierte que reescribirlo una y otra vez borra detalles | [arXiv:2510.04618](https://arxiv.org/abs/2510.04618) |
| RAG (Lewis et al., NeurIPS 2020) | Recuperar el texto relevante antes de generar | [arXiv:2005.11401](https://arxiv.org/abs/2005.11401) |

**La diferencia de nuestra propuesta:** una persona aprueba cada lección antes de que entre. En esos trabajos, la memoria la cura el propio sistema.

**Paso:** comparar «Corrige una vez» contra una memoria curada por el modelo, con la misma tarea y la misma vara de medir. Así se sabría cuánto aporta la aprobación humana y cuánto cuesta.
