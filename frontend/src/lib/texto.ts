/**
 * O "·" da Overpass é desenhado encostado no lado direito. Os espaços extras (fino antes,
 * um terço de eme depois) devolvem o respiro sem quebrar o texto em vários elementos.
 */
export const SEPARADOR = " \u2009· \u2004"

/** Número com código do país, como "+55 83 99999-0000". */
export function formatarTelefone(internacional: string) {
  const ddd = internacional.slice(2, 4)
  const numero = internacional.slice(4)
  return `+55 ${ddd} ${numero.slice(0, -4)}-${numero.slice(-4)}`
}
