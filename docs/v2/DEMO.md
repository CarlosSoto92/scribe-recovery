# Guion del demo · 3 minutos (M8, #41)

> **Estado:** Borrador para ensayar con Marisol. Caso 100 % ficticio (`RNC-2026-118`, Vidrio Automotriz FICTICIA). La única persona real es Marisol, solo con su nombre.
> **Referencias:** [SPEC.md](SPEC.md) · [caso-ficticio.md](dominio/caso-ficticio.md) · [MISIONES_DEVIN.md](MISIONES_DEVIN.md).

**La idea en una frase:** *Lo que Calidad ya le corrigió a la IA, la IA no lo repite, y cada lección tiene su aprobación como una acción correctiva.*

## Quién hace qué en el escenario

| Persona | Papel |
|---|---|
| Carlos | Narra y cuenta el problema y el negocio |
| Marisol | Aprueba en vivo en el chat; dice la frase del gancho |
| Frank | Opera la laptop: servidor, navegador y plan B |
| Fernando | Muestra el formulario de n8n (paso 2, opcional) |

## Guion

| Tiempo | Paso | Qué se ve | Qué se dice |
|---|---|---|---|
| 0:00–0:25 | **1 · Gancho** | Pantalla del chat con `RNC-2026-118` cargado | Marisol: «En sistema dice Rev. 5 y en piso dice Rev. 4». Carlos: «Calidad pasa de 2 a 4 días por semana corrigiendo lo mismo. Si se escapa a una auditoría, es una no conformidad mayor y está en juego el certificado». |
| 0:25–0:45 | **2 · Entra el reporte** *(opcional, si n8n está listo)* | Formulario «Nueva no conformidad RNC» → mensaje «0/3 reglas. Fallan: RNC-DOC-01, RNC-AMEF-01, RNC-REAC-01» | Fernando: «Producción captura el hallazgo y el sistema ya sabe qué le falta». Si n8n no está, se salta y se ganan 20 s para el paso 3. |
| 0:45–1:35 | **3 · Marisol corrige como habla** | Borrador **0/3**. Marisol escribe en el chat (frases abajo); el chat propone la regla y muestra quién la interpretó. Ella hace clic en **[Aprobar]** | Carlos: «No llenó un formulario de reglas. Escribió como le habla a su equipo, y ella decide si eso se vuelve regla». Aprobar la primera regla en vivo y las otras dos con clics rápidos. |
| 1:35–2:00 | **4 · No lo vuelve a repetir** | Cambiar el folio a `RNC-2026-124`, un caso que nadie corrigió → **3/3** de entrada | Carlos: **la frase de demo**. «Este reporte nunca lo vio Marisol». |
| 2:00–2:20 | **5 · La IA no da nada por resuelto** | **[Probar cierre sin evidencia]** → CIERRE BLOQUEADO. **[Probar cierre con evidencia de eficacia]** → cierre válido con 0 PPM y gráfica de control | Marisol: «No se cierra hasta validar la eficacia de los nuevos controles». |
| 2:20–2:45 | **6 · Auditable y con control de documentos** | `SKILL.md` en v3 con las 3 reglas, quién aprobó y cuándo. **[Retirar]** una regla → v4 sin ella y el borrador baja a 2/3. Historial y CSV | Carlos: «Retirar una regla es retirar un documento obsoleto: la Rev. 4 deja de existir en piso. Y nadie puede borrar el historial». |
| 2:45–3:00 | **7 · Cierre** | Pantalla del chat | Carlos: qué es y para quién (ver «Pitch» abajo), y qué buscan. |

## Frases de Marisol en el chat

Cada regla tiene dos frases. La **natural** no trae palabras clave del paquete y muestra el valor del modelo (decisión 25). La **de respaldo** trae palabras clave y funciona aunque no haya modelo ni red. Ambas están comprobadas contra las palabras clave del paquete `rnc_calidad`.

| Regla | Natural (la entiende el modelo) | De respaldo (palabras clave) |
|---|---|---|
| `RNC-DOC-01` | «El operador estaba usando la hoja vieja del autoclave» | «En piso sigue la revisión obsoleta y no retiraron las copias» |
| `RNC-AMEF-01` | «Lo arreglaron, pero nadie actualizó la documentación del proceso» | «No actualizaron el AMEF ni el plan de control» |
| `RNC-REAC-01` | «No dice qué hacer si la temperatura se vuelve a disparar» | «Falta el plan de reacción con parámetro, límite y responsable» |

**Regla de escenario:** si la frase natural no propone la regla en 4 segundos, Marisol escribe la de respaldo sin comentar nada. El chat cae solo al modo sin modelo.

## Pitch de cierre (15 segundos)

> «Scribe/Recovery convierte cada corrección de Calidad en una regla aprobada, versionada y auditable, que la IA ya no vuelve a romper. Es una acción correctiva para la IA. Empieza con los reportes de no conformidad de un proveedor automotriz y funciona con cualquier documento: cambiar de documento es cambiar un paquete de reglas, no el código».

Lo amplía M9 (#42): a quién se vende, por qué ahora y modelo de negocio.

## Lista de verificación antes de subir al escenario

1. En la laptop del demo: Node 26 y el repo en `feat/v2-devfest-devin` actualizado.
2. `bash v2/scripts/smoke.sh` → **SMOKE PASS**.
3. Base del demo limpia y fuera del repo: `node v2/src/server/main.ts --db ~/.local/share/scribe-v2/demo.db`. Con modelo (solo si Carlos publicó la `L4_DECISION` del #43), anteponer `op run --env-file=v2/.env.example --`.
4. LM Studio (plan B): el modelo ya cargado, `lms server start` sin `--bind 0.0.0.0` y una llamada de prueba a `http://127.0.0.1:1234/v1/models` antes de subir.
5. Navegador en `http://127.0.0.1:8787/` con zoom al 125 %, aprobadora «Marisol» y folio `RNC-2026-118`.
6. n8n (opcional) en la misma laptop, con el flujo importado y probado una vez.
7. Video de respaldo de 60 segundos con los pasos 3 a 6 ya grabado y abierto en otra pestaña.
8. Notificaciones del sistema apagadas y ningún otro servidor de prueba corriendo.

## Plan B

| Si falla… | Entonces… |
|---|---|
| NIM o la red | El chat cae solo a LM Studio o a palabras clave; Marisol usa las frases de respaldo |
| n8n | Se salta el paso 2 |
| El servidor | `smoke.sh` ya probó el ciclo; reiniciar con el comando del punto 3 de la lista (≈5 s) |
| La laptop | Se pone el video de respaldo y Carlos narra encima |

## Ensayo

- Ensayo 1 con cronómetro: la meta es terminar en 2:50.
- Marisol prueba las 6 frases antes del ensayo y cambia cualquier palabra que no diría en piso.
- Después del ensayo, anotar aquí los ajustes.
