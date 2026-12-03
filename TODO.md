# Front IGMAS — resultados

## Shell de aplicación y navegación modular
- [ ] Conservar el lenguaje visual oscuro vino/dorado de Front_LogiTrack y adaptarlo al dominio de cotización y control de obra.
- [ ] Eliminar el flujo de inicio de sesión y mostrar directamente la aplicación, sin roles ni autenticación.
- [ ] Incluir navegación para Dashboard, Cotizaciones, Gastos reales, Ejecución de obra y Parámetros.
- [ ] Mantener tablas responsivas, búsqueda, estados de carga, estados vacíos, errores, confirmaciones y modales.

## Dashboard operativo
- [ ] Mostrar indicadores derivados de obras, cotizaciones, costos presupuestados, gastos reales y ejecución.
- [ ] Presentar obras activas, cotizaciones recientes y el estado de conexión con `http://localhost:8080`.
- [ ] No inventar datos: cuando el backend no tenga registros se debe mostrar un estado vacío claro.

## Cotizaciones
- [ ] Consumir `/api/cotizacion` y `/api/obra` para listar cotizaciones asociadas a obras.
- [ ] Permitir crear, editar y eliminar cotizaciones con los campos compatibles con `CotizacionRequestDTO`.
- [ ] Permitir consultar el detalle de una cotización y crear, editar o eliminar líneas usando catálogo, cantidad y tipo de cálculo.
- [ ] Calcular subtotales del detalle en cliente usando el precio unitario devuelto por la API.

## Gastos reales
- [ ] Consumir `/api/gasto-real`, `/api/cotizacion` y `/api/rubro`.
- [ ] Permitir registrar, editar y eliminar el gasto real por cotización y rubro.
- [ ] Respetar la unicidad de una combinación cotización/rubro y mostrar el error del backend sin ocultarlo.

## Ejecución de obra
- [ ] Consumir `/api/ejecucion-obra`, `/api/cotizacion` y `/api/obra`.
- [ ] Permitir registrar, editar y eliminar días reales, metros reales, fecha y observación.
- [ ] Mostrar avance de metros y desviación de días frente a lo planeado.

## Parámetros
- [ ] Consumir `/api/parametro`.
- [ ] Permitir crear, editar y eliminar parámetros con código, nombre, valor y descripción.
- [ ] Dejar visible la referencia a tipos de proyecto, rubros, catálogo y combustible como catálogos que siguen en el backend.

## Integración y entrega
- [ ] Centralizar `fetch` con API base configurable y persistida localmente, inicialmente `http://localhost:8080`.
- [ ] Mantener `public/manus-routes.json` actualizado con las rutas de la aplicación.
- [ ] Documentar que los CRUD actuales son suficientes para la demo y que las vistas SQL de reportes aún no tienen endpoint REST dedicado.
- [ ] Ejecutar chequeos de sintaxis, levantar preview y guardar la copia en `Front_IGMAS`.
