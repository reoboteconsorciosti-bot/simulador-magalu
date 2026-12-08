export type LanceBase = 'credito' | 'credito-taxa'
export type LanceAbatimento = 'parcela' | 'prazo'

export interface LanceInput {
  credito: number
  taxaTotal: number
  prazo: number
  parcelasPagas: number
  incc: number
  percentualLance: number
  base: LanceBase
  abatimento: LanceAbatimento
  // Parcela (já reduzida) paga antes da contemplação; se omitida, considera parcela cheia
  parcelaInicialPaga?: number
}

export interface LanceResultado {
  base: LanceBase
  abatimento: LanceAbatimento
  percentualLance: number
  baseLance: number
  valorLance: number
  lanceLimitado: boolean
  creditoAtualizado: number
  creditoRestante: number
  saldoDevedorAntes: number
  saldoDevedorApos: number
  parcelasPagas: number
  prazoRestanteOriginal: number
  parcelaCheiaAtual: number
  parcelaAnterior: number
  novaParcela: number
  novoPrazoRestante: number
  mesesEliminados: number
  ultimaParcela: number
}

const EPS = 1e-9

export function arredondar(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100
}

export function normalizarLanceBase(valor?: string | null): LanceBase {
  return valor === 'credito-taxa' ? 'credito-taxa' : 'credito'
}

export function normalizarLanceAbatimento(valor?: string | null): LanceAbatimento {
  return valor === 'prazo' ? 'prazo' : 'parcela'
}

// Modelo do simulador de referência (tudo no valor atualizado na contemplação):
//   saldo devedor = crédito atualizado × (1 + taxa) − parcelas pagas × parcela paga atualizada
//   lance         = % × crédito atualizado (base "credito") ou × crédito atualizado × (1 + taxa)
//   reduzir parcela: nova parcela = (saldo − lance) / meses restantes
//   reduzir prazo  : parcela cheia atual mantida; novo prazo = arredondar p/ cima((saldo − lance) / parcela cheia)
export function calcularLance(input: LanceInput): LanceResultado {
  const { credito, taxaTotal, incc, base, abatimento } = input
  const prazo = Math.max(1, Math.floor(input.prazo))
  const pagas = Math.min(prazo, Math.max(0, Math.floor(input.parcelasPagas || 0)))
  const restante = prazo - pagas
  const percentual = Number.isFinite(input.percentualLance)
    ? Math.min(100, Math.max(0, input.percentualLance))
    : 0

  const fatorInflacao = Math.pow(1 + incc / 100, Math.floor(pagas / 12))
  const fatorTaxa = 1 + taxaTotal / 100
  const creditoAtualizado = credito * fatorInflacao
  const parcelaCheiaAtual = ((credito * fatorTaxa) / prazo) * fatorInflacao
  const parcelaPagaAtual = (input.parcelaInicialPaga ?? (credito * fatorTaxa) / prazo) * fatorInflacao

  const saldoAntes = Math.max(0, creditoAtualizado * fatorTaxa - pagas * parcelaPagaAtual)
  const baseLance = base === 'credito-taxa' ? creditoAtualizado * fatorTaxa : creditoAtualizado
  const lanceCalculado = (baseLance * percentual) / 100
  const valorLance = Math.min(lanceCalculado, saldoAntes)
  const lanceLimitado = lanceCalculado > saldoAntes + EPS
  const saldoApos = Math.max(0, saldoAntes - valorLance)
  const creditoRestante = Math.max(0, creditoAtualizado - valorLance)

  let novoPrazoRestante = restante
  let ultimaParcela = 0
  let parcelaAnterior = parcelaCheiaAtual
  let novaParcela = parcelaCheiaAtual

  if (abatimento === 'parcela') {
    parcelaAnterior = restante > 0 ? saldoAntes / restante : 0
    novaParcela = restante > 0 ? saldoApos / restante : 0
  } else if (valorLance > EPS && parcelaCheiaAtual > 0) {
    novoPrazoRestante = Math.min(restante, Math.max(0, Math.ceil(saldoApos / parcelaCheiaAtual - EPS)))
    ultimaParcela = novoPrazoRestante > 0 ? saldoApos - (novoPrazoRestante - 1) * parcelaCheiaAtual : 0
  }

  return {
    base,
    abatimento,
    percentualLance: percentual,
    baseLance: arredondar(baseLance),
    valorLance: arredondar(valorLance),
    lanceLimitado,
    creditoAtualizado: arredondar(creditoAtualizado),
    creditoRestante: arredondar(creditoRestante),
    saldoDevedorAntes: arredondar(saldoAntes),
    saldoDevedorApos: arredondar(saldoApos),
    parcelasPagas: pagas,
    prazoRestanteOriginal: restante,
    parcelaCheiaAtual: arredondar(parcelaCheiaAtual),
    parcelaAnterior: arredondar(parcelaAnterior),
    novaParcela: arredondar(novaParcela),
    novoPrazoRestante,
    mesesEliminados: restante - novoPrazoRestante,
    ultimaParcela: arredondar(ultimaParcela),
  }
}

export function calcularLanceSeAtivo(
  modalidade: string | null | undefined,
  percentualLance: number | null | undefined,
  input: Omit<LanceInput, 'percentualLance'>
): LanceResultado | undefined {
  if (modalidade !== 'lance-embutido' || !percentualLance || percentualLance <= 0) return undefined
  return calcularLance({ ...input, percentualLance })
}
