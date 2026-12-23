# Tallercito

ERP del taller: órdenes de trabajo, presupuestos y órdenes de compra, facturas, caja, compras, stock y clientes.

- `src/nucleo`: datos, reglas del negocio y lectores del escáner. Todo cambio de datos pasa por `acciones.js`.
- `src/ui`: piezas de interfaz compartidas.
- `src/pantallas`: una por sección.

`npm run dev` y abrir `/?demo` usa datos inventados en memoria, sin tocar los reales.
