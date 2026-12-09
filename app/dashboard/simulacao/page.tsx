'use client'

import { useMemo, useState } from 'react'
import { NumericFormat } from 'react-number-format'
import { useAuthStore, useSimulationStore, useSharedSimulationStore } from '@/lib/store'
import { calculateSimulation, formatCurrency } from '@/lib/calculations'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import { Save, FileDown, RotateCcw, CreditCard, BarChart3, Calendar, CheckCircle, Wallet } from 'lucide-react'
import { generateSimulationPDF } from '@/lib/pdf'

export default function SimulacaoPage() {
  const user = useAuthStore((state) => state.user)
  const addSimulation = useSimulationStore((state) => state.addSimulation)
  const updateSimulationStatus = useSimulationStore((state) => state.updateSimulationStatus)
  const [clearKey, setClearKey] = useState<number>(0)

  // Debug: Log the entire store state whenever it changes
  const storeState = useSharedSimulationStore()
  console.log('Full store state:', storeState)

  const {
    clientName,
    creditValue,
    months,
    contemplationMonth,
    incc,
    lanceEmbutido,
    taxaTotal,
    reducePercentage,
    tipoReducao,
    modalidade,
    lancePercent,
    lanceBase,
    lanceAbatimento,
    isLoading,
    setSharedField,
    clearSharedFields
  } = storeState

  // Debug logs
  console.log('Estado atual:', {
    clientName,
    creditValue,
    months,
    contemplationMonth,
    incc,
    lanceEmbutido,
    taxaTotal
  })

  const results = useMemo(() => {
    console.log('Calculando resultados...', {
      creditValue,
      months,
      contemplationMonth,
      taxaTotal
    })

    // Verificações mais permissivas para taxaTotal (aceita 0)
    const isValid =
      creditValue != null && creditValue > 0 &&
      months != null && months > 0 &&
      taxaTotal != null

    console.log('isValid:', isValid)

    if (isValid) {
      return calculateSimulation({
        clientName,
        creditValue,
        months,
        contemplationMonth: 0, // Sempre 0 na Nova Simulação
        incc: incc ?? 0,
        lanceEmbutido: lanceEmbutido ?? 0,
        taxaTotal,
        tipoReducao,
        reducePercentage,
      })
    }
    return null
  }, [clientName, creditValue, months, contemplationMonth, incc, lanceEmbutido, taxaTotal, tipoReducao, reducePercentage])

  const handleSave = () => {
    if (!clientName.trim()) {
      toast.error('Por favor, informe o nome do cliente')
      return
    }
    if (!results || !user ||
      creditValue == null ||
      months == null ||
      contemplationMonth == null ||
      taxaTotal == null) return

    setSharedField('isLoading', true)

    setTimeout(() => {
      addSimulation({
        clientName,
        creditValue,
        months,
        contemplationMonth,
        incc: incc ?? 0,
        lanceEmbutido: lanceEmbutido ?? 0,
        taxaTotal,
        tipoReducao,
        totalValue: results.totalValue,
        feeValue: results.feeValue,
        monthlyFee: results.monthlyFee,
        grossInstallment: results.grossInstallment,
        firstInitialPayment: results.firstInitialPayment,
        finalPayment: results.finalPayment,
        finalPaymentAfterContemplation: results.finalPaymentAfterContemplation,
        totalPaid: results.totalPaid,
        parcelaPosContemplacaoAjustada: results.parcelaPosContemplacaoAjustada,
        amortizacaoAjustada: results.amortizacaoAjustada,
        userId: user.id,
        userName: user.name,
        status: 'EM_ANDAMENTO',
      })

      toast.success('Simulação salva com sucesso!')
      setSharedField('isLoading', false)
    }, 500)
  }

  const handleGeneratePDF = () => {
    if (!clientName.trim()) {
      toast.error('Por favor, informe o nome do cliente')
      return
    }
    if (!results || !user ||
      creditValue == null ||
      months == null ||
      contemplationMonth == null ||
      taxaTotal == null) return

    setSharedField('isLoading', true)

    setTimeout(() => {
      const simulationId = addSimulation({
        clientName,
        creditValue,
        months,
        contemplationMonth,
        incc: incc ?? 0,
        lanceEmbutido: lanceEmbutido ?? 0,
        taxaTotal,
        tipoReducao,
        totalValue: results.totalValue,
        feeValue: results.feeValue,
        monthlyFee: results.monthlyFee,
        grossInstallment: results.grossInstallment,
        firstInitialPayment: results.firstInitialPayment,
        finalPayment: results.finalPayment,
        finalPaymentAfterContemplation: results.finalPaymentAfterContemplation,
        totalPaid: results.totalPaid,
        parcelaPosContemplacaoAjustada: results.parcelaPosContemplacaoAjustada,
        amortizacaoAjustada: results.amortizacaoAjustada,
        userId: user.id,
        userName: user.name,
        status: 'PDF_GERADO',
      })

      updateSimulationStatus(simulationId, 'PDF_GERADO')

      generateSimulationPDF({
        clientName,
        creditValue,
        months,
        contemplationMonth,
        incc: incc ?? 0,
        lanceEmbutido: lanceEmbutido ?? 0,
        taxaTotal,
        tipoReducao,
        results,
        user,
      })

      toast.success('PDF gerado com sucesso!')
      setSharedField('isLoading', false)
    }, 500)
  }

  const handleClear = () => {
    console.log('🔄 Iniciando limpeza completa...')

    // 1. Limpa o localStorage completamente
    localStorage.removeItem('reobote-shared-simulation')
    console.log('✅ localStorage limpo')

    // 2. Força re-renderização dos inputs ANTES de resetar
    setClearKey((prev: number) => prev + 1)

    // 3. Reseta todos os campos INDIVIDUALMENTE para garantir
    setSharedField('clientName', '')
    setSharedField('creditValue', null)
    setSharedField('months', null)
    setSharedField('contemplationMonth', null)
    setSharedField('incc', 5) // Mantém o padrão de 5%
    setSharedField('lanceEmbutido', null)
    setSharedField('taxaTotal', null)
    setSharedField('isLoading', false)

    // 4. Chama a função clearSharedFields da store como backup
    setTimeout(() => {
      clearSharedFields()
      console.log('✅ Limpeza concluída')
    }, 50)
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Nova Simulação</h1>
            <p className="text-muted-foreground">
              {tipoReducao === 'meia-parcela'
                ? 'Simule propostas para Consórcio em tempo real.'
                : 'Simule propostas para Consórcio em tempo real.'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Input Form */}
        <Card>
          <CardHeader>
            <CardTitle>Dados da Simulação</CardTitle>
            <CardDescription>
              Preencha os dados para calcular a proposta
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="clientName">Nome do Cliente</Label>
              <Input
                key={`clientName-${clearKey}`}
                id="clientName"
                placeholder="Nome completo do cliente"
                value={clientName}
                onChange={(e) => setSharedField('clientName', e.target.value)}
                className="h-11 text-lg md:text-lg font-bold"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="creditValue">Valor do Crédito</Label>
              <NumericFormat
                key={`creditValue-${clearKey}`}
                id="creditValue"
                customInput={Input}
                value={creditValue}
                onValueChange={(values) => setSharedField('creditValue', values.floatValue ?? null)}
                thousandSeparator="."
                decimalSeparator=","
                prefix="R$ "
                decimalScale={2}
                fixedDecimalScale
                allowNegative={false}
                placeholder="R$ 0,00"
                className="h-11 text-lg md:text-lg font-bold"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="months">Prazo do Grupo</Label>
              <NumericFormat
                key={`months-${clearKey}`}
                id="months"
                customInput={Input}
                value={months}
                onValueChange={(values) => setSharedField('months', values.floatValue ?? null)}
                allowNegative={false}
                decimalScale={0}
                placeholder="118"
                suffix=" meses"
                className="h-11 text-lg md:text-lg font-bold"
              />
            </div>



            <div className="space-y-2">
              <Label htmlFor="incc">INCC (%)</Label>
              <NumericFormat
                key={`incc-${clearKey}`}
                id="incc"
                customInput={Input}
                value={incc}
                onValueChange={(values) => setSharedField('incc', values.floatValue ?? null)}
                decimalSeparator=","
                suffix="%"
                decimalScale={2}
                allowNegative={false}
                placeholder="0,00%"
                className="h-11 text-lg md:text-lg font-bold"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="tipoReducao">Redução sobre</Label>
              <Select
                key={`tipoReducao-${clearKey}`}
                value={tipoReducao}
                onValueChange={(value) => setSharedField('tipoReducao', value)}
              >
                <SelectTrigger id="tipoReducao" className="h-11 text-lg md:text-lg font-bold">
                  <SelectValue placeholder="Selecione a modalidade" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fundo-comum">Fundo Comum</SelectItem>
                  <SelectItem value="meia-parcela">Parcela total</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="modalidade">Modalidade</Label>
              <Select
                key={`modalidade-${clearKey}`}
                value={modalidade}
                onValueChange={(value) => setSharedField('modalidade', value)}
              >
                <SelectTrigger id="modalidade" className="h-11 text-lg md:text-lg font-bold">
                  <SelectValue placeholder="Selecione a modalidade" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sorteio">Sorteio</SelectItem>
                  <SelectItem value="lance-embutido">Lance</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {modalidade === 'lance-embutido' ? (
              <div className="space-y-4 rounded-lg border border-border p-4">
                <div className="space-y-2">
                  <Label htmlFor="lancePercent">Percentual do lance (%)</Label>
                  <NumericFormat
                    key={`lancePercent-${clearKey}`}
                    id="lancePercent"
                    customInput={Input}
                    value={lancePercent}
                    onValueChange={(values) => setSharedField('lancePercent', values.floatValue ?? null)}
                    decimalSeparator=","
                    suffix="%"
                    decimalScale={2}
                    allowNegative={false}
                    placeholder="30,0%"
                    className="h-11 text-lg md:text-lg font-bold"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Base do lance</Label>
                  <ToggleGroup
                    className="w-fit gap-1 rounded-lg bg-muted p-1"
                    type="single"
                    variant="outline"
                    value={lanceBase}
                    onValueChange={(value) => value && setSharedField('lanceBase', value)}
                  >
                    <ToggleGroupItem value="credito" className="h-8 flex-none rounded-md px-4 text-sm font-semibold text-muted-foreground data-[state=on]:bg-blue-600 data-[state=on]:text-white data-[state=on]:shadow-sm">Crédito</ToggleGroupItem>
                    <ToggleGroupItem value="credito-taxa" className="h-8 flex-none rounded-md px-4 text-sm font-semibold text-muted-foreground data-[state=on]:bg-blue-600 data-[state=on]:text-white data-[state=on]:shadow-sm">Crédito + taxa</ToggleGroupItem>
                  </ToggleGroup>
                </div>

                <div className="space-y-2">
                  <Label>Abater no</Label>
                  <ToggleGroup
                    className="w-fit gap-1 rounded-lg bg-muted p-1"
                    type="single"
                    variant="outline"
                    value={lanceAbatimento}
                    onValueChange={(value) => value && setSharedField('lanceAbatimento', value)}
                  >
                    <ToggleGroupItem value="prazo" className="h-8 flex-none rounded-md px-4 text-sm font-semibold text-muted-foreground data-[state=on]:bg-blue-600 data-[state=on]:text-white data-[state=on]:shadow-sm">Prazo</ToggleGroupItem>
                    <ToggleGroupItem value="parcela" className="h-8 flex-none rounded-md px-4 text-sm font-semibold text-muted-foreground data-[state=on]:bg-blue-600 data-[state=on]:text-white data-[state=on]:shadow-sm">Parcela</ToggleGroupItem>
                  </ToggleGroup>
                </div>
              </div>
            ) : null}

            <div className="flex flex-col gap-2">
              <Label htmlFor="sellerName">Reduzir Parcela (%)</Label>
              <NumericFormat
                key={`reducePercentage-${clearKey}`}
                id="reducePercentage"
                customInput={Input}
                value={reducePercentage}
                onValueChange={(values) => setSharedField('reducePercentage', values.floatValue ?? null)}
                decimalSeparator=","
                suffix="%"
                decimalScale={2}
                allowNegative={false}
                placeholder="0,00%"
                className="h-11 text-lg md:text-lg font-bold"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="taxaTotal">Taxa Total (%)</Label>
              <NumericFormat
                key={`taxaTotal-${clearKey}`}
                id="taxaTotal"
                customInput={Input}
                value={taxaTotal}
                onValueChange={(values) => setSharedField('taxaTotal', values.floatValue ?? null)}
                decimalSeparator=","
                suffix="%"
                decimalScale={2}
                allowNegative={false}
                placeholder="0,00%"
                className="h-11 text-lg md:text-lg font-bold"
              />
            </div>

            {/* Seller Info */}

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-2 pt-4">
              <Button onClick={handleSave} disabled={isLoading || !results}>
                <Save className="h-4 w-4 mr-2" />
                Salvar Simulação
              </Button>
              <Button variant="secondary" onClick={handleGeneratePDF} disabled={isLoading || !results}>
                <FileDown className="h-4 w-4 mr-2" />
                Gerar PDF
              </Button>
              <Button variant="outline" onClick={handleClear}>
                <RotateCcw className="h-4 w-4 mr-2" />
                Limpar
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Results Panel */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Resultado da Simulação</CardTitle>
              <CardDescription>
                Valores calculados em tempo real
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {results ? (
                <>
                  <div className="space-y-6">
                    {/* Meia parcela até a contemplação - Mais destacado */}
                    <div className="relative overflow-hidden p-8 rounded-xl border-3 border-lime-300/70 bg-gradient-to-br from-lime-300 via-emerald-500 to-teal-900 shadow-2xl shadow-emerald-500/40">
                      {/* Brilho suave no centro e nos cantos */}
                      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.28),transparent_60%)]" />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent" />
                      <div className="pointer-events-none absolute -top-12 -right-12 w-40 h-40 rounded-full bg-emerald-200/25 blur-2xl" />
                      <div className="pointer-events-none absolute -bottom-14 -left-10 w-40 h-40 rounded-full bg-teal-300/20 blur-2xl" />
                      <div className="relative text-center">
                        <p className="text-lg text-emerald-50/90 mb-3 font-semibold tracking-wide">
                          {tipoReducao === 'fundo-comum' ? 'Fundo comum até a contemplação' : 'Meia parcela até a contemplação'}
                        </p>
                        <p className="text-6xl font-black text-white drop-shadow-[0_2px_8px_rgba(6,78,59,0.45)]">{formatCurrency(results.firstInitialPayment)}</p>
                      </div>
                    </div>

                    {/* Pós contemplação */}
                    <div className="p-6 bg-[#ECFDF5] rounded-xl border-2 border-[#A7F3D0] shadow-lg">
                      <div className="text-center">
                        <p className="text-sm text-[#6B7280] mb-2">Parcela Integral</p>
                        <p className="text-4xl font-extrabold text-black">{formatCurrency(results.finalPaymentAfterContemplation)}</p>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  Preencha os campos para ver o resultado
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
