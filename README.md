# Front IGMAS

Frontend estático para cotización y control de obra de IGMAS Ingeniería. La interfaz usa el logo corporativo de `assets/logo-horizontal.svg`, imágenes locales y un flujo jerárquico centrado en las obras.

## Flujo principal

1. Entrar al **Dashboard** desde `index.html`.
2. Crear una obra desde **Nueva obra** o abrir una obra existente.
3. Consultar las cotizaciones asociadas a la obra.
4. Crear una cotización desde la ficha de la obra.
5. Entrar a los detalles de cada cotización.

## Módulos incluidos

- Obras con búsqueda, estado, avance y cotizaciones asociadas.
- Cotizaciones asociadas a obras, con presupuesto y consulta de detalles.
- Subtotales por rubro y cálculo completo de CD, AIU, IVA y total final.
- Detalles de cotización con cálculo de desgaste y combustible.
- Gastos reales por cotización y rubro.
- Control presupuesto vs. gasto real por rubro, con diferencia, porcentaje y semáforo.
- Cálculo de sobrecosto, utilidad real y rendimiento de la obra.
- Ejecución de obra con metros y días planeados frente a valores reales.
- Parámetros, rubros y catálogos de precios.
- Descarga directa de PDFs reales de obra, cotización y cierre, con logo y tablas vectoriales.

## Conexión con el backend

La aplicación mantiene internamente la conexión con el backend local mediante `fetch`. El backend esperado utiliza estos recursos:

- `/api/obra`
- `/api/cotizacion`
- `/api/detalle-cotizacion`
- `/api/gasto-real`
- `/api/ejecucion-obra`
- `/api/parametro`
- `/api/rubro`
- `/api/tipo-proyecto`
- `/api/consumo-combustible`
- `/api/catalogo-precio`

La información técnica de conexión y los errores de red se registran únicamente en la consola del navegador; no forman parte de la interfaz de usuario. Después de cargar las cotizaciones, la interfaz consulta `/api/cotizacion/{id}/resumen` y usa el cálculo oficial del backend; si una cotización todavía no tiene detalles, conserva un respaldo visual local.

### Cálculo de desgaste y combustible

Para un artículo con `vida_util_metros`, `cantidad` representa los metros consumidos, no un porcentaje. El subtotal de desgaste es:

`cantidad / vida_util_metros × precio_unitario`

Para combustible se utiliza:

`cantidad × galones_por_metro × precio_unitario`

La vida útil se obtiene del catálogo de precios y el precio final lo completa el backend según su estructura de datos.

### AIU y total de cotización

El total de cada cotización se calcula desde una función central con los valores editables del módulo de parámetros y el tipo de proyecto de la obra:

`CD + Administración + Imprevistos + Utilidad + IVA sobre la utilidad`

La utilidad puede venir de un porcentaje configurado en el tipo de proyecto o de parámetros con códigos como `UTILIDAD_CON_MATERIALES`, `UTILIDAD_MANO_OBRA` y `UTILIDAD_CONSULTORIA`. Los porcentajes pueden registrarse como decimal (`0.10`) o como porcentaje (`10`).

### Control presupuesto vs. real

En **Gastos reales** puedes seleccionar una cotización y comparar sus siete rubros contra los gastos registrados. El semáforo es verde cuando la desviación es menor o igual a 0 %, amarillo cuando está entre 0 % y 10 %, y rojo cuando supera el 10 %. El panel también calcula el sobrecosto total, la utilidad real —el sobrecosto consume primero los imprevistos— y el rendimiento real en metros por día frente al planeado.

## Entrada de la aplicación

`index.html` abre inicialmente el dashboard, que concentra las métricas, el estado del portafolio, las cotizaciones recientes y las obras activas. La navegación interna mantiene las rutas de **Obras**, **Cotizaciones**, **Gastos reales**, **Ejecución** y **Parámetros** sin duplicar pantallas.

## Ejecución recomendada con VS Code

No necesitas instalar Python ni ejecutar comandos adicionales para el frontend.

1. Descomprime el proyecto.
2. Abre la carpeta `Front_IGMAS-v8` en VS Code.
3. Instala la extensión **Live Server** de Ritwick Dey si todavía no la tienes.
4. Abre `index.html`.
5. Haz clic derecho sobre el archivo y selecciona **Open with Live Server**.
6. Para obtener un PDF, entra a una obra o cotización y pulsa **Descargar PDF**; el archivo se descarga directamente desde el navegador.
7. El navegador abrirá una dirección similar a `http://127.0.0.1:5501`.
8. Enciende tu backend por separado y verifica que CORS permita exactamente ese origen y puerto.

También puedes utilizar cualquier otro servidor estático integrado en tu entorno de desarrollo. No abras el archivo mediante doble clic usando una dirección `file://`, porque el navegador puede bloquear las solicitudes `fetch` al backend por seguridad. Live Server evita ese problema y permite que CORS funcione correctamente.

## Nota sobre el backend

Tomcat es un servidor para aplicaciones Java/Spring Boot. Node.js es un entorno diferente y no se ejecuta dentro de Tomcat. Independientemente de cuál estés utilizando, el frontend solo necesita que el backend esté encendido, exponga las rutas `/api/...` y permita mediante CORS el origen donde Live Server esté sirviendo `index.html`.
