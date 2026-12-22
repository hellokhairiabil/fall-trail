import { useEffect, useRef, type ReactNode } from 'react'

type Props = {
  title: string
  open: boolean
  onClose: () => void
  children: ReactNode
}

/** A panel that slides over the page on small screens. The browser keeps focus inside and closes it on Escape. */
export function Sheet({ title, open, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) element.showModal()
    if (!open && element.open) element.close()
  }, [open])

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className="sheet"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) onClose()
      }}
    >
      {open && (
        <div className="flex max-h-[92dvh] flex-col">
          <div className="flex shrink-0 items-center justify-between border-b border-rule px-4 py-2">
            <p className="font-bold">{title}</p>
            <button type="button" className="button" onClick={onClose}>
              Done
            </button>
          </div>
          <div className="overflow-y-auto overscroll-contain">{children}</div>
        </div>
      )}
    </dialog>
  )
}
