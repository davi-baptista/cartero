'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useForm, useWatch, Controller, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Check, Loader2, Plus, X } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CurrencyInput } from '@/components/ui/currency-input'
import { FormDetails } from '@/components/ui/form-details'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { createPerson, getPersons } from '@/services/persons.service'
import { cn } from '@/lib/utils'
import { DRAWER_SCROLL_REGION_CLASS } from '@/components/ui/drawer-layout'
import { PROGRESSIVE_REVEAL_CLASS } from '@/components/ui/progressive-reveal'
import { accountToday } from '@/lib/date'
import type { Debt, InstallmentScope } from '@/types'

const schema = z
  .object({
    creditorName: z.string().optional(),
    personId: z.string().optional(),
    title: z.string().min(1, 'Título obrigatório'),
    amount: z.number({ message: 'Valor inválido' }).positive('Valor deve ser positivo'),
    occurredAt: z.string().min(1, 'Data da dívida obrigatória'),
    dueDate: z.string().min(1, 'Data de vencimento obrigatória'),
    description: z.string().optional(),
    isAlertEnabled: z.boolean().optional(),
    installments: z.preprocess(
      (v) => (v === '' || v === undefined || v === null || Number.isNaN(v) ? undefined : Number(v)),
      z.number().int().min(2).max(64).optional(),
    ),
  })
  .refine((d) => d.creditorName?.trim() || d.personId, {
    message: 'Informe o nome do credor ou selecione uma pessoa',
    path: ['creditorName'],
  })

export type DebtFormData = z.infer<typeof schema>

type CreditorMode = 'person' | 'manual'

interface DebtSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editTarget: Debt | null
  editScope: InstallmentScope | null
  initialPersonId?: string
  /** Timezone da conta autenticada — authority da data padrão de uma NOVA dívida. */
  timeZone: string | null | undefined
  onSubmit: (data: DebtFormData, scope: InstallmentScope | null) => Promise<void>
  embedded?: boolean
  leadingContent?: ReactNode
  /** Let the unified drawer own the only scroll viewport in embedded mode. */
  scrollManagedByParent?: boolean
  /** Fixed footer host supplied by the unified drawer in parent-scroll mode. */
  embeddedFooterHost?: HTMLElement | null
  hidePersonSelector?: boolean
}

export function DebtSheet({ open, onOpenChange, editTarget, editScope, initialPersonId, timeZone, onSubmit, embedded = false, leadingContent, scrollManagedByParent = false, embeddedFooterHost, hidePersonSelector = false }: DebtSheetProps) {
  const isEditing = editTarget !== null
  const [creditorMode, setCreditorMode] = useState<CreditorMode>('manual')
  const [showInlineCreate, setShowInlineCreate] = useState(false)
  const [newPersonName, setNewPersonName] = useState('')
  const inlineInputRef = useRef<HTMLInputElement>(null)

  const queryClient = useQueryClient()

  const { data: persons = [], isLoading: personsLoading } = useQuery({
    queryKey: ['persons'],
    queryFn: getPersons,
  })

  const createPersonMutation = useMutation({
    mutationFn: createPerson,
    onSuccess: (person) => {
      queryClient.invalidateQueries({ queryKey: ['persons'] })
      setValue('personId', person.id)
      setShowInlineCreate(false)
      setNewPersonName('')
    },
  })

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DebtFormData>({
    resolver: zodResolver(schema) as unknown as Resolver<DebtFormData>,
    defaultValues: {
      creditorName: '',
      personId: undefined,
      title: '',
      amount: 0,
      occurredAt: '',
      dueDate: '',
      description: '',
      isAlertEnabled: true,
      installments: undefined,
    },
  })

  useEffect(() => {
    if (open) {
      if (editTarget) {
        const hasPerson = !!editTarget.personId
        // Opening an existing debt must synchronize the canonical form mode.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCreditorMode(hasPerson ? 'person' : 'manual')
        reset({
          creditorName: editTarget.creditorName,
          personId: editTarget.personId ?? undefined,
          title: editTarget.title,
          amount: Number(editTarget.amount),
          occurredAt: editTarget.occurredAt,
          dueDate: editTarget.dueDate,
          description: editTarget.description ?? '',
          isAlertEnabled: editTarget.isAlertEnabled,
        })
      } else {
        setCreditorMode(initialPersonId ? 'person' : 'manual')
        reset({
          creditorName: '',
          personId: initialPersonId,
          title: '',
          amount: 0,
          occurredAt: accountToday(timeZone),
          dueDate: '',
          description: '',
          isAlertEnabled: true,
          installments: undefined,
        })
      }
    }
  }, [open, editTarget, initialPersonId, timeZone, reset])

  function handleModeChange(mode: CreditorMode) {
    setCreditorMode(mode)
    setShowInlineCreate(false)
    setNewPersonName('')
    if (mode === 'person') {
      setValue('creditorName', '')
    } else {
      setValue('personId', undefined)
    }
  }

  function handleOpenInlineCreate() {
    setShowInlineCreate(true)
    setTimeout(() => inlineInputRef.current?.focus(), 0)
  }

  function handleCancelInlineCreate() {
    setShowInlineCreate(false)
    setNewPersonName('')
  }

  function handleConfirmInlineCreate() {
    const name = newPersonName.trim()
    if (!name) return
    createPersonMutation.mutate({ name })
  }

  async function handleFormSubmit(data: DebtFormData) {
    await onSubmit(data, editScope)
  }

  const watchedPersonId = useWatch({ control, name: 'personId' })
  const selectedPerson = persons.find((p) => p.id === watchedPersonId)

  const footer = (
    <SheetFooter formActions className={scrollManagedByParent ? 'border-t-0' : undefined}>
      <Button variant="ghost" onClick={() => onOpenChange(false)}>
        Cancelar
      </Button>
      <Button type="submit" form="debt-form" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="size-4 animate-spin" />}
        {isEditing ? 'Salvar alterações' : 'Salvar conta'}
      </Button>
    </SheetFooter>
  )

  const content = (
    <>
      {!embedded && <SheetHeader className="px-6 pt-6 pb-0">
          <SheetTitle>{isEditing ? 'Editar dívida' : 'Nova dívida'}</SheetTitle>
          <SheetDescription>
            {isEditing
              ? 'Atualize os dados da dívida.'
              : 'Preencha os dados para registrar uma nova dívida externa.'}
          </SheetDescription>
      </SheetHeader>}

      <form
        id="debt-form"
        data-entry-form=""
        onSubmit={handleSubmit(handleFormSubmit)}
        className={cn(
          scrollManagedByParent ? 'flex flex-col gap-4' : DRAWER_SCROLL_REGION_CLASS,
          'flex flex-col gap-4 px-6 py-5',
          scrollManagedByParent && 'px-0 py-0',
        )}
      >
        {leadingContent}
          {/* Amount */}
          <div className="space-y-1.5">
            <Label htmlFor="amount">Valor</Label>
            <Controller
              control={control}
              name="amount"
              render={({ field }) => (
                <CurrencyInput
                  id="amount"
                  ref={field.ref}
                  emphasized
                  value={field.value}
                  onChange={field.onChange}
                  aria-invalid={!!errors.amount}
                />
              )}
            />
            {errors.amount && (
              <p className="text-xs text-destructive">{errors.amount.message}</p>
            )}
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <Label htmlFor="title">Título</Label>
            <Input
              id="title"
              placeholder="Ex: Empréstimo notebook..."
              aria-invalid={!!errors.title}
              disabled={!!editTarget?.parentId}
              {...register('title')}
            />
            {editTarget?.parentId
              ? <p className="text-xs text-muted-foreground">O título não pode ser alterado em parcelas.</p>
              : errors.title && (
              <p className="text-xs text-destructive">{errors.title.message}</p>
            )}
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="debt-due-date">Vencimento</Label>
              <Controller
                control={control}
                name="dueDate"
                render={({ field }) => (
                  <DatePicker
                    id="debt-due-date"
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="Escolher data"
                    disabled={!!editTarget?.parentId}
                  />
                )}
              />
              {errors.dueDate && (
                <p className="text-xs text-destructive">{errors.dueDate.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="debt-occurred-at">Data da dívida</Label>
              <Controller
                control={control}
                name="occurredAt"
                render={({ field }) => (
                  <DatePicker
                    id="debt-occurred-at"
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="Escolher data"
                  />
                )}
              />
              {errors.occurredAt && (
                <p className="text-xs text-destructive">{errors.occurredAt.message}</p>
              )}
            </div>
          </div>
          {editTarget?.parentId ? (
            <p className="-mt-2 text-xs text-muted-foreground">
              A data da dívida altera todas as parcelas; o vencimento não pode ser alterado em parcelas.
            </p>
          ) : (
            <p className="-mt-2 text-xs text-muted-foreground">
              Data da dívida é quando ela aconteceu de fato, diferente do vencimento.
            </p>
          )}

        {!hidePersonSelector && <>{/* Creditor field */}
          <div className="space-y-1.5">
            <Label>Para quem você vai pagar?</Label>

            {/* Mode toggle */}
            <div className="flex gap-1">
              {(['manual', 'person'] as CreditorMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleModeChange(mode)}
                  className={cn(
                    'min-h-11 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors',
                    creditorMode === mode
                      ? 'border-transparent bg-primary/15 text-primary'
                      : 'border-border bg-transparent text-muted-foreground hover:border-muted-foreground/30 hover:text-foreground',
                  )}
                >
                  {mode === 'manual' ? 'Digitar nome' : 'Pessoa cadastrada'}
                </button>
              ))}
            </div>

            {/* Input based on mode */}
            {creditorMode === 'manual' ? (
              <Input
                id="creditorName"
                placeholder="Ex: João, Banco X..."
                aria-invalid={!!errors.creditorName}
                {...register('creditorName')}
              />
            ) : (
              <div className="space-y-2">
                <Controller
                  control={control}
                  name="personId"
                  render={({ field }) => (
                    <Select
                      value={field.value ?? ''}
                      onValueChange={(v) => field.onChange(v || undefined)}
                      disabled={personsLoading}
                    >
                      <SelectTrigger className="w-full" aria-label="Selecionar pessoa">
                        <SelectValue placeholder={personsLoading ? 'Carregando...' : 'Selecionar pessoa'}>
                          {selectedPerson?.name ?? (personsLoading ? 'Carregando...' : undefined)}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent alignItemWithTrigger={false}>
                        {persons.length === 0 ? (
                          <div className="px-2 py-3 text-center text-xs text-muted-foreground">
                            Nenhuma pessoa cadastrada
                          </div>
                        ) : (
                          persons.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  )}
                />

                {showInlineCreate ? (
                  <div className="flex gap-1.5">
                    <Input
                      ref={inlineInputRef}
                      value={newPersonName}
                      onChange={(e) => setNewPersonName(e.target.value)}
                      placeholder="Nome da pessoa"
                      className="h-8 text-sm"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); handleConfirmInlineCreate() }
                        if (e.key === 'Escape') handleCancelInlineCreate()
                      }}
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 shrink-0"
                      disabled={!newPersonName.trim() || createPersonMutation.isPending}
                      onClick={handleConfirmInlineCreate}
                      aria-label="Confirmar"
                    >
                      {createPersonMutation.isPending
                        ? <Loader2 className="size-3.5 animate-spin" />
                        : <Check className="size-3.5" />}
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 shrink-0"
                      onClick={handleCancelInlineCreate}
                      aria-label="Cancelar"
                    >
                      <X className="size-3.5" />
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleOpenInlineCreate}
                    className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <Plus className="size-3" />
                    Nova pessoa
                  </button>
                )}
              </div>
            )}

            {errors.creditorName && (
              <p className="text-xs text-destructive">{errors.creditorName.message}</p>
            )}
          </div></>}

          {/* Installments — create only */}
          {!isEditing && (
            <div className="space-y-1.5">
              <Label htmlFor="installments">Parcelas (opcional)</Label>
              <Input
                id="installments"
                type="number"
                min={2}
                max={64}
                placeholder="Deixe em branco para à vista"
                aria-invalid={!!errors.installments}
                {...register('installments')}
              />
              {errors.installments && (
                <p className="text-xs text-destructive">{errors.installments.message}</p>
              )}
            </div>
          )}

          <FormDetails>
            {/* Description */}
            <div className="space-y-1.5">
              <Label htmlFor="description">Descrição (opcional)</Label>
              <Input
                id="description"
                placeholder="Anotação livre..."
                {...register('description')}
              />
            </div>

            {/* Alert enabled */}
            <div className="flex items-center justify-between rounded-lg border border-border px-3 py-3">
              <div className="space-y-0.5">
                <Label className="text-sm font-medium">Alerta de vencimento</Label>
                <p className="text-xs text-muted-foreground">
                  Exibir alerta no dia do vencimento
                </p>
              </div>
              <Controller
                control={control}
                name="isAlertEnabled"
                render={({ field }) => (
                  <button
                    type="button"
                    role="switch"
                    aria-label="Alerta de vencimento"
                    aria-checked={field.value}
                    onClick={() => field.onChange(!field.value)}
                    className={[
                      'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors',
                      field.value ? 'bg-brand-primary' : 'bg-muted',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'pointer-events-none inline-block size-4 rounded-full bg-white shadow-lg transition-transform',
                        field.value ? 'translate-x-4' : 'translate-x-0',
                      ].join(' ')}
                    />
                  </button>
                )}
              />
            </div>
          </FormDetails>
      </form>

      {!scrollManagedByParent && footer}
    </>
  )

  if (embedded) {
    return (
      <>
        {scrollManagedByParent
          ? <div className={PROGRESSIVE_REVEAL_CLASS}>{content}</div>
          : content}
        {scrollManagedByParent && embeddedFooterHost
          ? createPortal(footer, embeddedFooterHost)
          : null}
      </>
    )
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-md" showCloseButton>
        {content}
      </SheetContent>
    </Sheet>
  )
}
