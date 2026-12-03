import { useCallback, useEffect, useState } from "react"

/** Contagem regressiva baseada no relógio, para não atrasar com a aba em segundo plano. */
export function useEspera(aoTerminar: () => void) {
  const [prazo, setPrazo] = useState<number | null>(null)
  const [restante, setRestante] = useState(0)

  const iniciar = useCallback((segundos: number) => {
    setPrazo(Date.now() + segundos * 1000)
    setRestante(segundos)
  }, [])

  useEffect(() => {
    if (prazo === null) return
    const relogio = setInterval(() => {
      const faltam = Math.max(0, Math.ceil((prazo - Date.now()) / 1000))
      setRestante(faltam)
      if (faltam === 0) {
        setPrazo(null)
        aoTerminar()
      }
    }, 1000)
    return () => clearInterval(relogio)
  }, [prazo, aoTerminar])

  return { restante, iniciar }
}

export function formatarEspera(segundos: number) {
  const minutos = Math.floor(segundos / 60)
  return minutos ? `${minutos} min ${segundos % 60} s` : `${segundos} s`
}
