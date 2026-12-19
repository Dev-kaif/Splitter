import type { ReactNode } from 'react'
import {
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Dialog as ShadcnDialog,
} from '@/components/ui/dialog'

export function Dialog({
  title,
  description,
  open,
  onClose,
  children,
  className,
}: {
  title: string
  description?: string
  open: boolean
  onClose: () => void
  children: ReactNode
  className?: string
}) {
  return (
    <ShadcnDialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogContent className={`app-dialog-content ${className ?? ''}`}>
        <DialogHeader className="dialog-heading">
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </ShadcnDialog>
  )
}
