import type { Localizador } from './localizar';

/** Lo que cambia de una empresa a otra y puede cambiar el texto de un paso. */
export interface ContextoAyuda {
  /** Módulos habilitados de la empresa (en minúscula). */
  modulos: string[];
  /** Cómo llama la empresa al transportista externo (ej. "Fletero"). Los textos que dicen
   * "transportista" se cambian solos por este nombre en RecorridoAyuda. */
  transportista: { singular: string; plural: string };
}

export interface PasoAyuda {
  titulo: string;
  /** Una o dos frases cortas, como se lo dirías a alguien al lado. */
  texto: string;
  /** Qué se marca en la pantalla. Sin esto, el paso va en el centro. Si no está a la vista, el paso se saltea. */
  en?: Localizador;
}

export interface Ayuda {
  pasos: PasoAyuda[] | ((c: ContextoAyuda) => PasoAyuda[]);
}
