# Front IGMAS — resultados

## Shell de aplicación y navegación modular
- [x] Conservar el lenguaje visual oscuro vino/dorado de Front_LogiTrack y adaptarlo al dominio de cotización y control de obra.
- [x] Eliminar el flujo de inicio de sesión y mostrar directamente la aplicación, sin roles ni autenticación.
- [x] Incluir navegación para Dashboard, Cotizaciones, Gastos reales, Ejecución de obra y Parámetros.
- [x] Mantener tablas responsivas, búsqueda, estados de carga, estados vacíos, errores, confirmaciones y modales.

## Dashboard operativo
- [x] Mostrar indicadores derivados de obras, cotizaciones, costos presupuestados, gastos reales y ejecución.
- [x] Presentar obras activas, cotizaciones recientes y el estado de conexión con `http://localhost:8080`.
- [x] No inventar datos: cuando el backend no tenga registros se debe mostrar un estado vacío claro.

## Cotizaciones
- [x] Consumir `/api/cotizacion` y `/api/obra` para listar cotizaciones asociadas a obras.
- [x] Permitir crear, editar y eliminar cotizaciones con los campos compatibles con `CotizacionRequestDTO`.
- [x] Permitir consultar el detalle de una cotización y crear, editar o eliminar líneas usando catálogo, cantidad y tipo de cálculo.
- [x] Calcular subtotales del detalle en cliente usando el precio unitario devuelto por la API.

## Gastos reales
- [x] Consumir `/api/gasto-real`, `/api/cotizacion` y `/api/rubro`.
- [x] Permitir registrar, editar y eliminar el gasto real por cotización y rubro.
- [x] Respetar la unicidad de una combinación cotización/rubro y mostrar el error del backend sin ocultarlo.

## Ejecución de obra
- [x] Consumir `/api/ejecucion-obra`, `/api/cotizacion` y `/api/obra`.
- [x] Permitir registrar, editar y eliminar días reales, metros reales, fecha y observación.
- [x] Mostrar avance de metros y desviación de días frente a lo planeado.

## Parámetros
- [x] Consumir `/api/parametro`.
- [x] Permitir crear, editar y eliminar parámetros con código, nombre, valor y descripción.
- [x] Dejar visible la referencia a tipos de proyecto, rubros, catálogo y combustible como catálogos que siguen en el backend.

## Integración y entrega
- [x] Centralizar `fetch` con API base configurable y persistida localmente, inicialmente `http://localhost:8080`.
- [x] Mantener `public/manus-routes.json` actualizado con las rutas de la aplicación.
- [x] Documentar que los CRUD actuales son suficientes para la demo y que las vistas SQL de reportes aún no tienen endpoint REST dedicado.
- [x] Ejecutar chequeos de sintaxis, levantar preview y guardar la copia en `Front_IGMAS`.
