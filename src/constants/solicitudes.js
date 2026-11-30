// Unidades / CECOs disponibles en AquaChile
export const CECOS_DISPONIBLES = [
  'CECO Planta Norte',
  'CECO Planta Sur',
  'CECO Centro de Cultivo Norte',
  'CECO Centro de Cultivo Sur',
  'CECO Procesamiento Primario',
  'CECO Procesamiento Secundario',
  'CECO Logística y Distribución',
  'CECO Mantenimiento Industrial',
  'CECO Calidad y Medio Ambiente',
  'CECO Administración Central',
  'CECO Recursos Humanos',
  'CECO Finanzas y Contabilidad',
  'CECO Tecnologías de Información',
  'CECO Comercial y Ventas',
  'CECO Supply Chain',
  'CECO I+D e Innovación',
  'CECO Sostenibilidad y Certificaciones',
  'CECO Asuntos Corporativos',
];

// Ubicaciones / Lugares donde AquaChile tiene operaciones en Chile
export const UBICACIONES_DISPONIBLES = [
  // Región de Los Lagos
  'Puerto Montt',
  'Puerto Varas',
  'Cochamó',
  'Maullín',
  'Calbuco',
  'Ancud',
  'Castro',
  'Quellón',
  'Chonchi',
  'Dalcahue',
  'Quinchao',
  'Curaco de Vélez',
  'Puqueldón',
  'Chaitén',
  'Futaleufú',
  'Palena',
  // Región de Aysén
  'Puerto Aysén',
  'Coyhaique',
  'Chile Chico',
  'Cisnes',
  'Guaitecas',
  'Lago Verde',
  'Río Ibáñez',
  'Tortel',
  'O\'Higgins',
  // Región de Magallanes
  'Punta Arenas',
  'Puerto Natales',
  'Porvenir',
  'Primavera',
  'Timaukel',
  'Torres del Paine',
  // Región de Los Ríos
  'Valdivia',
  'La Unión',
  'Río Bueno',
  'Futrono',
  'Lago Ranco',
  'Mariquina',
  'Corral',
  'Lanco',
  'Panguipulli',
  'Los Lagos',
  'Máfil',
  'Paillaco',
  // Otras regiones con presencia
  'Santiago',
  'Concepción',
  'Temuco',
  'Osorno',
];

// Obtener CECOs como opciones para select
export function getCecoOptions() {
  return CECOS_DISPONIBLES.map(ceco => ({ value: ceco, label: ceco }));
}

// Obtener ubicaciones como opciones para select
export function getUbicacionOptions() {
  return UBICACIONES_DISPONIBLES.map(ubicacion => ({ value: ubicacion, label: ubicacion }));
}