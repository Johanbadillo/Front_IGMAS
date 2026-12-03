# Front IGMAS

Frontend estático adaptado desde [Front_LogiTrack](https://github.com/Johanbadillo/Front_LogiTrack) para el cotizador y sistema de control de obra de IGMAS.

La identidad usa el logo corporativo real de IGMAS Ingeniería (`assets/logo-horizontal.svg`), con una paleta basada en verde lima, cian y café, navegación sin numeración y un sistema de superficies redondeadas para una sensación más suave y cercana.

La interfaz conserva el lenguaje visual oscuro vino/dorado, la navegación modular, las tablas, los badges, la búsqueda y los modales del proyecto de referencia. El flujo de login fue retirado porque esta demo no tiene autenticación ni roles.

## Módulos incluidos

- Dashboard con indicadores derivados de obras, cotizaciones, partidas, gastos reales y ejecución.
- Cotizaciones asociadas a obras, con consulta de partidas y cálculo de presupuesto directo.
- Gastos reales por cotización y rubro.
- Ejecución de obra con metros y días planeados frente a valores reales.
- Parámetros configurables.

## Conexión

La API base inicial es `http://localhost:8080` y puede cambiarse desde **Parámetros → API base**. El frontend consume los CRUD existentes del backend de IGMAS:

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

La primera versión calcula los indicadores en el cliente a partir de esos recursos, por lo que no requiere endpoints nuevos para la demo. Las vistas SQL descritas en `BaseDeDatos_IGMAS` (`vista_resumen_cotizacion`, `vista_presupuesto_vs_real` y `vista_control_obra`) todavía no están expuestas por un controlador REST; se recomienda agregar un endpoint de reportes en una siguiente iteración para centralizar esos cálculos y habilitar reportes completos.

## Ejecución local

Como no hay dependencias externas, se puede servir desde la raíz con:

```bash
python3 -m http.server 3000
```

Luego se abre el preview del proyecto. El backend Spring Boot debe estar activo en el puerto 8080 y con CORS habilitado.
