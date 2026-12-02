/**
 * Iniciales del nombre del usuario para el círculo del menú del personal (018, data-model):
 * la primera letra de las dos primeras palabras, en mayúsculas ("Ana Quispe" da "AQ"); una sola si
 * hay una palabra; "?" si el nombre está vacío. Respeta las tildes y la ñ.
 */
export const iniciales = (nombreCompleto: string): string => {
  const palabras = nombreCompleto.trim().split(/\s+/).filter(Boolean);
  if (palabras.length === 0) {
    return '?';
  }
  return palabras
    .slice(0, 2)
    .map((palabra) => Array.from(palabra)[0] ?? '')
    .join('')
    .toLocaleUpperCase('es-PE');
};
