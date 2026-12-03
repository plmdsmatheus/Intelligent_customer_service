import { BOTAO_SECUNDARIO } from "@/components/dashboard/estilos"
import {
  PRIORIDADES,
  SEM_FILTROS,
  STATUS,
  type Departamento,
  type Filtros as Valores,
} from "@/lib/solicitacoes"

type Props = {
  valores: Valores
  departamentos: Departamento[]
  aoMudar: (valores: Valores) => void
}

export function Filtros({ valores, departamentos, aoMudar }: Props) {
  const campos: [keyof Valores, string, string, [string, string][]][] = [
    ["departamento", "Departamento", "Todos", departamentos.map((d) => [d.slug, d.nome])],
    ["prioridade", "Prioridade", "Todas", Object.entries(PRIORIDADES)],
    ["status", "Status", "Todos", Object.entries(STATUS)],
  ]
  const filtrado = Object.values(valores).some(Boolean)

  return (
    <div className="flex flex-wrap items-end gap-3">
      {campos
        .filter(([nome]) => nome !== "departamento" || departamentos.length > 0)
        .map(([nome, rotulo, todos, opcoes]) => (
        <label key={nome} className="flex min-w-40 flex-1 flex-col gap-1 sm:flex-none">
          <span className="text-sm font-bold">{rotulo}</span>
          <select
            value={valores[nome]}
            onChange={(e) => aoMudar({ ...valores, [nome]: e.target.value })}
            className="min-h-11 rounded-md border-2 border-borda-campo bg-background px-2.5 focus:border-primary focus:outline-3 focus:outline-primary-claro"
          >
            <option value="">{todos}</option>
            {opcoes.map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </select>
        </label>
      ))}
      {filtrado && (
        <button type="button" className={BOTAO_SECUNDARIO} onClick={() => aoMudar(SEM_FILTROS)}>
          Limpar filtros
        </button>
      )}
    </div>
  )
}
