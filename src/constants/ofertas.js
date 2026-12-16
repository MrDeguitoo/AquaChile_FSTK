// Constantes para Ofertas de Empleo

export const MODALIDADES = [
  { value: 'presencial', label: 'Presencial' },
  { value: 'hibrido', label: 'Híbrido' },
  { value: 'remoto', label: 'Remoto' },
];

export const TIPOS_CONTRATO = [
  'Indefinido',
  'Plazo fijo',
  'Práctica profesional',
  'Contrato de aprendizaje',
  'Honorarios',
  'Otro',
];

export const ESTADOS_OFERTA = [
  { value: 'borrador', label: 'Borrador', color: 'bg-gray-100 text-gray-700' },
  { value: 'publicada', label: 'Publicada', color: 'bg-emerald-100 text-emerald-700' },
  { value: 'cerrada', label: 'Cerrada', color: 'bg-red-100 text-red-700' },
];

export function getEstadoColor(estado) {
  const found = ESTADOS_OFERTA.find(e => e.value === estado);
  return found?.color || 'bg-gray-100 text-gray-700';
}

export function getEstadoLabel(estado) {
  const found = ESTADOS_OFERTA.find(e => e.value === estado);
  return found?.label || estado;
}

export function getModalidadLabel(modalidad) {
  const found = MODALIDADES.find(m => m.value === modalidad);
  return found?.label || modalidad;
}