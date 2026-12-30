# Cómo contribuir

El proyecto está terminado. Son bienvenidos los avisos de errores y de enlaces rotos; no se planean funciones nuevas.

Para reportar un problema o proponer una mejora de Scribe/Recovery v2, abre un [Issue en GitHub](https://github.com/CarlosSoto92/scribe-recovery/issues). Incluye el caso ficticio que usaste, el comando que corriste, el resultado esperado y el que observaste.

Para enviar un cambio, coordina primero el alcance en el Issue y sigue las [reglas del repositorio](AGENTS.md). La [especificación de v2](docs/v2/SPEC.md) y el [contrato HTTP](v2/contract/openapi.json) describen el comportamiento que debes conservar.

## Pruebas de v2

Desde la raíz del repositorio con Node.js 26:

```bash
node --test v2/test/
bash v2/scripts/smoke.sh
```

Las pruebas usan datos ficticios y se ejecutan sin credenciales. Para comentarios sobre el experimento original, consulta la [retrospectiva de v1](docs/RETRO.md).

## Datos en ejemplos

Usa reportes y mensajes ficticios. Mantén fuera de Issues y PRs las credenciales, los documentos de clientes, los datos de contacto privados y los prompts internos.
