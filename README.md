# Scribe/Recovery

**Corrige una vez. La IA lo recuerda si tú lo apruebas.**

Scribe/Recovery v2 convierte correcciones de Calidad en reglas aprobadas y reutilizables para reportes de no conformidad en manufactura. Se desarrolló para DevFest CDMX en diciembre de 2026.

**Estado:** proyecto terminado. Queda como registro público del experimento, y solo recibe correcciones de enlaces o de errores.

**[Prueba la idea en el navegador](https://carlossoto92.github.io/scribe-recovery/corrige/)**, sin instalar nada. Es la demo de la primera versión, con cotizaciones y otros documentos ficticios. El caso de Calidad de v2 se corre en local.

[Releases](https://github.com/CarlosSoto92/scribe-recovery/releases) · [Mapa del proyecto](https://carlossoto92.github.io/scribe-recovery/gobierno/) · [Guion del demo](docs/v2/DEMO.md) · [Licencia MIT](LICENSE)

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

## Límites

- **Datos ficticios.** La empresa, los folios y las cifras de los reportes son inventados.
- **El paso de 0 a 3 reglas prueba el mecanismo.** Con las reglas aprobadas, el motor las aplica siempre porque es determinista. No mide la calidad de un modelo ni un beneficio en una planta.
- **El revisor automático busca patrones de texto.** Comprueba que la evidencia esté escrita, no que sea verdadera. Eso le toca a una persona.
- **No es un sistema de producción.** No tiene cuentas de usuario: el nombre de quien aprueba se escribe en la pantalla. El servidor solo escucha en la propia computadora.
- **No sustituye una auditoría** ni acredita el cumplimiento de una norma.

Los límites del experimento original están en [docs/LIMITATIONS.md](docs/LIMITATIONS.md).

## Agradecimientos

Gracias a **Frank (Francisco Frías)** por dirigir el desarrollo de v2 con Devin y revisar las integraciones, a **Fernando** por el flujo de n8n y a **Marisol** por aportar el criterio de Calidad, validar las reglas del reporte y definir qué evidencia hace falta para cerrarlo. **Carlos Soto** llevó producto y las decisiones del proyecto.

**Devin** implementó v2 bajo la dirección de Frank. **Claude** acompañó a Carlos en producto, especificación y gobernanza. Gracias a **GDG CDMX** por el espacio para construir el prototipo. [Equipo y contribuciones](docs/v2/EQUIPO.md)

[Archivo de versiones anteriores](docs/archivo/README-v1.md)
