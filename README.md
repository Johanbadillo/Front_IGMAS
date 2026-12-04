# Frontend IGMAS · Cotizador y control de obra

Frontend web estático de **IGMAS Ingeniería** para cotizar obras, consultar presupuestos y controlar el gasto real frente a lo planeado.

Este repositorio corresponde únicamente a la interfaz de usuario. El sistema completo se complementa con los siguientes repositorios:

- **Backend:** [Backend_IGMAS](https://github.com/Johanbadillo/Backend_IGMAS.git)

- **Base de datos:** [BaseDeDatos_IGMAS](https://github.com/Johanbadillo/BaseDeDatos_IGMAS.git)

## Descripción

La aplicación permite administrar el ciclo principal de una obra:

1. Consultar el Dashboard inicial.

1. Crear o consultar una obra.

1. Crear una cotización asociada a la obra.

1. Agregar los detalles del presupuesto.

1. Calcular costos directos, AIU, IVA y total.

1. Registrar gastos reales.

1. Comparar el presupuesto contra la ejecución.

1. Consultar el rendimiento y el estado financiero de la obra.

1. Descargar informes en PDF.

El Dashboard se carga directamente desde `index.html` y concentra las métricas principales, las cotizaciones recientes, el estado del portafolio y las obras activas.

## Módulos incluidos

- **Dashboard:** métricas generales, estado del portafolio, cotizaciones recientes y obras activas.

- **Obras:** creación, búsqueda, estado, avance y cotizaciones relacionadas.

- **Cotizaciones:** creación, edición, estados, presupuesto y consulta de detalles.

- **Detalles de cotización:** cantidades, catálogo, rubros, precios y tipos de cálculo.

- **Gastos reales:** registro del gasto ejecutado por cotización y rubro.

- **Control presupuesto vs. real:** diferencias en pesos, porcentajes y semáforo financiero.

- **Ejecución:** metros y días planeados frente a metros y días reales.

- **Parámetros:** administración de los porcentajes utilizados en los cálculos.

- **Informes PDF:** reporte de cotización, informe de obra y reporte de cierre.

## Cálculos soportados

### Costos directos y AIU

El total de la cotización se calcula con la fórmula:

```
Total = CD + Administración + Imprevistos + Utilidad + IVA sobre la utilidad
```

Los porcentajes se consultan desde la configuración del sistema y la utilidad depende del tipo de proyecto.

### Desgaste de herramienta

Para herramientas con vida útil en metros:

```
Subtotal = cantidad de metros / vida útil en metros × precio unitario
```

Por ejemplo, una broca no se cobra completa; se cobra únicamente la proporción consumida durante la obra.

### Combustible

El consumo se calcula según los metros perforados, el consumo por metro y el diámetro seleccionado:

```
Subtotal = metros de obra × galones por metro × precio del galón
```

El diámetro puede cambiarse desde la información de la obra y el total se recalcula con el consumo correspondiente.

### Control presupuesto vs. real

El semáforo utiliza estas reglas:

- **Verde:** desviación menor o igual a 0 %.

- **Amarillo:** desviación mayor a 0 % y menor o igual a 10 %.

- **Rojo:** desviación superior al 10 %.

El sistema también calcula el sobrecosto, la utilidad real y el rendimiento en metros por día. El sobrecosto consume primero el valor disponible de imprevistos y solo el excedente reduce la utilidad.

## Conexión con el backend

Por defecto, el frontend se conecta con el backend en:

```
http://localhost:8080
```

La aplicación utiliza `fetch` para consultar y modificar los recursos REST del backend:

```
/api/obra
/api/cotizacion
/api/cotizacion/{id}/resumen
/api/detalle-cotizacion
/api/gasto-real
/api/ejecucion-obra
/api/parametro
/api/rubro
/api/tipo-proyecto
/api/consumo-combustible
/api/catalogo-precio
```

La URL base del backend puede cambiarse desde el navegador utilizando la configuración almacenada en `localStorage` con la clave `igmas-api-base`.

## Requisitos

- Navegador moderno: Chrome, Edge o Firefox.

- Backend IGMAS ejecutándose en el puerto `8080`.

- Base de datos MySQL configurada según el repositorio [BaseDeDatos_IGMAS](https://github.com/Johanbadillo/BaseDeDatos_IGMAS.git).

- Un servidor estático local para servir el frontend.


## Orden de instalación del sistema completo

1. Crear la base de datos ejecutando el SQL del repositorio [BaseDeDatos_IGMAS](https://github.com/Johanbadillo/BaseDeDatos_IGMAS.git).

1. Verificar que MySQL esté activo.

1. Configurar las credenciales de la base de datos en el backend.

1. Iniciar el backend desde [Backend_IGMAS](https://github.com/Johanbadillo/Backend_IGMAS.git).

1. Confirmar que el backend esté disponible en `http://localhost:8080`.

1. Iniciar este frontend con Live Server o un servidor estático.

1. Abrir `index.html` y validar que el Dashboard cargue la información.

## Caso de prueba incluido

La base de datos contiene el caso de una perforación de **120 metros lineales para anclajes de un talud**, con diámetro de **4 pulgadas** y una duración planeada de **6 días**.

La ejecución real corresponde a **120 metros en 7 días**, lo que permite demostrar el control de desviaciones, gastos reales, sobrecostos y rendimiento.

## Estructura del frontend

```
Front_IGMAS-v8/
├── index.html
├── script.js
├── style.css
├── jspdf.umd.min.js
├── jspdf.plugin.autotable.min.js
├── README.md
└── assets/
    ├── igmas-hero.jpg
    ├── igmas-materials.jpg
    └── logo-horizontal.svg
```

## Tecnologías

- HTML5.

- CSS3.

- JavaScript.

- Fetch API.

- jsPDF.

- jsPDF AutoTable.

- Backend REST con Spring Boot.

- MySQL.

## Notas importantes

- El frontend no contiene la base de datos ni el backend; ambos se encuentran en los repositorios enlazados al inicio.

- El backend debe permitir mediante CORS el origen y puerto donde se sirva este frontend.

- Los parámetros de cálculo, los precios del catálogo, los rubros y los tipos de proyecto deben existir en la base de datos.

- Para que el resumen financiero funcione correctamente, la base de datos debe incluir las vistas SQL requeridas por el backend.

- Los archivos PDF se generan directamente desde el navegador.
