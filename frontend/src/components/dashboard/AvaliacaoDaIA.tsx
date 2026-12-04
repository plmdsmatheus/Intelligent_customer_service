import { Bot, RotateCcw, Target, Timer, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react"
import { Aviso } from "@/components/chat/controles"
import { BOTAO_SECUNDARIO } from "@/components/dashboard/estilos"
import { Secao } from "@/components/dashboard/Secao"
import { useAvaliacao, type Avaliacao } from "@/lib/avaliacao"
import { formatarData } from "@/lib/datas"
import { corDoDepartamento } from "@/lib/departamentos"
import { SEPARADOR } from "@/lib/texto"

const COMANDO = "docker compose exec backend python manage.py avaliar_ia"

/** Último resultado do comando avaliar_ia. Só o administrador chega aqui. */
export function AvaliacaoDaIA({ consulta }: { consulta: ReturnType<typeof useAvaliacao> }) {
  const { data, error, refetch } = consulta

  function conteudo() {
    if (data) return <Resultado {...data} />
    if (data === null) {
      return (
        <div className="space-y-2">
          <p>Nenhuma avaliação ainda.</p>
          <p className="text-sm text-muted-foreground">
            Para medir, rode no servidor (gasta cota da IA):
          </p>
          <code className="block rounded bg-secondary p-3 text-sm break-words">{COMANDO}</code>
        </div>
      )
    }
    if (error) {
      return (
        <div className="space-y-3">
          <Aviso>Não foi possível carregar a avaliação.</Aviso>
          <button type="button" className={BOTAO_SECUNDARIO} onClick={() => refetch()}>
            <RotateCcw aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.25} />
            Tentar novamente
          </button>
        </div>
      )
    }
    return (
      <p role="status" className="text-muted-foreground">
        Carregando a avaliação.
      </p>
    )
  }

  return (
    <div className="w-full max-w-2xl text-left">
      <Secao titulo="Avaliação da IA" simbolo={Bot}>
        {conteudo()}
      </Secao>
    </div>
  )
}

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

function Resultado(r: Avaliacao) {
  const taxa = (acertos: number) =>
    r.respondidos ? `${Math.round((acertos / r.respondidos) * 100)}%` : "—"
  const segundos =
    r.tempo_medio_ms == null
      ? "—"
      : `${(r.tempo_medio_ms / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s`

  return (
    <div className="space-y-6">
      <div className="space-y-1 text-sm text-muted-foreground">
        <p>
          <time dateTime={r.gerado_em}>{formatarData(r.gerado_em)}</time>
          {SEPARADOR}
          <span className="break-all">{r.modelo}</span>
        </p>
        <p className="tabular-nums">
          {contar(r.casos, "caso", "casos")}, {contar(r.respondidos, "respondido", "respondidos")},{" "}
          {contar(r.falhas, "falha", "falhas")}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
        <Metrica nome="tempo" rotulo="Tempo médio" simbolo={Timer} valor={segundos} />
        {(
          [
            ["departamento", "Departamento"],
            ["prioridade", "Prioridade"],
            ["ambos", "Os dois"],
          ] as const
        ).map(([nome, rotulo]) => (
          <Metrica
            key={nome}
            nome={nome}
            rotulo={rotulo}
            simbolo={Target}
            valor={taxa(r.acertos[nome])}
            detalhe={`${r.acertos[nome]} de ${r.respondidos}`}
          />
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="font-extrabold">Urgência</h3>
        <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
          <Metrica
            nome="falsos-positivos"
            rotulo="Falsos positivos"
            simbolo={TrendingUp}
            valor={String(r.urgencia.falsos_positivos)}
            detalhe="Marcou como urgente ou alta sem ser"
          />
          <Metrica
            nome="falsos-negativos"
            rotulo="Falsos negativos"
            simbolo={TrendingDown}
            valor={String(r.urgencia.falsos_negativos)}
            detalhe="Deixou passar um urgente ou alta"
          />
        </div>
      </div>

      <div className="space-y-2">
        <div>
          <table className="w-full border-collapse text-[0.8125rem] tabular-nums sm:text-base">
            <caption className="pb-2 text-left text-base font-extrabold">Por departamento</caption>
            <thead>
              <tr className="border-b-2 border-trilho align-bottom">
                {["Departamento", "Acertos", "Falsos positivos", "Falsos negativos"].map(
                  (titulo, indice) => (
                    <th
                      key={titulo}
                      scope="col"
                      className={indice ? "px-1 py-2 text-right font-bold" : "py-2 text-left font-bold"}
                    >
                      {titulo}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {r.departamentos.map((d) => (
                <tr key={d.slug} className="border-b-2 border-trilho">
                  <th scope="row" className="py-2 text-left font-bold">
                    <span className="flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="size-3 shrink-0 rounded-full"
                        style={{ backgroundColor: corDoDepartamento(d.slug) }}
                      />
                      {d.nome}
                    </span>
                  </th>
                  <td className="px-1 py-2 text-right whitespace-nowrap">
                    {d.acertos} de {d.esperados}
                  </td>
                  <td className="px-1 py-2 text-right">{d.falsos_positivos}</td>
                  <td className="px-1 py-2 text-right">{d.falsos_negativos}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          Falso positivo: o departamento recebeu o que não era dele. Falso negativo: perdeu o que
          era dele.
        </p>
      </div>
    </div>
  )
}

function Metrica(props: {
  nome: string
  rotulo: string
  simbolo: LucideIcon
  valor: string
  detalhe?: string
}) {
  const { nome, rotulo, simbolo: Simbolo, valor, detalhe } = props
  return (
    <div data-metrica={nome} className="space-y-0.5">
      <p className="flex items-center gap-1.5 text-sm font-bold">
        <Simbolo aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.25} />
        {rotulo}
      </p>
      <p className="text-2xl leading-tight font-extrabold tabular-nums">{valor}</p>
      {detalhe && <p className="text-sm text-muted-foreground">{detalhe}</p>}
    </div>
  )
}
