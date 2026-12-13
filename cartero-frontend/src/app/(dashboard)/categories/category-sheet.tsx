'use client'

import { useState, useEffect, useRef } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2, Palette, Tag, X, ChevronDown } from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { CATEGORY_ICON_GROUPS, CATEGORY_ICON_MAP, DEFAULT_CATEGORY_ICON } from '@/lib/category-icons'
import type { Category } from '@/types'

// ─── Icon Picker ──────────────────────────────────────────────────────────────

function IconPicker({
  value,
  onChange,
}: {
  value: string | undefined
  onChange: (v: string) => void
}) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const allIcons = CATEGORY_ICON_GROUPS.flatMap((g) => g.icons)
  const selectedDef = value ? allIcons.find((i) => i.name === value) : undefined
  const SelectedIcon = selectedDef ? CATEGORY_ICON_MAP[selectedDef.name] : undefined

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className="flex items-center gap-2">
        <PopoverTrigger
          ref={triggerRef}
          className={cn(
            buttonVariants({ variant: 'outline' }),
            'min-w-0 flex-1 justify-start gap-2 font-medium',
            !value && 'text-muted-foreground',
          )}
        >
          {SelectedIcon ? (
            <SelectedIcon className="size-4 shrink-0" aria-hidden="true" />
          ) : (
            <Tag className="size-4 shrink-0" aria-hidden="true" />
          )}
          <span className="flex-1 text-left">
            {selectedDef?.label ?? 'Selecionar ícone'}
          </span>
          <ChevronDown className="size-3.5 opacity-50" aria-hidden="true" />
        </PopoverTrigger>
        {value && (
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="size-11"
            onClick={() => {
              onChange('')
              triggerRef.current?.focus()
            }}
            aria-label="Remover ícone"
          >
            <X aria-hidden="true" />
          </Button>
        )}
      </div>

      <PopoverContent align="start" side="bottom" sideOffset={4} className="w-64 p-2.5">
        <div className="flex max-h-64 flex-col gap-2.5 overflow-y-auto pr-0.5">
          {CATEGORY_ICON_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mb-1 px-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {group.label}
              </p>
              <div className="flex flex-wrap gap-0.5">
                {group.icons.map(({ name, Icon, label }) => (
                  <button
                    key={name}
                    type="button"
                    title={label}
                    onClick={() => {
                      onChange(name)
                      setOpen(false)
                    }}
                    className={cn(
                      'flex size-7 items-center justify-center rounded-md transition-colors',
                      value === name
                        ? 'bg-primary/15 text-primary'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    <Icon className="size-4" />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

// ─── Schema & types ───────────────────────────────────────────────────────────

const schema = z.object({
  name: z.string().min(1, 'Nome obrigatório'),
  color: z.string().optional(),
  icon: z.string().optional(),
})

export type CategoryFormData = z.infer<typeof schema>

interface CategorySheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editTarget: Category | null
  onSubmit: (data: CategoryFormData) => Promise<void>
}

// ─── Sheet ────────────────────────────────────────────────────────────────────

export function CategorySheet({ open, onOpenChange, editTarget, onSubmit }: CategorySheetProps) {
  const isEditing = editTarget !== null

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormData>({
    resolver: zodResolver(schema),
  })

  useEffect(() => {
    if (open) {
      if (editTarget) {
        reset({
          name: editTarget.name,
          color: editTarget.color ?? '',
          icon: editTarget.icon ?? '',
        })
      } else {
        reset({ name: '', color: '', icon: DEFAULT_CATEGORY_ICON })
      }
    }
  }, [open, editTarget, reset])

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-md" showCloseButton>
        <SheetHeader className="px-6 pt-6 pb-0">
          <SheetTitle className="text-lg font-extrabold">{isEditing ? 'Editar categoria' : 'Nova categoria'}</SheetTitle>
          <SheetDescription>
            {isEditing
              ? 'Atualize os dados da categoria.'
              : 'Preencha os dados para criar uma nova categoria.'}
          </SheetDescription>
        </SheetHeader>

        <form
          data-entry-form=""
          id="category-form"
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5"
        >
          {/* Name */}
          <div className="space-y-1.5">
            <Label htmlFor="category-name">Nome</Label>
            <Input
              id="category-name"
              placeholder="Ex: Alimentação, Transporte..."
              aria-invalid={!!errors.name}
              {...register('name')}
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
          </div>

          {/* Icon */}
          <div className="space-y-1.5">
            <Label>Ícone (opcional)</Label>
            <Controller
              control={control}
              name="icon"
              render={({ field }) => (
                <IconPicker value={field.value} onChange={field.onChange} />
              )}
            />
          </div>

          {/* Color */}
          <div className="space-y-1.5">
            <Label htmlFor="category-color">Cor (opcional)</Label>
            <Controller
              control={control}
              name="color"
              render={({ field }) => (
                <div className="flex items-center gap-2">
                  <label
                    className="relative flex size-11 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md border border-input focus-within:ring-2 focus-within:ring-ring"
                    style={{ backgroundColor: field.value || undefined }}
                  >
                    {!field.value && <Palette className="size-4 text-muted-foreground" />}
                    <input
                      type="color"
                      aria-label="Seletor de cor"
                      value={field.value || '#818cf8'}
                      onChange={(e) => field.onChange(e.target.value)}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </label>
                  <Input
                    id="category-color"
                    value={field.value ?? ''}
                    onChange={(e) => field.onChange(e.target.value || '')}
                    placeholder="#818cf8"
                    className="font-mono"
                  />
                </div>
              )}
            />
            {!isEditing && (
              <p className="text-xs text-muted-foreground">Se ficar em branco, a cor é sorteada ao criar.</p>
            )}
          </div>
        </form>

        <SheetFooter formActions>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" form="category-form" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="size-4 animate-spin" />}
            {isEditing ? 'Salvar alterações' : 'Salvar categoria'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
