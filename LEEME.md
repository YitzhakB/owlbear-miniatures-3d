# Miniatures 3D para Owlbear Rodeo

Miniatura estática con giro de 360°, sin panel de control. La extensión añade un botón en la barra de herramientas: al pulsarlo coloca la figura chibi con texturas en el centro de la vista y conserva la herramienta activa.

Selecciona una miniatura para mostrar su aro dorado. Arrastra hacia los lados el botón de giro situado encima de la figura para cambiar su orientación. Arrastra la ficha para moverla y usa el fondo con los controles habituales de Owlbear. El aro solo lo ve quien selecciona la ficha. La orientación y posición se comparten con el resto de la sala.

Owlbear muestra 72 vistas transparentes del mismo modelo GLB (pasos de 5°); la demostración web utiliza las mismas vistas que Owlbear. No hay animación ni cámara 3D en el mapa. Las miniaturas del guerrero anteriores conservan sus vistas. Las nuevas fichas usan el modelo chibi proporcionado por el usuario, renderizado en `public/frames/chibi/`. El GLB original no se publica en el repositorio.

## Desarrollo y comprobación

Requiere Node.js 22 o posterior.

```sh
npm ci
npm test
npm run dev
```

`npm run build` genera `dist/`. Las rutas relativas permiten publicarlo bajo un subdirectorio de GitHub Pages.

## Instalar

1. En GitHub Settings → Pages selecciona **Deploy from a branch**, rama `main`, carpeta `/docs`. `docs/` ya incluye la versión compilada; para actualizarla usa `npm run prepare:pages`.
2. En Owlbear abre el gestor de extensiones y añade una extensión personalizada con la URL `https://<usuario>.github.io/owlbear-miniatures-3d/manifest.json`.
3. Actívala en la sala, abre una escena y pulsa el icono de miniatura en la barra lateral.

## Comprobaciones

Las pruebas automáticas comprueban las 72 vistas, el GLB, el giro completo, las rutas bajo subdirectorios, selección y limpieza de controles, movimiento, cambio de escena y la prevención de giros duplicados entre clientes. Las pruebas del controlador usan un adaptador del SDK; no sustituyen la comprobación dentro de una sala real con dos clientes.

El aro es un elemento local sin captura de ratón. El botón dorado usa una ventana transparente de solo 64 × 64 píxeles encima de la miniatura. Recibe el arrastre directamente y precarga las 72 vistas. El resto del mapa conserva sus controles normales. El control gris nativo de Owlbear sigue siendo un giro 2D; para ver las caras 3D durante el gesto se utiliza el botón dorado.
