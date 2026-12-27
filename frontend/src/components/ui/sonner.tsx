import { Toaster as Sonner, type ToasterProps } from 'sonner'

export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="top-right"
      richColors
      closeButton
      toastOptions={{
        classNames: {
          toast:
            'rounded-xl border border-border bg-card text-card-foreground shadow-lg font-sans',
          title: 'font-medium text-sm',
          description: 'text-xs text-muted-foreground',
        },
      }}
      {...props}
    />
  )
}
