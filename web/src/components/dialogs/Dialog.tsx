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
  icon,
  hideTitle = false,
  open,
  onClose,
  children,
  className,
}: {
  title: string
  description?: string
  icon?: ReactNode
  hideTitle?: boolean
  open: boolean
  onClose: () => void
  children: ReactNode
  className?: string
}) {
  return (
    <ShadcnDialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogContent className={`app-dialog-content ${className ?? ''}`}>
        <DialogHeader className={hideTitle ? 'sr-only' : 'dialog-heading'}>
          {icon && (
            <span className="dialog-heading-icon" aria-hidden="true">
              {icon}
            </span>
          )}
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </ShadcnDialog>
  )
}
