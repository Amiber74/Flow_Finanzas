CONTEXT.md — Sistema de Gestión Financiera Personal Proactiva
============================================================

1. VISIÓN Y OBJETIVO DEL PRODUCTO
---------------------------------
Aplicación web/mobile-first de finanzas personales centrada en la planificación proactiva por ciclo de sueldo. A diferencia de los gestores tradicionales que solo registran el pasado, el sistema responde a la pregunta: "Acabo de cobrar, ¿qué obligaciones tengo este mes, cuánto debo separar para ahorrar y cuánto dinero real me queda libre para vivir?".

Regla de Oro del Negocio ("Pay Yourself First"):
Al registrar el ingreso del sueldo, el sistema dispara la apertura de un Ciclo Mensual, proyecta automáticamente todas las obligaciones fijas y cuotas de tarjetas correspondientes a ese período, aplica la separación inmediata del ahorro y calcula el Saldo Libre Real en tiempo real, el cual se va descontando a medida que se pagan obligaciones o se registran gastos diarios.


2. REGLAS DE NEGOCIO Y DOMINIO (ESPECIFICACIONES CRÍTICAS)
----------------------------------------------------------

2.1. Gestión Multi-Moneda (ARS / USD)
- El sistema soporta Pesos Argentinos (ARS) y Dólares Estadounidenses (USD) de forma nativa y separada.
- No mezclar saldos automáticamente: Cada cuenta, obligación, ahorro y movimiento tiene una moneda explícita (ARS o USD).
- Las tarjetas de crédito pueden tener consumos en cuotas en ARS y consumos/suscripciones en USD dentro del mismo resumen mensual.
- Debe existir un módulo opcional de Conversión / Cambio de Divisa (ej. compra de USD con ARS) que debite de una cuenta en ARS, acredite en una cuenta en USD y registre el tipo de cambio aplicado para mantener la trazabilidad sin alterar el balance real.

2.2. Cuentas, Billeteras y Efectivo
- El dinero no reside en una "bolsa única", sino distribuido en Cuentas (Account) definidas por el usuario (ej. Banco Principal, Mercado Pago, Efectivo ARS, Caja de Ahorro USD, Efectivo USD).
- Cada cuenta posee: nombre, tipo (BANK, VIRTUAL_WALLET, CASH, SAVINGS), moneda (ARS | USD) y saldo actual.
- Toda operación (ingreso, pago de obligación, gasto hormiga o transferencia interna entre billeteras) debe especificar la cuenta origen/destino para reflejar dónde está físicamente el dinero.

2.3. Ciclos de Sueldo e Ingresos (PayCycle)
- Disparador Principal: El usuario registra el cobro de su sueldo fijo (PRIMARY_SALARY), lo que inicia o activa el ciclo del período (ej. 2026-12).
- Ingresos Extras: Dentro de un ciclo activo se pueden cargar ingresos adicionales (EXTRA_INCOME, ej. bonos, reintegros, ventas), indicando en qué cuenta y moneda ingresan. Esto incrementa el saldo de la cuenta y el Saldo Libre Real del ciclo.
- Cierre de Ciclo y Sobrantes (Rollover Opcional): Al cerrar un ciclo mensual o iniciar uno nuevo, si quedó saldo positivo remanente, el sistema debe presentar un modal interactivo con dos opciones explícitas para el usuario:
  1) Arrastrar al nuevo mes (ROLLOVER): Mantener el saldo en las cuentas como disponibilidad inicial del nuevo ciclo.
  2) Enviar a Ahorro (SWEEP_TO_SAVINGS): Transferir el remanente a una cuenta/meta de ahorro para iniciar el nuevo mes en cero solo con el sueldo entrante.

2.4. Obligaciones Fijas y Recurrentes (RecurringExpense)
- Plantilla maestra de gastos fijos mensuales (alquiler, servicios, gimnasio, internet, etc.) con monto estimado, moneda (ARS/USD) y día de vencimiento.
- Al iniciar un ciclo, el sistema clona estas plantillas como Obligaciones del Ciclo (CycleObligation) con estado PENDING, ordenadas cronológicamente por fecha de vencimiento.
- Pago Real vs. Estimado: Al marcar una obligación como PAID, el usuario confirma la cuenta de pago y el monto real pagado (por si la factura de luz/gas vino distinta al estimado). El sistema recalcula automáticamente el Saldo Libre Real.

2.5. Tarjetas de Crédito y Motor de Cuotas (CreditCard & InstallmentPlan)
- El usuario gestiona múltiples tarjetas de crédito (inicialmente 2, escalable a N), cada una con su día de cierre y día de vencimiento mensuales.
- Cálculo Automático de Imputación: Al cargar una nueva compra en cuotas (indicando fecha de compra, monto total o valor cuota, moneda, cantidad de cuotas N y tarjeta), el sistema compara la fecha_compra contra el dia_cierre de la tarjeta para determinar automáticamente si la Cuota 1/N entra en el resumen del ciclo actual o en el del mes siguiente. (Permitir override manual por si el comercio la presentó más tarde).
- Proyección Futura: El usuario debe poder visualizar:
  * Qué cuotas exactas (ej. 3/12 - Zapatillas) componen el resumen del mes actual.
  * Cuántas cuotas restan de cada compra.
  * Una línea de tiempo / proyección a meses futuros (ej. próximos 6-12 meses) mostrando cuánto tiene comprometido de tarjeta en cada mes venidero antes de volver a gastar.

2.6. Separación Inmediata de Ahorro (SavingsAllocation)
- Al cobrar el sueldo, el dashboard presenta un flujo rápido para ejecutar las asignaciones de ahorro preconfiguradas (monto fijo o porcentaje en ARS o USD), registrando la transferencia desde la cuenta sueldo hacia las cuentas de ahorro/inversión y descontándolo del dinero disponible para gastar.

2.7. Gastos Diarios / Hormiga (DailyExpense)
- Registro ágil (máximo 3 clics: monto, categoría, cuenta/tarjeta) para gastos cotidianos (supermercado, salidas, nafta, kiosco).
- Si se paga con débito/transferencia/efectivo, descuenta al instante de la cuenta seleccionada y del Saldo Libre Real del ciclo.
- Si se paga con tarjeta de crédito en 1 pago, se registra como una compra de 1/1 cuotas que impactará en el resumen correspondiente según la fecha de cierre de la tarjeta.


3. CÁLCULO CENTRAL DEL DASHBOARD (FÓRMULA MAESTRA)
---------------------------------------------------
Para cada moneda (ARS y USD) dentro del ciclo activo:

Saldo Libre Real = (Saldo Inicial Arrastre + Sueldo Cobrado + Ingresos Extras) - (Ahorro Separado + Obligaciones Pagadas + Obligaciones Pendientes + Resumen Tarjetas del Ciclo + Gastos Diarios Efectivo/Débito)

Nota para el backend: El sistema siempre debe mostrar dos métricas claras en pantalla:
1. Dinero Físico Total en Cuentas (lo que realmente hay hoy en bancos/billeteras antes de pagar lo que falta).
2. Saldo Libre Real (lo que realmente podés gastar hoy sin comprometer las facturas y tarjetas que vencen más adelante en el mes).


4. DIRECTRICES PARA LOS AGENTES DE DESARROLLO
---------------------------------------------

Para el Agente Planificador (planner):
- Diseñar el modelo de datos asegurando integridad referencial entre PayCycle, Account, CycleObligation, CreditCard, InstallmentPlan y Transaction.
- Estructurar las tareas priorizando el Core Loop:
  1) CRUD de Cuentas y Tarjetas (con fechas de cierre/vencimiento).
  2) Motor de Cuotas y Proyección Futura.
  3) Gestión de Ciclos de Sueldo + Plantilla de Fijos + Separación de Ahorro.
  4) Dashboard Principal (Vista de Cobro, Alertas de Vencimiento y Saldo Libre Real).
  5) Registro rápido de Gastos Diarios y Flujo de Cierre de Mes (Rollover vs. Ahorro).

Para el Agente Programador (programmer):
- UX Mobile-First: El registro de gastos diarios y el checklist de pagos deben ser rápidos y cómodos desde el teléfono.
- Idempotencia en Ciclos: Evitar duplicar obligaciones fijas o cuotas si el usuario actualiza datos del ciclo activo.
- Desglose Transparente: En el dashboard, al hacer clic sobre el total de una tarjeta de crédito, desplegar el detalle exacto de las cuotas y consumos que conforman ese monto.

Para el Agente Tester (tester):
- Validar el cruce de fecha de cierre de tarjeta (ej. tarjeta cierra el día 24; compra el día 23 entra en el ciclo actual; compra el día 25 pasa al ciclo siguiente).
- Validar transición de año en cuotas (compra de 6 cuotas iniciada en octubre 2026-10 debe proyectar cuotas 4/6, 5/6 y 6/6 en enero, febrero y marzo de 2027).
- Validar que el cambio de moneda (ARS -> USD) actualice ambas cuentas correctamente sin inflar los ingresos ni los gastos del mes.
- Validar ambos caminos del cierre de ciclo (ROLLOVER vs. SWEEP_TO_SAVINGS).
