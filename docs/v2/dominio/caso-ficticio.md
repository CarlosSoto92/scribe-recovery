# Caso ficticio de dominio · Calidad automotriz (`reporte_8d`)

> **Estado:** Provisional (decisión 23). Marisol confirma o ajusta el documento y las 3 reglas en la entrevista base (PR #33). Este caso reemplaza al borrador anterior del RNC, que sigue en el historial de git.
> **Privacidad:** Empresa, cliente, personas, correos, folios y cifras son 100 % ficticios. No se copian datos reales ni texto literal de normas de pago. No se nombran armadoras reales.

## Empresa y contexto ficticio

- **Organización:** Vidrio Automotriz FICTICIA S.A. de C.V. (proveedora de parabrisas y vidrios laterales — FICTICIA)
- **Cliente:** Armadora FICTICIA (`calidad.proveedores@armadora-ficticia.example`)
- **Responsable del sistema de gestión de calidad, aprobadora en el caso:** Elena Vargas — FICTICIA (`calidad@vidrio-ficticia.example`)
- **Quien redacta el 8D (Producción):** Luis Herrera — FICTICIO (`produccion@vidrio-ficticia.example`)
- **Auditora interna:** Sofía Ríos — FICTICIA (`auditoria@vidrio-ficticia.example`)

## Documento objetivo

- **`doc_type`:** `reporte_8d` — **Reporte 8D** de respuesta a un reclamo de cliente.
- **Por qué este documento:** la armadora lo exige ante cada reclamo. Su disciplina D7, prevenir la recurrencia, es el puente directo con el RSI: lo que ya se corrigió no se vuelve a repetir.

## Las 3 reglas provisionales

| # | `rule_type` | Error recurrente | Qué exige el checker | Qué falla | `rule_ref` |
|---|---|---|---|---|---|
| 1 | `containment_quantified` | La contención dice «se separó el material» sin cuántas piezas ni cuándo. | `D3 Contención:`, `Cantidad contenida: <n> piezas` y `Fecha de contención: YYYY-MM-DD`. | Falta la cantidad o la fecha. | `8D-D3-01` |
| 2 | `root_cause_occurrence_and_escape` | Se explica por qué ocurrió el defecto, pero no por qué nadie lo detectó antes de llegar al cliente. | `Causa raíz de ocurrencia:`, `Causa raíz de no detección:` y `(Método: 5 Porqués)` o `(Método: Ishikawa)`. | Falta la causa de no detección o el método. | `8D-D4-01` |
| 3 | `prevent_recurrence_documents` | La «prevención» es «se capacitó al operador», sin actualizar AMEF ni plan de control, o promete lo imposible. | `D7 Prevención de recurrencia:`, `AMEF actualizado: AMEF-### Rev. ##`, `Plan de control actualizado: PC-### Rev. ##`, sin promesas absolutas. | Falta el AMEF o el plan de control, o aparece «imposible que vuelva a ocurrir» o «cero defectos para siempre». | `8D-D7-01` |

---

## Ejemplo ficticio · Antes (sin lecciones aprobadas)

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

## Ejemplo ficticio · Después (con las 3 lecciones aprobadas por Calidad)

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

## Casos adicionales ficticios para evaluación (semanas 2 a 4)

| Caso | Folio ficticio | Reclamo ficticio | Cantidad contenida | AMEF / Plan de control |
|---|---|---|---|---|
| `case-02` | `8D-2026-048` | Burbuja en el laminado de un vidrio lateral | 220 piezas | `AMEF-021 Rev. 03` / `PC-021 Rev. 05` |
| `case-03` | `8D-2026-055` | Marcado en serigrafía ilegible en medallón | 150 piezas | `AMEF-009 Rev. 11` / `PC-009 Rev. 14` |
| `case-04` | `8D-2026-062` | Borde de vidrio de puerta fuera de dimensión | 310 piezas | `AMEF-030 Rev. 02` / `PC-030 Rev. 04` |
