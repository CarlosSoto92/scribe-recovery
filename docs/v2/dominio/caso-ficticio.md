# Caso ficticio de dominio · Calidad automotriz (`rnc_calidad`)

> **Estado:** Aprobado por Marisol en la entrevista base (PR #33, decisión 24). El demo muestra **solo el reporte de no conformidad (RNC)**. El 8D (decisión 23) queda al final como prueba técnica, fuera del guion.
> **Privacidad:** Empresa, cliente, personas, correos, folios y cifras son 100 % ficticios. La única persona real es la aprobadora, **Marisol**, que aparece solo con su nombre, sin apellido ni correo, por decisión suya. No se copian datos reales ni texto literal de normas de pago. No se nombran armadoras reales.

## Empresa y contexto ficticio

- **Organización:** Vidrio Automotriz FICTICIA S.A. de C.V. (proveedora de parabrisas y vidrios laterales — FICTICIA)
- **Cliente:** Armadora FICTICIA (`calidad.proveedores@armadora-ficticia.example`)
- **Responsable del sistema de gestión de calidad y aprobadora:** Marisol (solo nombre, con su permiso; sin apellido ni correo)
- **Quien redacta el RNC (Producción):** Luis Herrera — FICTICIO (`produccion@vidrio-ficticia.example`)
- **Auditora interna:** Sofía Ríos — FICTICIA (`auditoria@vidrio-ficticia.example`)

## Documento objetivo

- **`doc_type`:** `rnc_calidad` — **Reporte de no conformidad** con acción correctiva y plan de reacción con parámetros.
- **Por qué este documento:** es el que Marisol eligió para el demo. Junta sus 3 errores reales: documento no vigente en piso, AMEF y plan de control sin actualizar, y reclamos recurrentes por la misma causa.

## Las 3 reglas y la compuerta de cierre

| # | `rule_type` | Error recurrente (Marisol) | Qué exige el checker | Qué falla | `rule_ref` |
|---|---|---|---|---|---|
| 1 | `current_document_revision` | «En sistema dice Rev. 5 y en piso dice Rev. 4.» | `Documento vigente: XXX-### Rev. ##` y `Copias obsoletas retiradas de piso: Sí`. | No dice qué revisión queda vigente o no retira las copias anteriores. | `RNC-DOC-01` |
| 2 | `fmea_control_plan_updated` | Hay acción inmediata, pero la lección no llega al AMEF ni al plan de control. | `AMEF actualizado: AMEF-### Rev. ##` y `Plan de control actualizado: PC-### Rev. ##`, sin promesas absolutas. | Falta el AMEF o el plan de control, o aparece «imposible que vuelva a ocurrir». | `RNC-AMEF-01` |
| 3 | `reaction_plan_parameters` | Reclamos recurrentes: no hay parámetros para evitar que el proceso se salga de control. | `Plan de reacción:`, `Parámetro controlado:`, `Límite de control:` con número y `Acción si sale de control: … (Responsable: …)`. | Falta el parámetro, el límite, la acción o el responsable. | `RNC-REAC-01` |

**Compuerta de cierre:** `Estado: Cerrada` solo con `Validación de eficacia:` (PPM, gráfica de control o análisis de proceso) y `Fecha de validación: YYYY-MM-DD`. Sin evidencia, el checker responde **cierre bloqueado**.

---

## Ejemplo ficticio · Antes (sin lecciones aprobadas)

```text
Reporte de No Conformidad — Vidrio Automotriz FICTICIA
Folio: RNC-2026-118
Origen: Auditoría de proceso por capas (LPA), línea de laminado 2
Descripción: La hoja de verificación del autoclave en piso es la Rev. 04; en sistema está la Rev. 05, que bajó el límite superior de temperatura. Se laminaron 36 parabrisas PX-200 (FICTICIO) por encima del nuevo límite.
Disposición: 36 piezas en cuarentena.
Causa raíz: El supervisor imprime formatos de más y, cuando cambia el formato, no retira los anteriores (Método: 5 Porqués).
Acción correctiva: Se habló con el supervisor y se capacitó al operador. Es imposible que vuelva a ocurrir.
Estado: Cerrada.
```

**Resultado del checker (0/3 reglas, cierre bloqueado):**
- `current_document_revision`: **FALLA** (no dice qué revisión queda vigente ni retira las copias).
- `fmea_control_plan_updated`: **FALLA** (sin AMEF ni plan de control, y con promesa absoluta).
- `reaction_plan_parameters`: **FALLA** (sin plan de reacción).
- Compuerta: **CIERRE BLOQUEADO** (dice «Cerrada» sin validación de eficacia).

---

## Ejemplo ficticio · Después (con las 3 lecciones aprobadas por Calidad)

```text
Reporte de No Conformidad — Vidrio Automotriz FICTICIA
Folio: RNC-2026-118
Origen: Auditoría de proceso por capas (LPA), línea de laminado 2
Descripción: La hoja de verificación del autoclave en piso es la Rev. 04; en sistema está la Rev. 05, que bajó el límite superior de temperatura. Se laminaron 36 parabrisas PX-200 (FICTICIO) por encima del nuevo límite.
Disposición: 36 piezas en cuarentena y reinspeccionadas al 100 %.
Causa raíz: El supervisor imprime formatos de más y, cuando cambia el formato, no retira los anteriores (Método: 5 Porqués).
Acción correctiva: Calidad controla la impresión de formatos y recoge los anteriores en cada cambio de revisión.
Documento vigente: HV-112 Rev. 05
Copias obsoletas retiradas de piso: Sí
AMEF actualizado: AMEF-017 Rev. 07
Plan de control actualizado: PC-017 Rev. 10
Plan de reacción:
Parámetro controlado: Temperatura del autoclave
Límite de control: 135 °C ± 3 °C
Acción si sale de control: detener el ciclo, segregar la carga y avisar a Calidad (Responsable: supervisor de turno)
Estado: Abierta, en validación de eficacia.
```

**Resultado del checker (3/3 reglas, abierta en validación):**
- `current_document_revision`: **CUMPLE**.
- `fmea_control_plan_updated`: **CUMPLE**.
- `reaction_plan_parameters`: **CUMPLE**.
- Compuerta: el RNC **no se cierra solo**; queda abierto hasta validar la eficacia.

## Cierre ficticio · 30 días después, con evidencia

Las últimas líneas del RNC cambian así:

```text
Validación de eficacia: 0 PPM del cliente en 30 días y gráfica de control del autoclave estable (FICTICIO)
Fecha de validación: 2027-01-12
Estado: Cerrada.
```

Compuerta: **cierre válido**.

---

## Casos adicionales ficticios para evaluación

| Caso | Folio ficticio | No conformidad ficticia | Documento vigente | AMEF / Plan de control | Parámetro y límite |
|---|---|---|---|---|---|
| `case-02` | `RNC-2026-124` | Burbuja en el laminado de un vidrio lateral | `IT-045 Rev. 08` | `AMEF-021 Rev. 04` / `PC-021 Rev. 06` | Presión del autoclave · 12 bar ± 0.5 |
| `case-03` | `RNC-2026-131` | Serigrafía ilegible en medallón | `HV-087 Rev. 03` | `AMEF-009 Rev. 12` / `PC-009 Rev. 15` | Temperatura del horno de serigrafía · 620 °C ± 10 |
| `case-04` | `RNC-2026-137` | Borde de vidrio de puerta fuera de dimensión | `IT-102 Rev. 11` | `AMEF-030 Rev. 03` / `PC-030 Rev. 05` | Dimensión de corte · 812.0 mm ± 0.5 |

---

## Anexo técnico · reporte 8D (decisión 23, fuera del demo)

El paquete `reporte_8d` sigue en el repo como prueba técnica de que el mismo motor revisa otro documento sin cambiar código. No entra al guion del demo. Su caso es el folio ficticio `8D-2026-041`, rayas en parabrisas PX-200, con los casos 02 a 04 en `v2/fixtures/reporte_8d/`.

### Las 3 reglas provisionales

| # | `rule_type` | Error recurrente | Qué exige el checker | Qué falla | `rule_ref` |
|---|---|---|---|---|---|
| 1 | `containment_quantified` | La contención dice «se separó el material» sin cuántas piezas ni cuándo. | `D3 Contención:`, `Cantidad contenida: <n> piezas` y `Fecha de contención: YYYY-MM-DD`. | Falta la cantidad o la fecha. | `8D-D3-01` |
| 2 | `root_cause_occurrence_and_escape` | Se explica por qué ocurrió el defecto, pero no por qué nadie lo detectó antes de llegar al cliente. | `Causa raíz de ocurrencia:`, `Causa raíz de no detección:` y `(Método: 5 Porqués)` o `(Método: Ishikawa)`. | Falta la causa de no detección o el método. | `8D-D4-01` |
| 3 | `prevent_recurrence_documents` | La «prevención» es «se capacitó al operador», sin actualizar AMEF ni plan de control, o promete lo imposible. | `D7 Prevención de recurrencia:`, `AMEF actualizado: AMEF-#### Rev. ##`, `Plan de control actualizado: PC-#### Rev. ##`, sin promesas absolutas. | Falta el AMEF o el plan de control, o aparece «imposible que vuelva a ocurrir» o «cero defectos para siempre». | `8D-D7-01` |

---

### Ejemplo ficticio · Antes (sin lecciones aprobadas)

```text
Reporte 8D — Vidrio Automotriz FICTICIA
Folio: 8D-2026-041
Cliente: Armadora FICTICIA
Producto: Parabrisas laminado modelo PX-200 (FICTICIO)
D1 Equipo: Calidad, Producción, Mantenimiento.
D2 Problema: El cliente detectó rayas superficiales en la zona de visión de 6 parabrisas en su línea de ensamble.
D3 Contención: Se separó el material sospechoso.
D4 Causa raíz: Rodillo de transporte con desgaste en la línea de lavado.
D5 Acciones correctivas: Cambio del rodillo.
D6 Implementación: Rodillo cambiado.
D7 Prevención: Se capacitó al operador. Es imposible que vuelva a ocurrir.
D8 Cierre: Se agradece al equipo.
```

**Resultado del checker (0/3 reglas):**
- `containment_quantified`: **FALLA** (sin cantidad contenida ni fecha).
- `root_cause_occurrence_and_escape`: **FALLA** (sin causa de no detección ni método).
- `prevent_recurrence_documents`: **FALLA** (sin AMEF ni plan de control actualizados, y con promesa absoluta).

---

### Ejemplo ficticio · Después (con las 3 lecciones aprobadas por Calidad)

```text
Reporte 8D — Vidrio Automotriz FICTICIA
Folio: 8D-2026-041
Cliente: Armadora FICTICIA
Producto: Parabrisas laminado modelo PX-200 (FICTICIO)
D1 Equipo: Calidad, Producción, Mantenimiento.
D2 Problema: El cliente detectó rayas superficiales en la zona de visión de 6 parabrisas en su línea de ensamble.
D3 Contención: Inspección al 100 % de inventario en planta, en tránsito y en el almacén del cliente.
Cantidad contenida: 480 piezas
Fecha de contención: 2026-12-02
D4 Causa raíz de ocurrencia: Rodillo de transporte con desgaste en la línea de lavado, sin frecuencia de cambio definida (Método: 5 Porqués).
Causa raíz de no detección: La inspección final revisa la zona de visión con luz difusa que no revela rayas finas.
D5 Acciones correctivas: Cambio del rodillo y frecuencia de cambio por horas de uso; inspección final con luz rasante.
D6 Implementación: Acciones implementadas el 2026-12-05; 3 turnos consecutivos sin rayas.
D7 Prevención de recurrencia: Se extiende a las 3 líneas de lavado.
AMEF actualizado: AMEF-017 Rev. 06
Plan de control actualizado: PC-017 Rev. 09
D8 Cierre: Reconocimiento al equipo y lección aprendida registrada.
```

**Resultado del checker (3/3 reglas):**
- `containment_quantified`: **CUMPLE**.
- `root_cause_occurrence_and_escape`: **CUMPLE**.
- `prevent_recurrence_documents`: **CUMPLE**.

---

### Casos adicionales ficticios para evaluación (semanas 2 a 4)

| Caso | Folio ficticio | Reclamo ficticio | Cantidad contenida | AMEF / Plan de control |
|---|---|---|---|---|
| `case-02` | `8D-2026-048` | Burbuja en el laminado de un vidrio lateral | 220 piezas | `AMEF-021 Rev. 03` / `PC-021 Rev. 05` |
| `case-03` | `8D-2026-055` | Marcado en serigrafía ilegible en medallón | 150 piezas | `AMEF-009 Rev. 11` / `PC-009 Rev. 14` |
| `case-04` | `8D-2026-062` | Borde de vidrio de puerta fuera de dimensión | 310 piezas | `AMEF-030 Rev. 02` / `PC-030 Rev. 04` |
