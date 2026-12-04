import { Building2, CircleDot, Clock3, Inbox, type LucideIcon } from "lucide-react"
import { useId, type ReactNode } from "react"
import { corDoDepartamento } from "@/lib/departamentos"
import { STATUS, type Resumo } from "@/lib/solicitacoes"
import { cn } from "@/lib/utils"

// As mesmas tintas do status: cheia para o que está aberto, cinza para o que já andou
const BARRAS = {
  aberta: { rotulo: "Abertas", tinta: "bg-foreground", simbolo: CircleDot },
  em_andamento: { rotulo: STATUS.em_andamento, tinta: "bg-borda-campo", simbolo: Clock3 },
}
const CHAVES = ["aberta", "em_andamento"] as const

const largura = (parte: number, todo: number) => ({ width: `${todo ? (parte / todo) * 100 : 0}%` })

/** O que ainda espera alguém: as resolvidas ficam fora das barras. */
export function Pendencias({ resumo }: { resumo: Resumo }) {
  const quantidade = {
    aberta: resumo.por_status.aberta ?? 0,
    em_andamento: resumo.por_status.em_andamento ?? 0,
  }
  const maiorStatus = Math.max(quantidade.aberta, quantidade.em_andamento)
  if (!maiorStatus) return <p className="text-muted-foreground">Nenhuma pendência no momento.</p>

  const departamentos = resumo.por_departamento
  const maior = Math.max(...departamentos.map((d) => d.abertas + d.em_andamento))

  return (
    <div className="w-full max-w-2xl space-y-8 text-left">
      <Secao titulo="Pendências por status" simbolo={Inbox}>
        <ul className="space-y-3">
          {CHAVES.map((chave) => {
            const { rotulo, tinta, simbolo: Simbolo } = BARRAS[chave]
            return (
              <li key={chave} className="space-y-1">
                <p className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 font-bold">
                    <Simbolo aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.25} />
                    {rotulo}
                  </span>
                  <span className="text-xl font-extrabold tabular-nums">{quantidade[chave]}</span>
                </p>
                <Trilha>
                  <span data-barra={chave} className={tinta} style={largura(quantidade[chave], maiorStatus)} />
                </Trilha>
              </li>
            )
          })}
        </ul>
      </Secao>

      <Secao titulo="Pendências por departamento" simbolo={Building2}>
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {CHAVES.map((chave) => (
            <span key={chave} className="flex items-center gap-2 font-bold">
              <span aria-hidden="true" className={cn("h-3 w-5", BARRAS[chave].tinta)} />
              {BARRAS[chave].rotulo}
            </span>
          ))}
        </p>
        <p className="text-sm text-muted-foreground">
          O número é o que está pendente; ao lado, o % do departamento ainda pendente.
        </p>
        <ul className="space-y-4 pt-2">
          {departamentos.map(({ departamento, total, abertas, em_andamento }) => {
            const pendentes = abertas + em_andamento
            return (
              <li key={departamento.id} data-departamento={departamento.slug} className="space-y-1">
                <p className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2 font-bold break-words">
                    <span
                      aria-hidden="true"
                      className="size-3 shrink-0 rounded-full"
                      style={{ backgroundColor: corDoDepartamento(departamento.slug) }}
                    />
                    {departamento.nome}
                  </span>
                  <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
                    <span className="text-xl font-extrabold">{pendentes}</span>
                    <span className="w-12 text-right text-sm text-muted-foreground">
                      {Math.round((pendentes / total) * 100)}%
                    </span>
                  </span>
                </p>
                <Trilha>
                  <span data-segmento="aberta" className={BARRAS.aberta.tinta} style={largura(abertas, maior)} />
                  <span
                    data-segmento="em_andamento"
                    className={BARRAS.em_andamento.tinta}
                    style={largura(em_andamento, maior)}
                  />
                </Trilha>
                <p className="text-sm text-muted-foreground">
                  {contar(abertas, "aberta", "abertas")}, {em_andamento} em andamento
                </p>
              </li>
            )
          })}
        </ul>
      </Secao>
    </div>
  )
}

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** Fundo claro que mostra o tamanho máximo; as barras são decorativas, o número está escrito. */
function Trilha({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden="true" className="flex h-4 bg-secondary">
      {children}
    </div>
  )
}

function Secao(props: { titulo: string; simbolo: LucideIcon; children: ReactNode }) {
  const { titulo, simbolo: Simbolo, children } = props
  const id = useId()
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="flex items-center gap-2 text-xl font-extrabold">
        <Simbolo aria-hidden="true" className="size-5 shrink-0" strokeWidth={2.25} />
        {titulo}
      </h2>
      {children}
    </section>
  )
}
