import {
  ErrorArchivoDemasiadoGrande,
  ErrorPermisoNoValido,
  ErrorTipoArchivoNoPermitido,
} from '../../../../../src/modulos/tramites/aplicacion/errores';
import {
  limpiarNombreArchivo,
  SubirDocumento,
} from '../../../../../src/modulos/tramites/aplicacion/subir-documento';
import { ErrorValidacionSolicitud } from '../../../../../src/modulos/tramites/dominio/errores';
import {
  AlmacenFalso,
  CatalogoFalso,
  DocumentosTemporalesEnMemoria,
  HuellaFalsa,
  IdsFalsos,
  RelojFalso,
  T0,
  VerificadorFalso,
} from '../apoyo/dobles';

const PDF = new TextEncoder().encode('%PDF-1.7 contenido');

const preparar = () => {
  const almacen = new AlmacenFalso();
  const documentos = new DocumentosTemporalesEnMemoria();
  const verificador = new VerificadorFalso();
  const catalogo = new CatalogoFalso();
  const casoDeUso = new SubirDocumento({
    almacen,
    documentos,
    huella: new HuellaFalsa(),
    ids: new IdsFalsos(),
    reloj: new RelojFalso(),
    verificador,
    catalogo,
  });
  return { casoDeUso, almacen, documentos, verificador, catalogo };
};

describe('SubirDocumento (FR-013 y FR-014 de la 004)', () => {
  it('guarda el archivo con un nombre aleatorio y deja el temporal de quien lo subió', async () => {
    const { casoDeUso, almacen, documentos } = preparar();

    const subido = await casoDeUso.ejecutar({
      contenido: PDF,
      nombreOriginal: 'C:\\Users\\persona\\solicitud.pdf',
      subidoPor: { verificacionId: 'verificacion-1' },
    });

    expect(subido).toEqual({ documentoId: 'id-1', sha256: 'sha:%PDF-1.7 contenido' });
    expect([...almacen.archivos.keys()]).toEqual(['id-2']);
    expect(documentos.documentos.get('id-1')).toEqual({
      id: 'id-1',
      claveAlmacen: 'id-2',
      nombreOriginal: 'solicitud.pdf',
      tipoMime: 'application/pdf',
      tamanoBytes: PDF.length,
      sha256: 'sha:%PDF-1.7 contenido',
      verificacionId: 'verificacion-1',
      usuarioId: null,
      subidoEn: T0,
    });
  });

  it('en mesa de partes guarda el usuario que lo subió', async () => {
    const { casoDeUso, documentos } = preparar();

    await casoDeUso.ejecutar({
      contenido: PDF,
      nombreOriginal: 'a.pdf',
      subidoPor: { usuarioId: 'u-1' },
    });

    expect(documentos.documentos.get('id-1')).toMatchObject({
      usuarioId: 'u-1',
      verificacionId: null,
    });
  });

  it('rechaza un archivo de más de 10 MB', async () => {
    const { casoDeUso, almacen } = preparar();
    const grande = new Uint8Array(10 * 1024 * 1024 + 1);
    grande.set(PDF);

    await expect(
      casoDeUso.ejecutar({
        contenido: grande,
        nombreOriginal: 'a.pdf',
        subidoPor: { usuarioId: 'u' },
      }),
    ).rejects.toBeInstanceOf(ErrorArchivoDemasiadoGrande);
    expect(almacen.archivos.size).toBe(0);
  });

  it('rechaza un archivo que no es PDF, JPG ni PNG aunque se llame .pdf', async () => {
    const { casoDeUso } = preparar();

    await expect(
      casoDeUso.ejecutar({
        contenido: new TextEncoder().encode('no soy un pdf'),
        nombreOriginal: 'falso.pdf',
        subidoPor: { usuarioId: 'u' },
      }),
    ).rejects.toBeInstanceOf(ErrorTipoArchivoNoPermitido);
  });

  it('rechaza un archivo vacío', async () => {
    const { casoDeUso } = preparar();

    await expect(
      casoDeUso.ejecutar({
        contenido: new Uint8Array(),
        nombreOriginal: 'a.pdf',
        subidoPor: { usuarioId: 'u' },
      }),
    ).rejects.toBeInstanceOf(ErrorValidacionSolicitud);
  });

  it('si no se puede guardar la fila, borra el archivo', async () => {
    const { casoDeUso, almacen, documentos } = preparar();
    documentos.falla = true;

    await expect(
      casoDeUso.ejecutar({
        contenido: PDF,
        nombreOriginal: 'a.pdf',
        subidoPor: { usuarioId: 'u' },
      }),
    ).rejects.toThrow('base caída');
    expect(almacen.archivos.size).toBe(0);
  });

  it.each([
    ['../../etc/passwd', 'passwd'],
    ['nombre\u0000con\u0007control.pdf', 'nombreconcontrol.pdf'],
    ['   ', 'documento'],
    ['a'.repeat(300), 'a'.repeat(255)],
  ])('limpia el nombre %p', (nombre, esperado) => {
    expect(limpiarNombreArchivo(nombre)).toBe(esperado);
  });

  describe('el permiso solo sirve para lo que se pidió (016, historia 3)', () => {
    const subir = (casoDeUso: SubirDocumento) =>
      casoDeUso.ejecutar({
        contenido: PDF,
        nombreOriginal: 'solicitud.pdf',
        subidoPor: { verificacionId: 'verificacion-1' },
      });

    /** Un permiso de presentar la bodega obtenido sin RUC. */
    const permisoBodegaSinRuc = (verificador: VerificadorFalso) => {
      verificador.resultado = {
        tipo: 'CONFIRMADA',
        proposito: 'PRESENTAR',
        referencia: 'LIC-09',
        tipoPersona: 'NATURAL',
        conRuc: false,
      };
    };

    it('un permiso sin RUC cuya receta ahora exige RUC no sube nada', async () => {
      const { casoDeUso, almacen, documentos, verificador, catalogo } = preparar();
      permisoBodegaSinRuc(verificador);
      catalogo.recetas.set('LIC-09', {
        ...(catalogo.recetas.get('LIC-02') as NonNullable<ReturnType<typeof catalogo.recetas.get>>),
        codigo: 'LIC-09',
        exigeRuc: true,
      });

      await expect(subir(casoDeUso)).rejects.toBeInstanceOf(ErrorPermisoNoValido);
      expect(almacen.archivos.size).toBe(0);
      expect(documentos.documentos.size).toBe(0);
    });

    it('un permiso sin RUC cuya receta sigue sin exigirlo sube el documento', async () => {
      const { casoDeUso, verificador, catalogo } = preparar();
      permisoBodegaSinRuc(verificador);
      catalogo.recetas.set('LIC-09', {
        ...(catalogo.recetas.get('LIC-02') as NonNullable<ReturnType<typeof catalogo.recetas.get>>),
        codigo: 'LIC-09',
        exigeRuc: false,
      });

      await expect(subir(casoDeUso)).resolves.toMatchObject({ documentoId: 'id-1' });
    });

    it('un permiso de subsanar sube documentos sin mirar la receta (la decide el expediente)', async () => {
      const { casoDeUso, verificador } = preparar();
      verificador.resultado = {
        tipo: 'CONFIRMADA',
        proposito: 'SUBSANAR',
        referencia: 'EXP-2026-000001',
        tipoPersona: 'NATURAL',
        conRuc: false,
      };

      await expect(subir(casoDeUso)).resolves.toMatchObject({ documentoId: 'id-1' });
    });

    it('un permiso que ya no existe no sube nada', async () => {
      const { casoDeUso, verificador } = preparar();
      verificador.resultado = { tipo: 'NO_CONFIRMADA' };

      await expect(subir(casoDeUso)).rejects.toBeInstanceOf(ErrorPermisoNoValido);
    });

    it('mesa de partes sube sin permiso de identidad', async () => {
      const { casoDeUso, verificador } = preparar();
      verificador.resultado = { tipo: 'NO_CONFIRMADA' };

      await expect(
        casoDeUso.ejecutar({
          contenido: PDF,
          nombreOriginal: 'solicitud.pdf',
          subidoPor: { usuarioId: 'usuario-mesa-1' },
        }),
      ).resolves.toMatchObject({ documentoId: 'id-1' });
    });
  });
});
