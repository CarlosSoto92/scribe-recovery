# Caso Ficticio de Dominio · Calidad / ISO (`rnc_calidad`)

> **Estado:** Borrador técnico inicial para validación de Marisol en M1 (#34 / entrevista base en PR #33). Las reglas no están confirmadas aún y M2 (#35) no arranca hasta su confirmación y aprobación de Carlos.
> **Privacidad:** Empresa, personas, correos, folios y cifras son 100 % ficticios. No se copian datos reales ni texto literal de normas de pago.

## Empresa y contexto ficticio

- **Organización:** Manufactura FICTICIA del Valle S.A. de C.V. (Planta Toluca — FICTICIA)
- **Área:** Aseguramiento de Calidad (SGC basado en principios de gestión de calidad y auditoría)
- **Aprobadora humana en el caso ficticio (Calidad):** Elena Vargas — FICTICIA (`calidad@ficticia.example`)
- **Quien redacta el reporte (Producción):** Luis Herrera — FICTICIO (`produccion@ficticia.example`)
- **Auditor interno:** Sofía Ríos — FICTICIA (`auditoria@ficticia.example`)

## Documento objetivo

- **`doc_type`:** `rnc_calidad` — **Reporte de No Conformidad y Acción Correctiva (RNC)**
- **Por qué este documento:** Es el registro central donde Calidad documenta una no conformidad, exige causa raíz verificada, define una acción correctiva con responsable/fecha y conserva trazabilidad auditable. Refleja de forma directa el puente **RSI = acción correctiva**.

## Las 3 reglas deterministas

| # | `rule_type` | Error recurrente | Qué exige el checker (determinista) | Qué falla el checker | Referencia conceptual (`rule_ref`) |
|---|---|---|---|---|---|
| 1 | `root_cause_verified` | Se describe solo la corrección inmediata («se retrabajó el lote») sin causa raíz ni método. | Incluir `Causa raíz:` con método explícito `(Método: 5 Porqués)` o `(Método: Ishikawa)` y evidencia `Evidencia: EV-###`. | Falta `Causa raíz:`, falta método entre paréntesis o falta código `EV-###`. | `SGC-AC-01` (análisis de causa de no conformidad) |
| 2 | `corrective_action_owner_date` | Acción vaga («capacitar pronto») sin dueño, fecha ISO ni criterio de eficacia. | Incluir `Responsable:` (nombre y puesto), `Fecha compromiso: YYYY-MM-DD` y `Verificación de eficacia:` con umbral numérico verificable. | Falta responsable, fecha fuera de formato `YYYY-MM-DD` o falta criterio medible de eficacia. | `SGC-AC-02` (plan de acción y verificación de eficacia) |
| 3 | `doc_control_folio_no_absolute_claim` | Falta folio/revisión de control documental o se usan promesas absolutas no auditables. | Incluir `Folio: RNC-YYYY-###` y `Control documental: DOC-CAL-### Rev. ##`, y **no** contener frases prohibidas (`cero defectos para siempre`, `garantizamos eliminación total`, `imposible que vuelva a ocurrir`). | Falta folio o código documental, o aparece alguna frase prohibida. | `SGC-CD-03` (control de información documentada) |

---

## Ejemplo ficticio · Antes (sin lecciones aprobadas)

```text
Reporte de No Conformidad — Manufactura FICTICIA del Valle
Producto: Carcasa de válvula serie V-900 (FICTICIA)
Hallazgo: Se detectaron 4 piezas con rebaba fuera de tolerancia en el lote F-2026-014.
Acción tomada: Se retrabajaron las 4 piezas y se avisará al turno para tener más cuidado.
Cierre: Con esto garantizamos eliminación total del problema.
```

**Resultado del checker (0/3 reglas):**
- `root_cause_verified`: **FALLA** (no declara causa raíz, método ni `EV-###`).
- `corrective_action_owner_date`: **FALLA** (sin responsable, sin `Fecha compromiso: YYYY-MM-DD` ni verificación de eficacia).
- `doc_control_folio_no_absolute_claim`: **FALLA** (falta `Folio: RNC-...`, falta `Control documental: ...` y contiene frase prohibida `garantizamos eliminación total`).

---

## Ejemplo ficticio · Después (con las 3 lecciones aprobadas por Calidad)

```text
Reporte de No Conformidad y Acción Correctiva — Manufactura FICTICIA del Valle
Folio: RNC-2026-014
Control documental: DOC-CAL-012 Rev. 04
Producto: Carcasa de válvula serie V-900 (FICTICIA)
Hallazgo: Se detectaron 4 piezas con rebaba fuera de tolerancia en el lote F-2026-014.
Corrección inmediata: Contención y retrabajo de las 4 piezas bajo inspección al 100 %.
Causa raíz: Desgaste del inserto de corte sin cambio programado por contador de ciclos (Método: 5 Porqués). Evidencia: EV-104.
Acción correctiva: Configurar alerta automática de cambio de inserto cada 2,500 ciclos y actualizar hoja de arranque.
Responsable: Luis Herrera, Supervisor de Maquinado (produccion@ficticia.example).
Fecha compromiso: 2026-12-18
Verificación de eficacia: Auditar los siguientes 3 lotes consecutivos (mínimo 90 piezas) con 0 piezas fuera de tolerancia por rebaba.
```

**Resultado del checker (3/3 reglas):**
- `root_cause_verified`: **CUMPLE** (`Causa raíz:`, `(Método: 5 Porqués)`, `Evidencia: EV-104`).
- `corrective_action_owner_date`: **CUMPLE** (`Responsable:`, `Fecha compromiso: 2026-12-18`, `Verificación de eficacia:` con criterio medible).
- `doc_control_folio_no_absolute_claim`: **CUMPLE** (`Folio: RNC-2026-014`, `Control documental: DOC-CAL-012 Rev. 04`, sin frases prohibidas).

---

## Casos adicionales ficticios para evaluación (semanas 2 a 4)

| Caso | Lote ficticio | Hallazgo ficticio | Evidencia | Fecha compromiso |
|---|---|---|---|---|
| `case-02` | `F-2026-021` | Etiqueta de trazabilidad desprendida en empaque secundario | `EV-118` | `2026-12-22` |
| `case-03` | `F-2026-028` | Par de apriete fuera de rango en subensamble de brida | `EV-125` | `2026-12-29` |
| `case-04` | `F-2026-035` | Certificado de calibración vencido en vernier de estación 3 | `EV-132` | `2027-01-05` |
