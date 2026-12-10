// 023 (decisión de la usuaria, 2026-12-10): el ADMINISTRADOR accede a todo el sistema. En el portal
// cuenta como si tuviera todos los roles: ve todas las opciones del menú y todas las pantallas. El
// servidor aplica la misma regla (RolesGuard) y deja cada acción en la auditoría con su nombre.

const TODOS_LOS_ROLES = [
  'MESA_PARTES',
  'EVALUADOR',
  'INSPECTOR',
  'CAJA',
  'JEFATURA',
  'ADMINISTRADOR',
] as const;

/** Los roles con los que se decide qué puede ver o hacer la persona. */
export const rolesEfectivos = (roles: readonly string[]): readonly string[] =>
  roles.includes('ADMINISTRADOR') ? TODOS_LOS_ROLES : roles;

/** `true` si la persona tiene (o, como ADMINISTRADOR, cuenta con) alguno de esos roles. */
export const tieneAlgunRol = (roles: readonly string[], buscados: readonly string[]): boolean => {
  const efectivos = rolesEfectivos(roles);
  return buscados.some((rol) => efectivos.includes(rol));
};
