'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Tag } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { CurrencyInput } from '@/components/ui/currency-input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { apiErrorMessage, apiErrorStatus } from '@/lib/api-error'
import { isSelectableBank } from '@/lib/bank-display'
import { accountToday } from '@/lib/date'
import { formatCurrency, formatDate } from '@/lib/formatters'
import { MAX_INSTALLMENTS } from '@/lib/installment-count-field'
import { invalidateTransactionDependents } from '@/lib/transaction-dependent-queries'
import { getBanks } from '@/services/banks.service'
import { getPersons } from '@/services/persons.service'
import { getProductResale, registerProductResale, type ProductResale } from '@/services/resales.service'

export function ResaleDetails({ transactionId, onRegister, onOpenTransaction }: {
  transactionId: string
  onRegister: (resale: ProductResale) => void
  onOpenTransaction: (id: string) => void
}) {
  const resaleQuery = useQuery({
    queryKey: ['transaction', transactionId, 'resale'],
    queryFn: () => getProductResale(transactionId),
    retry: false,
  })
  const resale = resaleQuery.data
  if (!resale) return resaleQuery.isError ? (
    <Button className="mx-5 my-3" variant="ghost" onClick={() => void resaleQuery.refetch()}>Recarregar dados da revenda</Button>
  ) : null

  if (!resale.sale) return (
    <div className="border-t border-border px-5 py-4">
      <Button type="button" variant="outline" onClick={() => onRegister(resale)}>
        <Tag className="size-4" /> Registrar venda
      </Button>
    </div>
  )

  const viewingSale = transactionId === resale.sale.id
  const related = viewingSale ? resale.purchase : resale.sale
  const profit = Number(resale.profit)

  return (
    <section className="space-y-3 border-t border-border px-5 py-4">
      <h3 className="font-bold">Revenda</h3>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Custo da compra</dt><dd className="text-right tabular-nums">{formatCurrency(Number(resale.cost))}</dd>
        <dt className="text-muted-foreground">Valor da venda</dt><dd className="text-right tabular-nums">{formatCurrency(Number(resale.sale.amount))}</dd>
        <dt className="font-semibold">{profit < 0 ? 'Prejuízo' : 'Lucro'}</dt>
        <dd className={`text-right font-bold tabular-nums ${profit < 0 ? 'text-destructive' : 'text-receivable'}`}>{formatCurrency(profit)}</dd>
        {resale.buyer && <><dt className="text-muted-foreground">Comprador</dt><dd className="text-right">{resale.buyer.name}</dd></>}
      </dl>
      <Button type="button" variant="outline" className="w-full" onClick={() => onOpenTransaction(related.id)}>
        {viewingSale ? 'Ver compra' : 'Ver venda'} · {formatDate(related.date)}
      </Button>
      {resale.receivables.length > 0 && (
        <ul className="divide-y divide-border text-sm" aria-label="Parcelas da venda">
          {resale.receivables.map((receivable) => (
            <li key={receivable.id}>
              <Link className="flex flex-wrap justify-between gap-x-2 rounded-sm py-2 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring" href={`/movements/obligations?receivableId=${receivable.id}`}>
                <span>{formatDate(receivable.dueDate)} · {receivable.isPaid ? 'Recebida' : 'A receber'}</span>
                <span className="font-semibold tabular-nums text-foreground">{formatCurrency(Number(receivable.amount))}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function RegisterResaleDialog({ resale, timeZone, onClose }: {
  resale: ProductResale
  timeZone: string | null | undefined
  onClose: () => void
}) {
  const today = accountToday(timeZone)
  const [amount, setAmount] = useState(0)
  const [date, setDate] = useState(today)
  const [deferred, setDeferred] = useState(false)
  const [installments, setInstallments] = useState(2)
  const [firstDueDate, setFirstDueDate] = useState(today)
  const [personId, setPersonId] = useState('')
  const [buyerName, setBuyerName] = useState('')
  const [bankId, setBankId] = useState('')
  const qc = useQueryClient()
  const persons = useQuery({ queryKey: ['persons'], queryFn: getPersons })
  const banks = useQuery({ queryKey: ['banks'], queryFn: () => getBanks(), enabled: !deferred })
  const buyer = persons.data?.find((person) => person.id === personId)
  const bank = banks.data?.find((item) => item.id === bankId)
  const sale = useMutation({
    mutationFn: () => registerProductResale(resale.purchase.id, {
      amount,
      date,
      personId: personId || undefined,
      ...(deferred ? { firstDueDate, installments, buyerName: personId ? undefined : buyerName.trim() || undefined } : { bankId: bankId || undefined }),
    }),
    onSuccess: () => {
      invalidateTransactionDependents(qc, { affectsPerson: Boolean(personId) })
      void qc.invalidateQueries({ queryKey: ['categories'] })
      toast.success('Venda registrada')
      onClose()
    },
    onError: (error) => {
      if (apiErrorStatus(error) === 409) void qc.invalidateQueries({ queryKey: ['transaction'] })
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (amount >= 0.01 && !sale.isPending) sale.mutate()
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !sale.isPending) onClose() }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md" showCloseButton={!sale.isPending}>
        <DialogHeader>
          <DialogTitle>Registrar venda</DialogTitle>
          <DialogDescription>{resale.purchase.title} · Custo de {formatCurrency(Number(resale.cost))}</DialogDescription>
        </DialogHeader>
        <form id="product-resale-form" className="grid gap-3" onSubmit={submit}>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="resale-amount">Valor total da venda</Label>
              <CurrencyInput id="resale-amount" value={amount} onChange={setAmount} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="resale-date">Data da venda</Label>
              <Input id="resale-date" type="date" required value={date} min={resale.purchase.date.slice(0, 10)} max={today} onChange={(event) => setDate(event.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="resale-buyer">Pessoa vinculada (opcional)</Label>
            <Select value={personId || 'none'} onValueChange={(value) => setPersonId(value === 'none' ? '' : value ?? '')}>
              <SelectTrigger id="resale-buyer" className="w-full"><SelectValue>{buyer?.name ?? 'Sem pessoa vinculada'}</SelectValue></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sem pessoa vinculada</SelectItem>
                {persons.data?.map((person) => <SelectItem key={person.id} value={person.id}>{person.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {persons.isError && <Button type="button" variant="ghost" onClick={() => void persons.refetch()}>Recarregar pessoas</Button>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="resale-payment">Recebimento</Label>
            <Select value={deferred ? 'deferred' : 'received'} onValueChange={(value) => setDeferred(value === 'deferred')}>
              <SelectTrigger id="resale-payment" className="w-full"><SelectValue>{deferred ? 'A receber' : 'Recebido à vista'}</SelectValue></SelectTrigger>
              <SelectContent>
                <SelectItem value="received">Recebido à vista</SelectItem>
                <SelectItem value="deferred">A receber</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {deferred ? (
            <>
              {!personId && <div className="space-y-1.5">
                <Label htmlFor="resale-buyer-name">Nome do comprador (opcional)</Label>
                <Input id="resale-buyer-name" value={buyerName} maxLength={120} onChange={(event) => setBuyerName(event.target.value)} />
              </div>}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="resale-installments">Parcelas</Label>
                  <Input id="resale-installments" type="number" required min={1} max={MAX_INSTALLMENTS} value={installments || ''} onChange={(event) => setInstallments(Number(event.target.value))} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="resale-due-date">Primeiro vencimento</Label>
                  <Input id="resale-due-date" type="date" required value={firstDueDate} min={date} onChange={(event) => setFirstDueDate(event.target.value)} />
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="resale-bank">Banco (opcional)</Label>
              <Select value={bankId || 'none'} onValueChange={(value) => setBankId(value === 'none' ? '' : value ?? '')}>
                <SelectTrigger id="resale-bank" className="w-full"><SelectValue>{bank?.name ?? 'Sem banco informado'}</SelectValue></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem banco informado</SelectItem>
                  {banks.data?.filter(isSelectableBank).map((bank) => <SelectItem key={bank.id} value={bank.id}>{bank.name}</SelectItem>)}
                </SelectContent>
              </Select>
              {banks.isError && <Button type="button" variant="ghost" onClick={() => void banks.refetch()}>Recarregar bancos</Button>}
            </div>
          )}
          {amount > 0 && <p className="text-sm text-muted-foreground">Resultado da venda <strong className="tabular-nums text-foreground">{formatCurrency(amount - Number(resale.cost))}</strong></p>}
          {sale.isError && <p role="alert" className="text-sm text-destructive">{apiErrorMessage(sale.error, 'Não foi possível registrar a venda.')}</p>}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={sale.isPending}>Cancelar</Button>
          <Button form="product-resale-form" type="submit" disabled={amount < 0.01 || sale.isPending}>{sale.isPending ? 'Registrando…' : 'Registrar venda'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
