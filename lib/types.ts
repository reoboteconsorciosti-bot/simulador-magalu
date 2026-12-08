import type { LanceResultado } from './calculations/lance'

export type UserRole = string

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
  office?: string
  phone?: string
  socialMedia?: string
  active: boolean
}

export interface Simulation {
  id: string
  clientName: string
  creditValue: number
  months: number
  contemplationMonth: number
  incc: number
  lanceEmbutido: number
  taxaTotal: number
  tipoReducao: string
  totalValue: number
  feeValue: number
  monthlyFee: number
  grossInstallment: number
  firstInitialPayment: number
  finalPayment: number
  finalPaymentAfterContemplation: number
  totalPaid: number
  parcelaPosContemplacaoAjustada: number
  amortizacaoAjustada: number[]
  createdAt: Date
  userId: string
  userName: string
  status: 'EM_ANDAMENTO' | 'PDF_GERADO'
}

export interface SimulationInput {
  clientName: string
  creditValue: number
  months: number
  contemplationMonth?: number
  incc?: number
  lanceEmbutido?: number
  taxaTotal: number
  tipoReducao?: string
  reducePercentage?: number | null
  modalidade?: string
  lancePercent?: number | null
  lanceBase?: string | null
  lanceAbatimento?: string | null
}

export interface SimulationResult {
  totalValue: number
  feeValue: number
  monthlyFee: number
  grossInstallment: number
  firstInitialPayment: number
  finalPayment: number
  finalPaymentAfterContemplation: number
  totalPaid: number
  contemplationMonth: number
  parcelaPosContemplacaoAjustada: number
  amortizacaoAjustada: number[]
  lance?: LanceResultado
}

export interface LeverageFinancialInput {
  creditValue: number;
  months: number;
  incc?: number | null;
  taxaTotal?: number | null;
  saleGainPercent: number;
  installmentType: string; // "Meia" or "Cheia"
  modality: string; // "Sorteio", "Lance Fixo", "Lance Fidelidade"
  currentMonth: number;
  rentPercent?: number | null; // Novo campo para percentual de aluguel
  contemplationMonth?: number | null; // Novo campo para mês de contemplação
  tipoReducao?: string; // Modalidade: "fundo-comum" ou "meia-parcela"
  reducePercentage?: number | null; // % de redução da parcela na modalidade "Redução de Parcela"
  modalidade?: string; // "sorteio" ou "lance-embutido"
  lancePercent?: number | null; // % do lance, usado quando modalidade === "lance-embutido"
  lanceBase?: string | null; // "credito" ou "credito-taxa": sobre o que o % do lance incide
  lanceAbatimento?: string | null; // "parcela" ou "prazo"
}

export interface LeverageFinancialResult {
  creditValueOriginal: number;
  creditValueWithIncc: number;
  totalCredit: number;
  saleValue: number;
  totalInvested: number;
  meiaParcelaAteContemplacao: number;
  profit: number;
  roi: number;
  monthlyReturn: number;
  parcelaPosContemplacao?: number; // Novo campo: parcela pós contemplação
  aluguel?: number; // Novo campo: valor do aluguel
  lucroAluguelParcela?: number; // Novo campo: lucro aluguel - parcela
  lance?: LanceResultado; // Resultado completo do lance (prazo/parcela)
  creditValueViaLance?: number; // Crédito original calculado a partir do desconto do lance (só quando modalidade === "lance-embutido")
}

export interface LeveragePatrimonialInput {
  creditValue: number;
  months: number;
  rentPercent: number;
  correctionIncc: number;
  rentIgpPercent: number;
  modality: string; // "Sorteio", "Lance Fixo", "Lance Fidelidade"
  currentMonth: number;
  taxaTotal: number;
  contemplationMonth: number;
  incc?: number;
  tipoReducao?: string; // Modalidade: "fundo-comum" ou "meia-parcela"
  reducePercentage?: number | null; // % de redução da parcela na modalidade "Redução de Parcela"
  modalidade?: string;
  lancePercent?: number | null;
  lanceBase?: string | null;
  lanceAbatimento?: string | null;
}

export interface AmortizationRow {
  month: number;
  installment: number;
  balance: number;
}

export interface LeveragePatrimonialResult {
  creditContemplado: number;
  prazo: number;
  parcela: number;
  aluguel: number;
  valorImovelCorrigido: number;
  alugueisRecebidos: number;
  totalPagoConsorcio: number;
  custoFinal: number;
  percentPagoImovel: number;
  rendaPassiva: number;
  desembolso: number;
  parcelaPosContemplacaoAjustada: number;
  amortizacaoAjustada: number[];
  lance?: LanceResultado;
}

export interface PrevidenciaAplicadaInput {
  creditValue: number
  modality: string
  application: number
  months: number
  incc: number
  currentMonth: number
}

export interface PrevidenciaAplicadaResult {
  credit: number
  creditContemplado: number
  valorCorrigido: number
  parcelaCheia: number
  parcelaPosContemplacao: number
  incc: number
  lucro: number
  totalInvestido: number
}
