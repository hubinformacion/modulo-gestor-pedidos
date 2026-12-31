<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Proyecto y forma de trabajar

Gestor de pedidos del Fondo Editorial Continental, versión 1.x, desplegado y pendiente de su lanzamiento al público (31/12/2026). Compra y seguimiento se incrustan en WordPress; la administración se abre en su propia pestaña.

- Producción: https://gestoreditorial.continental.edu.pe. WordPress: https://fondoeditorial.continental.edu.pe/pedido/.
- El repositorio `hubinformacion/modulo-gestor-pedidos` es público. Cada push a `main` despliega en producción desde la cuenta institucional de Vercel; las demás ramas generan una vista previa. No hacer commit ni push sin que el usuario lo pida.
- Los ajustes menores pueden ir directo a `main`. Aislar en una rama los cambios de mayor alcance y borrar solo ramas ya integradas. Conservar el historial Git.
- README contiene instalación, operación, respaldo y lanzamiento. Este archivo guarda solo reglas vigentes: corregirlo al cambiar una regla, sin añadir historial. No crear CLAUDE.md, planes, fases ni informes históricos.
- No afirmar que algo se comprobó en producción si solo se validó en local. Las pruebas de OAuth, Drive y restauración, y la del endpoint de correo, son declaraciones del responsable, no mediciones propias.

### Datos y privacidad

- Los datos son operativos. No borrar, reiniciar ni modificar datos para comprobar cambios. Un reinicio exige petición explícita y reconciliar los permisos de Drive.
- No fabricar catálogo, cuentas, coordenadas, pedidos, campañas ni mensajes. No enviar correos de prueba: solo el maestro los envía desde Configuración → Correos.
- No versionar secretos. No imprimir SQL, parámetros, tokens, archivos ni objetos crudos de Google o Drizzle. En logs, solo `reportServerError` con códigos y etapas seguras.
- No afirmar garantías sin evidencia: protección total contra DDoS, auditoría inmutable, cifrado de campo, entrega de correos o tiempos de recuperación.

### Herramientas y comprobación

- Node 26 LTS (`engines`) y exclusivamente pnpm con su lockfile. TypeScript estricto, App Router y Server Actions.
- Prettier da formato: `pnpm format` antes de cada commit. ESLint comprueba los límites entre capas.
- Pruebas con `pnpm test` (`node:test`, sin framework) junto al código, en archivos `*.test.ts`. Cubren reglas puras de dominio; no conectan con BD, Google ni correo. Añadir una prueba al cambiar precios, descuentos, cancelación o vencimientos.
- Terminar los cambios y después ejecutar `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm build`. GitHub Actions repite formato, lint, tipos y pruebas en cada push; no detiene el despliegue de Vercel.
- Usar Context7, si está disponible, para la documentación de librerías, SDK, CLI y servicios. Para Next, leer la guía instalada en `node_modules/next/dist/docs`.
- Actualizar dependencias comprobando compatibilidad y `pnpm audit`. TypeScript 7 y ESLint 10 esperan a que los admitan `eslint-config-next` y sus plugins. No añadir overrides globales ni forzar versiones inexistentes.

## Arquitectura

- Monolito modular en `src`:
  - `app`: rutas y Server Actions.
  - `components`: interfaz por área (orders, catalog, discounts, settings, access, reporting, guides), más `ui` genérico, `workspace` y `feedback`.
  - `modules/{orders,catalog,discounts,access,settings,reporting}`: `domain` (reglas y contratos), `application` (casos de uso) y `data` (persistencia).
  - `integrations`: adaptadores de Google, autenticación, correo y WordPress.
  - `db`: conexión, esquema e instalación. `shared`: config, logging y utils, sin dependencias de negocio.
  - `resources`: guías de pago y ubigeo.
- El dominio no depende de Next, BD ni integraciones. Los módulos no importan `app` ni `components`. No recrear `lib`, `helpers`, `src/config` ni carpetas paralelas de componentes.
- Stack: Better Auth, Drizzle, Neon, Google OAuth, googleapis, Base UI/shadcn, Tailwind, FilePond 5, Sileo, boneyard-js, Recharts, nanoid y Zod.
- TI prevé migrar BD y archivos a Azure, sin producto definido. No cambiar de proveedor por anticipado. Al reemplazar Drive, conservar IDs, hashes, historial y autorización.

### Base de datos

- Lecturas de página con `withReadDatabase` (HTTP). Autenticación y transacciones con `withDatabase` (Pool WebSocket por petición, con cliente propio que se libera siempre).
- Solo se reintenta la conexión fallida antes de ejecutar el trabajo. Nunca repetir transacciones, mutaciones, OAuth, renovación de sesión ni envíos ante un resultado ambiguo. Las llamadas a Google quedan fuera de los locks.
- Normalizar los errores del driver antes de llegar a RSC. No cachear la autorización.
- `schema.ts` es la fuente; `schema.sql` se regenera con `pnpm db:schema:export`. Las tablas de Better Auth se generan solo por CLI.
- `pnpm db:setup` instala sobre una BD vacía o completa el seed de una compatible; no es un migrador ni corre en el build. No ejecutarlo contra la BD operativa para probar.
- Un cambio de esquema con datos exige respaldo y un SQL incremental en `src/db/updates`, aplicado fuera del build con autorización. No reescribir ni repetir los ya aplicados: `20261020-pickup-support`, `20261021-delivery-rates` y `20261110-mail-endpoint` ya están en la BD configurada.
- El seed inserta faltantes (maestro, cuatro cuentas, ocho campus, tarifas y límites) y nunca sobrescribe. Real es Huancayo - Instituto y San Carlos es Huancayo - Universidad.
- En subconsultas correlacionadas, usar identificadores explícitos de `orders.id`: Drizzle puede quitar el calificador.
- No comparar timestamps de PostgreSQL con `Date` para detectar cambios de cupones o promociones; usar la versión serializada.

## Autorización y sesiones

- No hay registro abierto. `authorized_emails` en BD es la autoridad; una cookie o la interfaz no conceden permiso. El maestro `distribucionfe@continental.edu.pe` es el único que gestiona accesos y no se elimina.
- El maestro consulta pedidos y administra configuración, accesos e inventario, pero no atiende pedidos: `canAttendOrders` y `assertOrderOperator` lo reservan a los gestores. Tesorería solo recibe correo, sin acceso.
- Proxy, páginas y acciones validan sesión vigente, correo verificado y autorización. Validar con Zod en cada acción y volver a comprobar el permiso dentro de la transacción. La identidad del actor viene de la sesión, nunca del cliente.
- En cada OAuth, el correo verificado debe coincidir con el usuario local vinculado. No trasladar roles ni renombrar identidades automáticamente.
- Revocar elimina sesiones y libera pedidos abiertos en una transacción; los cerrados conservan responsable e historial.
- La sesión dura siete días y solo el proxy la renueva y reenvía `Set-Cookie`. Un fallo temporal devuelve 503, no cierra la sesión. `getAuthorizedSession` solo reintenta una vez la lectura sin renovación, con un cliente nuevo.
- Solo el gestor asignado revisa pagos, despacha y confirma entrega. Asignación, versión y estado se comprueban con lock. No mostrar al comprador el nombre ni la asignación del gestor.
- `management_audit` registra, en la misma transacción, cambios de accesos, buzones, cuentas, campus, tarifas, apoyo, inventario y descuentos, sin secretos ni objetos crudos. Es de solo inserción.

## Reglas de negocio

### Pedidos y precios

- Sellos Universidad e Instituto con cuentas PEN propias. `order_type` se deriva del carrito. Un mixto exige dos depósitos y el flete va solo en Universidad. El sello no aplicable queda en `NO_APLICA`.
- Comunidad exige campus y correo `@continental.edu.pe` y usa `community_price`; el resto, `standard_price`. Recalcular siempre en el servidor. Importes `numeric(12,2)` como string y cálculo en céntimos.
- Recojo cuesta S/ 0. El delivery usa `delivery_rates` según la zona del ubigeo (1501/0701 es Lima/Callao). Zona ausente o inactiva bloquea la compra; nunca equivale a envío gratis.
- Creación, stock, partidas y avisos van en una transacción. Los libros se bloquean ordenados por ID. El número es secuencial por año de Lima. El UUID y el hash del intento evitan duplicados; `expectedQuote` y un `couponCode` vacío quedan fuera del hash.
- El pedido guarda snapshots de títulos, precios, cuentas, guía, consentimiento, dirección, ubicación, horario y tarifa. Editar la configuración no altera pedidos históricos; lo referenciado se desactiva, no se borra.
- `formatOrderNumber` es solo presentación. No cambiar códigos, contadores, tokens ni hashes.
- Los límites de admisión se editan en Configuración → Seguridad. Cuotas y stock se revierten juntos. No registrar la IP en claro.
- Factura exige RUC, razón social y dirección fiscal.

### Pagos, distribución y cierre

- Los pagos son independientes por sello. Solo `EN_REVISION` con el comprobante más reciente se verifica o rechaza; el rechazo exige motivo. Con todos los requeridos en `VERIFICADO`, el pedido pasa a `EN_PREPARACION`, visible como Distribución.
- El delivery exige courier. El recojo exige una persona de apoyo activa, distinta del comprador. Entregar solo después de despachar.
- La evidencia de entrega es opcional, privada y no cambia el estado hasta confirmar.
- El comprador cancela en `PENDIENTE_PAGO` mientras ningún sello esté verificado. El gestor asignado anula en `PENDIENTE_PAGO` o `EN_PREPARACION`, con motivo. Desde `DESPACHADO` no se permite. El stock se restituye una sola vez. Las devoluciones de dinero son manuales.
- Un pedido sin pago retiene stock hasta que se cancela. `domain/unpaid.ts` define cuándo se señala (7 días, sin pagos en revisión ni verificados) y `data/admin.ts` repite la regla en SQL: cambiar ambas. No hay cancelación automática.
- Las notas internas son de solo inserción, admiten pedidos cerrados y nunca llegan a la consulta pública.
- Los pedidos sin costo se crean solo en `/admin/pedidos/nuevo`: S/ 0.00 total, sin descuentos ni depósito, con stock, emisión y avisos a Tesorería.

### Promociones y cupones

- Descuentos enteros de 1 a 99 %; 0 excluye a ese público. Vigencia con inicio inclusivo y fin exclusivo, en hora de Perú. Entre promociones superpuestas gana la mayor por título, sin sumar.
- Promoción y cupón no se combinan: gana el mayor ahorro y el empate conserva promociones sin consumir cupón. Redondear una vez por unidad, nunca sobre el envío. Un precio positivo conserva al menos un céntimo.
- El cupón se consume al crear el pedido y se libera una vez al cancelar sin pagos verificados. Tras cualquier uso no se borra ni cambia de código. Bloquear el cupón después de los libros.
- No borrar campañas con compras: desactivarlas.

### Reporte

- Período máximo de 366 días en hora de Perú. Solicitado y verificado excluyen cancelados; verificado suma únicamente los sellos `VERIFICADO`. No es un ingreso contable.
- Pendientes y stock actuales no dependen del período. Excluir `DEMO-%`. Agregar en SQL y no enviar pedidos ni datos personales a las gráficas.

## Archivos y Google

- Comprobantes: hasta ocho PDF/JPG/PNG de 3 MiB por sello. Validar tipo, firma, tamaño y hash en el servidor.
- El intento guarda un ID de Drive reservado y el reintento lo reutiliza. No revalidar la ruta a mitad de un lote ni interrumpir el otro sello.
- El token propietario es independiente del login. No ampliar los permisos de los gestores. Login y Drive siguen en Google con cualquier proveedor de correo.
- Los gestores son lectores nominales de la carpeta. Registrar la intención en `drive_reader_grants` antes de llamar a Google. Al revocar, retirar solo lectores directos gestionados; nunca propietarios, editores, heredados ni manuales. Las revocaciones van primero y el fallo de un correo no detiene a los demás.
- El cron diario (`CRON_SECRET`) solo reconcilia permisos de Drive. No envía ni recupera correos.
- La comprobación de Integraciones es manual y no envía mensajes, sube archivos ni cambia permisos.
- Las guías de pago están en `src/resources/payment-guides` con sus nombres vigentes. Su contenido lo decide el responsable.

## Correos

- Los avisos se registran en la transacción y se envían después del commit, en la misma solicitud y una sola vez. No hay cola, reintento, reenvío ni recuperación. Un fallo queda en la auditoría y no revierte la operación.
- Cada acción envía solo los avisos que acaba de crear. No reenviar un `ENVIADO`. Guardar la aceptación de Gmail antes de consultar los metadatos del hilo.
- Los avisos al comprador responden en el hilo del pedido. Si el hilo no existe o no se puede verificar, o Gmail lo rechaza con 404, el aviso inicia una conversación nueva; si el primer correo falló, los siguientes continúan en ella. Ningún otro error permite un segundo envío.
- `MAIL_PROVIDER` es `gmail` por defecto, con hilos y logo CID. `endpoint` usa mensajes independientes y logo HTTPS. Sin cambio automático entre ellos.
- Mixtos: un acuse cuando ambos sellos tienen comprobante y una aprobación cuando ambos están verificados. Los rechazos salen por sello.
- El comprobante recibido avisa solo a los gestores y excluye al comprador. Las copias a gestores requieren acceso vigente y anterior al evento.
- Tesorería: un aviso por pedido y sello al verificar, con datos fiscales, partidas e importes de ese sello y el voucher exacto, sin tokens ni enlaces. Distribución continúa aunque falle. Los gestores registran en Pagos el número de boleta o factura; corregirlo exige motivo.
- El aviso al apoyo de recojo usa un hilo propio, sin comprador, Tesorería ni token.
- Usar `emailShell` en todas las plantillas: 600 px, isotipo negro, tabla de metadatos y pie morado. Los ejemplos de Configuración → Correos son ficticios, marcados `[PRUEBA]` y con enlaces desactivados.

## WordPress

- CSP `frame-ancestors` con `WORDPRESS_ORIGINS` solo en compra y seguimiento. No relajar autenticación, CORS ni cookies para incrustar la administración.
- El puente valida `origin` y `source`, usa `targetOrigin` exacto y nunca transmite tokens ni datos personales.
- Los correos enlazan a `/pedido/#seguimiento/TOKEN`, con nanoid de 32. Seguimiento sin indexación, referrer ni caché.
- Al cambiar el receptor o el protocolo, regenerar `wordpress-pedido.html` con `pnpm iframe:snippet` y recordar que hay que reemplazar el bloque en WordPress. No afirmar que se actualizó sin verificarlo.

## Interfaz

- Inter, tema claro fijo, blanco y `#6802C1`; Instituto usa `#e4000b`. Superficies planas y esquinas de 3 a 6 px. Respetar la preferencia de movimiento reducido.
- El flujo público es Publicaciones → Comprador → Entrega → Confirmación, sin portada ni logos. En el iframe, las confirmaciones van en línea, no en un modal centrado, y los errores se muestran junto al campo.
- Administración usa `WorkspaceShell` con navegación lateral. Plegarla no debe desmontar formularios ni cargas. Mantener el CSS del workspace aislado del flujo público.
- El detalle del pedido usa los pasos Atención, Pagos, Distribución y Entrega; abre el operativo y permite consultar los demás. Notas e historial van en diálogos que conservan borradores.
- Reutilizar `ui/select`, `DatePicker` y `DateRangePicker`, sin controles nativos. Las fechas se interpretan en el servidor con hora de Perú. No cargar el calendario en la compra pública.
- Tablas con columnas ordenables desde una lista permitida y desempate por ID.
- Notificar con `notifyAction`: un aviso por operación, sin éxito cuando `success` es `false` y sin reintentos. Títulos en estilo oración, sin punto final.
- Sin sondeo periódico. Actualizar tras una mutación, al volver a la pestaña (máximo una vez por minuto) o a mano, y pausar durante borradores y cargas.
- `PurchaseDetail` ya incluye el descuento en el subtotal; no restarlo otra vez.
- Skeletons Boneyard: `x` y `w` en porcentaje; `y` y `h` en píxeles.
- Logos locales: `public/isotipo.svg` en la interfaz y `public/isotipo.png` en los correos.
