export type EstadoIns = "pendiente" | "confirmado" | "rechazado" | "retirado";

export type DatosIntegrante = {
  id: number;
  dni: string;
  nombres: string;
  apellidos: string;
  celular: string;
  correo: string | null;
  cargo: string | null;
  unidadOrganica: string | null;
};

/** Valores para precargar el formulario de integrante (sin id). */
export type ValoresIntegrante = Partial<Omit<DatosIntegrante, "id">>;

/** Campo del integrante cuyo valor enviado por formulario difiere del registrado. */
export type DiferenciaDato = { campo: string; enviado: string; actual: string };
