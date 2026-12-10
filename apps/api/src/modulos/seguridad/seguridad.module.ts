import { BuzonPruebas } from '../../compartido/infraestructura/buzon-pruebas';
import { EnviadorOtpBuzon } from './infraestructura/enviador-otp-buzon';
import { CerrarSesionesDeUsuario } from './aplicacion/cerrar-sesiones-de-usuario';
import { DesbloquearCuenta } from './aplicacion/desbloquear-cuenta';
import { ObtenerFichaUsuario } from './aplicacion/obtener-ficha-usuario';
import { ObtenerMiPerfil } from './aplicacion/obtener-mi-perfil';
import { ObtenerPanel } from './aplicacion/obtener-panel';
import type { BloqueosCuentas } from './dominio/puertos/bloqueos-cuentas';
import type { ConsultaPanel } from './dominio/puertos/consulta-panel';
import { BloqueosCuentasRedis } from './infraestructura/bloqueos-cuentas-redis';
import { ConsultaPanelPostgres } from './infraestructura/consulta-panel-postgres';
import { ConsultarAuditoria } from './aplicacion/consultar-auditoria';
import { AdministradorController } from './presentacion/administrador.controller';
import { DespachadorEventos } from '../../compartido/infraestructura/despachador-eventos';
import { RegistrarEventoConfiguracion } from './aplicacion/registrar-evento-configuracion';
import {
  EVENTOS_CONFIGURACION,
  manejadorConfiguracion,
} from './infraestructura/manejadores-configuracion';
import { Global, Logger, Module, type OnModuleInit } from '@nestjs/common';
import type Redis from 'ioredis';
import { CONFIGURACION, type Configuracion } from '../../compartido/infraestructura/configuracion';
import { PrismaServicio } from '../../compartido/infraestructura/prisma.servicio';
import { REDIS_CLIENTE } from '../../compartido/infraestructura/redis.proveedor';
import { ActualizarUsuario } from './aplicacion/actualizar-usuario';
import { AsignarClaveTemporal } from './aplicacion/asignar-clave-temporal';
import { BuscarUsuarios } from './aplicacion/buscar-usuarios';
import { CambiarClave } from './aplicacion/cambiar-clave';
import { CerrarSesion } from './aplicacion/cerrar-sesion';
import { CrearPrimerAdministrador } from './aplicacion/crear-primer-administrador';
import { CrearUsuario } from './aplicacion/crear-usuario';
import { IniciarSesion } from './aplicacion/iniciar-sesion';
import { ListarUsuarios } from './aplicacion/listar-usuarios';
import { ReemplazarRoles } from './aplicacion/reemplazar-roles';
import { RenovarSesion } from './aplicacion/renovar-sesion';
import { VerificarOtp } from './aplicacion/verificar-otp';
import { DESFASE_LIMA_MINUTOS, minutosDeHora } from './dominio/jornada-laboral';
import type { AlmacenVersionSeguridad } from './dominio/puertos/almacen-version-seguridad';
import type { EmisorTokens } from './dominio/puertos/emisor-tokens';
import type { EnviadorOTP } from './dominio/puertos/enviador-otp';
import type { GeneradorSecretos } from './dominio/puertos/generador-secretos';
import type { HasherClaves } from './dominio/puertos/hasher-claves';
import type { LimitadorIntentos } from './dominio/puertos/limitador-intentos';
import type { RegistroEventosSeguridad } from './dominio/puertos/registro-eventos-seguridad';
import type { Reloj } from './dominio/puertos/reloj';
import type { RepositorioCodigosOtp } from './dominio/puertos/repositorio-codigos-otp';
import type { RepositorioAuditoria } from './dominio/puertos/repositorio-auditoria';
import type { RepositorioSesiones } from './dominio/puertos/repositorio-sesiones';
import type { RepositorioUsuarios } from './dominio/puertos/repositorio-usuarios';
import type { ProtectorDatos } from '../../compartido/dominio/protector-datos';
import { PROTECTOR_DATOS } from '../../compartido/infraestructura/protector-datos-aes-gcm';
import { ConfirmarIdentidadEnLinea } from './aplicacion/confirmar-identidad-en-linea';
import { ResolverUsuarioAutenticado } from './aplicacion/resolver-usuario-autenticado';
import { VerificarIdentidadAdministrado } from './aplicacion/verificar-identidad-administrado';
import { VerificarOtpAdministrado } from './aplicacion/verificar-otp-administrado';
import type { EmisorTokensIdentidad } from './dominio/puertos/emisor-tokens';
import type { LimitadorIntentosIdentidad } from './dominio/puertos/limitador-intentos';
import type { RepositorioVerificaciones } from './dominio/puertos/repositorio-verificaciones';
import type { ServicioIdentificacion } from './dominio/puertos/servicio-identificacion';
import { FachadaSeguridad } from './fachada';
import { VerificarIdentidadPresencial } from './aplicacion/verificar-identidad-presencial';
import { SolicitanteGuard } from './presentacion/solicitante.guard';
import { ConsultaOPersonalGuard } from './presentacion/consulta-o-personal.guard';
import { RepositorioVerificacionesPostgres } from './infraestructura/repositorio-verificaciones-postgres';
import { ServicioIdentificacionSimulado } from './infraestructura/servicio-identificacion-simulado';
import { IdentidadController } from './presentacion/identidad.controller';
import { TokenIdentidadGuard } from './presentacion/token-identidad.guard';
import { AlmacenVersionSeguridadRedis } from './infraestructura/almacen-version-seguridad-redis';
import { EmisorTokensJwt } from './infraestructura/emisor-tokens-jwt';
import { LectorNombresUsuariosPostgres } from './infraestructura/lector-nombres-usuarios-postgres';
import { EnviadorOtpSimulado } from './infraestructura/enviador-otp-simulado';
import { GeneradorSecretosCrypto } from './infraestructura/generador-secretos-crypto';
import { HasherClavesArgon2 } from './infraestructura/hasher-claves-argon2';
import { LimitadorIntentosRedis } from './infraestructura/limitador-intentos-redis';
import { RegistroEventosSeguridadLogger } from './infraestructura/registro-eventos-seguridad-logger';
import { RelojSistema } from './infraestructura/reloj-sistema';
import { RepositorioCodigosOtpPostgres } from './infraestructura/repositorio-codigos-otp-postgres';
import { RepositorioSesionesPostgres } from './infraestructura/repositorio-sesiones-postgres';
import { RepositorioAuditoriaPostgres } from './infraestructura/repositorio-auditoria-postgres';
import { RepositorioUsuariosPostgres } from './infraestructura/repositorio-usuarios-postgres';
import { FachadaCatalogo } from '../catalogo/fachada';
import { FachadaTramites } from '../tramites/fachada';
import { ExigenciasTramiteFachadas } from './infraestructura/exigencias-tramite-fachadas';
import { AuthController } from './presentacion/auth.controller';
import { JwtAuthGuard } from './presentacion/jwt-auth.guard';
import { RolesGuard } from './presentacion/roles.guard';
import { PerfilController } from './presentacion/perfil.controller';
import { UsuariosController } from './presentacion/usuarios.controller';
import {
  ALMACEN_VERSION_SEGURIDAD,
  EMISOR_TOKENS,
  ENVIADOR_OTP,
  GENERADOR_SECRETOS,
  HASHER_CLAVES,
  LIMITADOR_INTENTOS,
  REGISTRO_EVENTOS_SEGURIDAD,
  RELOJ,
  REPOSITORIO_CODIGOS_OTP,
  REPOSITORIO_SESIONES,
  REPOSITORIO_USUARIOS,
  REPOSITORIO_VERIFICACIONES,
  REPOSITORIO_AUDITORIA,
  SERVICIO_IDENTIFICACION,
  BLOQUEOS_CUENTAS,
  CONSULTA_PANEL,
} from './tokens';

// Raíz de composición del módulo Seguridad: conecta los puertos del dominio con sus adaptadores.
// Es global para que los guards que exporta la fachada resuelvan sus dependencias en cualquier
// módulo sin que este importe el interior de `seguridad` (contracts/control-permisos.md).
@Global()
@Module({
  controllers: [
    AuthController,
    UsuariosController,
    IdentidadController,
    AdministradorController,
    PerfilController,
  ],
  providers: [
    // ---------------------------------------------------------------- adaptadores
    { provide: HASHER_CLAVES, useFactory: (): HasherClaves => new HasherClavesArgon2() },
    {
      provide: GENERADOR_SECRETOS,
      inject: [CONFIGURACION],
      useFactory: (configuracion: Configuracion): GeneradorSecretos =>
        new GeneradorSecretosCrypto(configuracion.claveHmacDatos),
    },
    {
      provide: EMISOR_TOKENS,
      inject: [CONFIGURACION],
      // Implementa también `EmisorTokensIdentidad` (token del administrado, 004).
      useFactory: (configuracion: Configuracion): EmisorTokensJwt =>
        new EmisorTokensJwt(configuracion.jwtSecreto),
    },
    { provide: RELOJ, useFactory: (): Reloj => new RelojSistema() },
    {
      provide: REGISTRO_EVENTOS_SEGURIDAD,
      useFactory: (): RegistroEventosSeguridad => new RegistroEventosSeguridadLogger(),
    },
    {
      provide: REPOSITORIO_USUARIOS,
      inject: [PrismaServicio, PROTECTOR_DATOS],
      useFactory: (prisma: PrismaServicio, protector: ProtectorDatos): RepositorioUsuarios =>
        new RepositorioUsuariosPostgres(prisma, protector),
    },
    {
      // Auditoría de seguridad, solo de agregar (009, research §R-01).
      provide: REPOSITORIO_AUDITORIA,
      inject: [PrismaServicio],
      useFactory: (prisma: PrismaServicio): RepositorioAuditoria =>
        new RepositorioAuditoriaPostgres(prisma),
    },
    {
      provide: REPOSITORIO_CODIGOS_OTP,
      inject: [PrismaServicio],
      useFactory: (prisma: PrismaServicio): RepositorioCodigosOtp =>
        new RepositorioCodigosOtpPostgres(prisma),
    },
    {
      provide: REPOSITORIO_SESIONES,
      inject: [PrismaServicio],
      useFactory: (prisma: PrismaServicio): RepositorioSesiones =>
        new RepositorioSesionesPostgres(prisma),
    },
    {
      // Simulado (Redis) o buzón de pruebas (Redis + Mailpit, 009). Ninguno se admite en producción
      // y 'sms' todavía no tiene proveedor (FR-031); la configuración lo rechaza al arrancar.
      provide: ENVIADOR_OTP,
      inject: [REDIS_CLIENTE, CONFIGURACION],
      useFactory: (redis: Redis, configuracion: Configuracion): EnviadorOTP => {
        const simulado = new EnviadorOtpSimulado(redis);
        return configuracion.envioOtp === 'buzon'
          ? new EnviadorOtpBuzon(simulado, new BuzonPruebas(configuracion.smtpBuzonUrl))
          : simulado;
      },
    },
    {
      // Versión de seguridad y sesiones revocadas compartidas por todas las instancias (§R-07).
      provide: ALMACEN_VERSION_SEGURIDAD,
      inject: [REDIS_CLIENTE, REGISTRO_EVENTOS_SEGURIDAD],
      useFactory: (redis: Redis, eventos: RegistroEventosSeguridad): AlmacenVersionSeguridad =>
        new AlmacenVersionSeguridadRedis(redis, eventos),
    },
    {
      // Contadores de intentos compartidos por todas las instancias (FR-006 a FR-009, §R-08).
      provide: LIMITADOR_INTENTOS,
      inject: [REDIS_CLIENTE, PROTECTOR_DATOS],
      // Implementa también `LimitadorIntentosIdentidad` (identidad del administrado, 004).
      useFactory: (redis: Redis, protector: ProtectorDatos): LimitadorIntentosRedis =>
        new LimitadorIntentosRedis(redis, protector),
    },
    {
      provide: SERVICIO_IDENTIFICACION,
      inject: [CONFIGURACION],
      // 016, historia 7 (research R-11): el modo de demostración es una opción del simulado; el
      // aviso no lleva datos personales.
      useFactory: (configuracion: Configuracion): ServicioIdentificacion => {
        if (configuracion.identificacionModo === 'demostracion') {
          new Logger('Identificacion').warn(
            'identificación en modo de demostración: no se verifica con RENIEC ni SUNAT',
          );
        }
        return new ServicioIdentificacionSimulado(undefined, configuracion.identificacionModo);
      },
    },
    {
      provide: REPOSITORIO_VERIFICACIONES,
      inject: [PrismaServicio],
      useFactory: (prisma: PrismaServicio): RepositorioVerificaciones =>
        new RepositorioVerificacionesPostgres(prisma),
    },
    {
      provide: ResolverUsuarioAutenticado,
      inject: [ALMACEN_VERSION_SEGURIDAD, REPOSITORIO_USUARIOS],
      useFactory: (almacen: AlmacenVersionSeguridad, usuarios: RepositorioUsuarios) =>
        new ResolverUsuarioAutenticado({ almacen, usuarios }),
    },

    // ---------------------------------------------------------------- casos de uso
    {
      // Bloqueos del ingreso para el panel y la ficha (009, research §R-05).
      provide: BLOQUEOS_CUENTAS,
      inject: [REDIS_CLIENTE, PROTECTOR_DATOS],
      useFactory: (redis: Redis, protector: ProtectorDatos): BloqueosCuentas =>
        new BloqueosCuentasRedis(redis, protector),
    },
    {
      provide: CONSULTA_PANEL,
      inject: [PrismaServicio],
      useFactory: (prisma: PrismaServicio): ConsultaPanel => new ConsultaPanelPostgres(prisma),
    },
    {
      provide: ObtenerPanel,
      inject: [CONSULTA_PANEL, BLOQUEOS_CUENTAS, REPOSITORIO_AUDITORIA, RELOJ],
      useFactory: (
        consulta: ConsultaPanel,
        bloqueos: BloqueosCuentas,
        auditoria: RepositorioAuditoria,
        reloj: Reloj,
      ) => new ObtenerPanel({ consulta, bloqueos, auditoria, reloj }),
    },
    {
      provide: ObtenerFichaUsuario,
      inject: [
        REPOSITORIO_USUARIOS,
        CONSULTA_PANEL,
        BLOQUEOS_CUENTAS,
        REPOSITORIO_AUDITORIA,
        RELOJ,
      ],
      useFactory: (
        usuarios: RepositorioUsuarios,
        consulta: ConsultaPanel,
        bloqueos: BloqueosCuentas,
        auditoria: RepositorioAuditoria,
        reloj: Reloj,
      ) => new ObtenerFichaUsuario({ usuarios, consulta, bloqueos, auditoria, reloj }),
    },
    {
      // Mi perfil (011): mismos puertos que la ficha, sin bloqueos, historial ni eventos.
      provide: ObtenerMiPerfil,
      inject: [REPOSITORIO_USUARIOS, CONSULTA_PANEL, REPOSITORIO_AUDITORIA, RELOJ],
      useFactory: (
        usuarios: RepositorioUsuarios,
        consulta: ConsultaPanel,
        auditoria: RepositorioAuditoria,
        reloj: Reloj,
      ) => new ObtenerMiPerfil({ usuarios, consulta, auditoria, reloj }),
    },
    {
      provide: CerrarSesionesDeUsuario,
      inject: [REPOSITORIO_USUARIOS, REPOSITORIO_SESIONES, ALMACEN_VERSION_SEGURIDAD, RELOJ],
      useFactory: (
        usuarios: RepositorioUsuarios,
        sesiones: RepositorioSesiones,
        almacen: AlmacenVersionSeguridad,
        reloj: Reloj,
      ) => new CerrarSesionesDeUsuario({ usuarios, sesiones, almacen, reloj }),
    },
    {
      provide: DesbloquearCuenta,
      inject: [REPOSITORIO_USUARIOS, BLOQUEOS_CUENTAS, REPOSITORIO_AUDITORIA, RELOJ],
      useFactory: (
        usuarios: RepositorioUsuarios,
        bloqueos: BloqueosCuentas,
        auditoria: RepositorioAuditoria,
        reloj: Reloj,
      ) => new DesbloquearCuenta({ usuarios, bloqueos, auditoria, reloj }),
    },
    {
      provide: ConsultarAuditoria,
      inject: [REPOSITORIO_AUDITORIA, RELOJ],
      useFactory: (auditoria: RepositorioAuditoria, reloj: Reloj) =>
        new ConsultarAuditoria({ auditoria, reloj }),
    },
    {
      provide: RegistrarEventoConfiguracion,
      inject: [REPOSITORIO_AUDITORIA],
      useFactory: (auditoria: RepositorioAuditoria) => new RegistrarEventoConfiguracion(auditoria),
    },
    {
      provide: IniciarSesion,
      inject: [
        REPOSITORIO_USUARIOS,
        REPOSITORIO_CODIGOS_OTP,
        HASHER_CLAVES,
        GENERADOR_SECRETOS,
        PROTECTOR_DATOS,
        ENVIADOR_OTP,
        RELOJ,
        REGISTRO_EVENTOS_SEGURIDAD,
        LIMITADOR_INTENTOS,
        REPOSITORIO_AUDITORIA,
      ],
      useFactory: (
        usuarios: RepositorioUsuarios,
        codigos: RepositorioCodigosOtp,
        hasher: HasherClaves,
        generador: GeneradorSecretos,
        protector: ProtectorDatos,
        enviador: EnviadorOTP,
        reloj: Reloj,
        eventos: RegistroEventosSeguridad,
        limitador: LimitadorIntentos,
        auditoria: RepositorioAuditoria,
      ) =>
        new IniciarSesion({
          usuarios,
          codigos,
          hasher,
          generador,
          protector,
          enviador,
          reloj,
          eventos,
          limitador,
          auditoria,
        }),
    },
    {
      provide: VerificarOtp,
      inject: [
        REPOSITORIO_CODIGOS_OTP,
        REPOSITORIO_USUARIOS,
        REPOSITORIO_SESIONES,
        GENERADOR_SECRETOS,
        EMISOR_TOKENS,
        RELOJ,
        REGISTRO_EVENTOS_SEGURIDAD,
        LIMITADOR_INTENTOS,
        REPOSITORIO_AUDITORIA,
        PROTECTOR_DATOS,
        CONFIGURACION,
      ],
      useFactory: (
        codigos: RepositorioCodigosOtp,
        usuarios: RepositorioUsuarios,
        sesiones: RepositorioSesiones,
        generador: GeneradorSecretos,
        emisor: EmisorTokens,
        reloj: Reloj,
        eventos: RegistroEventosSeguridad,
        limitador: LimitadorIntentos,
        auditoria: RepositorioAuditoria,
        protector: ProtectorDatos,
        configuracion: Configuracion,
      ) => {
        // 022: la sesión dura hasta el fin de la jornada laboral (hora de Lima), si está configurada.
        const finMinutos =
          configuracion.jornadaFin === undefined ? null : minutosDeHora(configuracion.jornadaFin);
        return new VerificarOtp({
          codigos,
          usuarios,
          sesiones,
          generador,
          emisor,
          reloj,
          eventos,
          limitador,
          auditoria,
          protector,
          ...(finMinutos === null
            ? {}
            : {
                jornada: {
                  finMinutos,
                  desfaseUtcMinutos: DESFASE_LIMA_MINUTOS,
                  horasFueraDeJornada: 8,
                },
              }),
        });
      },
    },
    {
      provide: RenovarSesion,
      inject: [
        REPOSITORIO_SESIONES,
        REPOSITORIO_USUARIOS,
        GENERADOR_SECRETOS,
        EMISOR_TOKENS,
        RELOJ,
        REGISTRO_EVENTOS_SEGURIDAD,
        ALMACEN_VERSION_SEGURIDAD,
      ],
      useFactory: (
        sesiones: RepositorioSesiones,
        usuarios: RepositorioUsuarios,
        generador: GeneradorSecretos,
        emisor: EmisorTokens,
        reloj: Reloj,
        eventos: RegistroEventosSeguridad,
        almacen: AlmacenVersionSeguridad,
      ) => new RenovarSesion({ sesiones, usuarios, generador, emisor, reloj, eventos, almacen }),
    },
    {
      provide: CerrarSesion,
      inject: [REPOSITORIO_SESIONES, GENERADOR_SECRETOS, RELOJ, ALMACEN_VERSION_SEGURIDAD],
      useFactory: (
        sesiones: RepositorioSesiones,
        generador: GeneradorSecretos,
        reloj: Reloj,
        almacen: AlmacenVersionSeguridad,
      ) => new CerrarSesion({ sesiones, generador, reloj, almacen }),
    },
    {
      provide: CambiarClave,
      inject: [
        REPOSITORIO_USUARIOS,
        REPOSITORIO_SESIONES,
        HASHER_CLAVES,
        GENERADOR_SECRETOS,
        EMISOR_TOKENS,
        RELOJ,
        REGISTRO_EVENTOS_SEGURIDAD,
        ALMACEN_VERSION_SEGURIDAD,
        LIMITADOR_INTENTOS,
      ],
      useFactory: (
        usuarios: RepositorioUsuarios,
        sesiones: RepositorioSesiones,
        hasher: HasherClaves,
        generador: GeneradorSecretos,
        emisor: EmisorTokens,
        reloj: Reloj,
        eventos: RegistroEventosSeguridad,
        almacen: AlmacenVersionSeguridad,
        limitador: LimitadorIntentos,
      ) =>
        new CambiarClave({
          usuarios,
          sesiones,
          hasher,
          generador,
          emisor,
          reloj,
          eventos,
          almacen,
          limitador,
        }),
    },

    {
      provide: CrearPrimerAdministrador,
      inject: [REPOSITORIO_USUARIOS, HASHER_CLAVES, GENERADOR_SECRETOS, RELOJ],
      useFactory: (
        usuarios: RepositorioUsuarios,
        hasher: HasherClaves,
        generador: GeneradorSecretos,
        reloj: Reloj,
      ) => new CrearPrimerAdministrador({ usuarios, hasher, generador, reloj }),
    },

    // ---------------------------------------------------------------- gestión de usuarios (US5)
    {
      provide: ListarUsuarios,
      inject: [REPOSITORIO_USUARIOS],
      useFactory: (usuarios: RepositorioUsuarios) => new ListarUsuarios({ usuarios }),
    },
    {
      provide: BuscarUsuarios,
      inject: [REPOSITORIO_USUARIOS],
      useFactory: (usuarios: RepositorioUsuarios) => new BuscarUsuarios({ usuarios }),
    },
    {
      provide: CrearUsuario,
      inject: [REPOSITORIO_USUARIOS, HASHER_CLAVES, GENERADOR_SECRETOS, RELOJ],
      useFactory: (
        usuarios: RepositorioUsuarios,
        hasher: HasherClaves,
        generador: GeneradorSecretos,
        reloj: Reloj,
      ) => new CrearUsuario({ usuarios, hasher, generador, reloj }),
    },
    {
      provide: ActualizarUsuario,
      inject: [
        REPOSITORIO_USUARIOS,
        REPOSITORIO_SESIONES,
        ALMACEN_VERSION_SEGURIDAD,
        RELOJ,
        REGISTRO_EVENTOS_SEGURIDAD,
      ],
      useFactory: (
        usuarios: RepositorioUsuarios,
        sesiones: RepositorioSesiones,
        almacen: AlmacenVersionSeguridad,
        reloj: Reloj,
        eventos: RegistroEventosSeguridad,
      ) => new ActualizarUsuario({ usuarios, sesiones, almacen, reloj, eventos }),
    },
    {
      provide: ReemplazarRoles,
      inject: [REPOSITORIO_USUARIOS, ALMACEN_VERSION_SEGURIDAD, RELOJ, REGISTRO_EVENTOS_SEGURIDAD],
      useFactory: (
        usuarios: RepositorioUsuarios,
        almacen: AlmacenVersionSeguridad,
        reloj: Reloj,
        eventos: RegistroEventosSeguridad,
      ) => new ReemplazarRoles({ usuarios, almacen, reloj, eventos }),
    },
    {
      provide: AsignarClaveTemporal,
      inject: [
        REPOSITORIO_USUARIOS,
        REPOSITORIO_SESIONES,
        HASHER_CLAVES,
        ALMACEN_VERSION_SEGURIDAD,
        RELOJ,
        REGISTRO_EVENTOS_SEGURIDAD,
      ],
      useFactory: (
        usuarios: RepositorioUsuarios,
        sesiones: RepositorioSesiones,
        hasher: HasherClaves,
        almacen: AlmacenVersionSeguridad,
        reloj: Reloj,
        eventos: RegistroEventosSeguridad,
      ) => new AsignarClaveTemporal({ usuarios, sesiones, hasher, almacen, reloj, eventos }),
    },

    JwtAuthGuard,
    RolesGuard,
    // ------------------------------------------- identidad del administrado (004)
    {
      provide: VerificarIdentidadAdministrado,
      inject: [
        SERVICIO_IDENTIFICACION,
        REPOSITORIO_VERIFICACIONES,
        LIMITADOR_INTENTOS,
        GENERADOR_SECRETOS,
        PROTECTOR_DATOS,
        ENVIADOR_OTP,
        RELOJ,
        REPOSITORIO_AUDITORIA,
        REGISTRO_EVENTOS_SEGURIDAD,
        FachadaCatalogo,
        FachadaTramites,
      ],
      useFactory: (
        servicio: ServicioIdentificacion,
        verificaciones: RepositorioVerificaciones,
        limitador: LimitadorIntentosIdentidad,
        generador: GeneradorSecretos,
        protector: ProtectorDatos,
        enviador: EnviadorOTP,
        reloj: Reloj,
        auditoria: RepositorioAuditoria,
        eventos: RegistroEventosSeguridad,
        catalogo: FachadaCatalogo,
        tramites: FachadaTramites,
      ) =>
        new VerificarIdentidadAdministrado({
          servicio,
          verificaciones,
          limitador,
          generador,
          protector,
          enviador,
          reloj,
          auditoria,
          eventos,
          // Catálogo y Trámites son @Global(): se inyectan sin importar sus módulos (research R-03).
          exigencias: new ExigenciasTramiteFachadas(catalogo, tramites),
        }),
    },
    {
      provide: VerificarOtpAdministrado,
      inject: [
        REPOSITORIO_VERIFICACIONES,
        LIMITADOR_INTENTOS,
        GENERADOR_SECRETOS,
        EMISOR_TOKENS,
        RELOJ,
      ],
      useFactory: (
        verificaciones: RepositorioVerificaciones,
        limitador: LimitadorIntentosIdentidad,
        generador: GeneradorSecretos,
        emisor: EmisorTokensIdentidad,
        reloj: Reloj,
      ) => new VerificarOtpAdministrado({ verificaciones, limitador, generador, emisor, reloj }),
    },
    {
      provide: ConfirmarIdentidadEnLinea,
      inject: [REPOSITORIO_VERIFICACIONES, PROTECTOR_DATOS],
      useFactory: (verificaciones: RepositorioVerificaciones, protector: ProtectorDatos) =>
        new ConfirmarIdentidadEnLinea(verificaciones, protector),
    },
    {
      provide: FachadaSeguridad,
      inject: [ConfirmarIdentidadEnLinea, SERVICIO_IDENTIFICACION, EMISOR_TOKENS, PrismaServicio],
      useFactory: (
        confirmar: ConfirmarIdentidadEnLinea,
        servicio: ServicioIdentificacion,
        emisor: EmisorTokensJwt,
        prisma: PrismaServicio,
      ) =>
        new FachadaSeguridad(
          confirmar,
          new VerificarIdentidadPresencial(servicio),
          emisor,
          new LectorNombresUsuariosPostgres(prisma),
        ),
    },
    TokenIdentidadGuard,
    SolicitanteGuard,
    ConsultaOPersonalGuard,
  ],
  // Lo que necesitan los guards de la fachada cuando otro módulo los usa.
  exports: [
    EMISOR_TOKENS,
    ResolverUsuarioAutenticado,
    JwtAuthGuard,
    RolesGuard,
    TokenIdentidadGuard,
    SolicitanteGuard,
    ConsultaOPersonalGuard,
    FachadaSeguridad,
  ],
})
export class SeguridadModule implements OnModuleInit {
  constructor(
    private readonly despachador: DespachadorEventos,
    private readonly registrarConfiguracion: RegistrarEventoConfiguracion,
  ) {}

  /** Cambios de catálogo y feriados que llegan por la cola a la auditoría (research §R-02, 009). */
  onModuleInit(): void {
    for (const { tipo, accion } of EVENTOS_CONFIGURACION) {
      this.despachador.registrar(
        tipo,
        manejadorConfiguracion(this.registrarConfiguracion, tipo, accion),
      );
    }
  }
}
