# Importar paquetes autorizados en ZY CRAK

## Qué se puede importar

El panel ZY CRAK ADMIN permite publicar un ZIP32 que contenga un juego o una aplicación Windows que el administrador tenga derecho a distribuir. No se incluyen juegos comerciales en este repositorio.

**No subas copias de juegos protegidos sin permiso, contenido obtenido de fuentes no autorizadas ni archivos o parches cuyo propósito sea eliminar o eludir DRM.** La casilla de autorización y el texto de licencia registran una declaración del administrador; no constituyen una comprobación legal independiente ni una firma del editor.

## Límites y formato

- Archivo ZIP32 normal, de un solo volumen, sin cifrado.
- Tamaño máximo de subida: 4 GiB (ZIP64 todavía no se admite).
- Máximo de 20.000 entradas.
- Máximo de 50 GiB de contenido descomprimido.
- Se admiten los métodos Store y Deflate.
- No se admiten rutas absolutas o de traversal, rutas con separadores Windows inseguros, nombres reservados de Windows, colisiones de nombres, enlaces simbólicos ni archivos especiales.
- Debe existir dentro del ZIP el ejecutable Windows que se declare en el formulario. Escribe su ruta relativa, por ejemplo `Game.exe` o `bin/Game.exe`.

El importador transmite el ZIP a un archivo temporal y procesa las entradas en streaming para calcular SHA-256. No necesita escribir los archivos descomprimidos en el servidor durante la inspección. El manifiesto publicado incluye el hash del paquete y el hash/tamaño de cada archivo.

## Pasos en el panel

1. Inicia sesión con la cuenta administradora.
2. Abre **ZY CRAK ADMIN** desde la barra lateral.
3. Introduce el título, categoría y versión.
4. Escribe la ruta relativa exacta del ejecutable que está dentro del ZIP.
5. Añade una descripción breve y una declaración de titularidad o permiso de distribución.
6. Selecciona el ZIP y confirma la casilla de autorización.
7. Pulsa **Validar ZIP, generar SHA-256 y publicar**. La respuesta muestra el número de archivos y el SHA-256 del paquete.

Si la validación falla, el paquete no se añade al catálogo. Las demos técnicas que ya aparecen en el catálogo siguen estando etiquetadas como demos y no son jugables.

## Confianza y seguridad

Un SHA-256 permite detectar cambios respecto del paquete y manifiesto registrados, pero por sí solo no demuestra quién creó el software ni que su distribución esté autorizada. Importa solo builds que hayas creado o revisado y de una fuente de confianza. Mantén actualizado Windows y tu protección antimalware, y prueba los paquetes nuevos en un entorno separado antes de instalarlos en tu equipo habitual.

El servidor no ejecuta el EXE durante la importación. El launcher solo intenta iniciarlo después de una instalación nativa verificada y una confirmación del servidor. No publiques el servidor en Internet ni compartas credenciales administrativas.

## Estado de esta fase

El flujo de importación, el registro de manifiestos y las pruebas unitarias están implementados en la rama de revisión. Aún faltan pruebas de extremo a extremo con un paquete autorizado real, en un PC Windows físico, y la creación/validación del paquete MSI/NSIS.
