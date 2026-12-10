/** Los 6 roles del personal (RF17), cargados en seguridad.rol por datos-semilla.sql. */
export const ROLES = [
  'MESA_PARTES',
  'EVALUADOR',
  'INSPECTOR',
  'CAJA',
  'JEFATURA',
  'ADMINISTRADOR',
] as const;

export type Rol = (typeof ROLES)[number];

export const esRol = (valor: unknown): valor is Rol =>
  typeof valor === 'string' && (ROLES as readonly string[]).includes(valor);

/**
 * 023 (decisión de la usuaria, 2026-12-10): el ADMINISTRADOR accede a todo el sistema, como si
 * tuviera todos los roles. Cada acción que hace queda en la auditoría con su nombre.
 */
export const tieneAccesoTotal = (roles: readonly string[]): boolean =>
  roles.includes('ADMINISTRADOR');
