// jsdom no trae tipos; solo se usa en las pruebas de pantallas.
declare module 'jsdom' {
  export const JSDOM: any
}
