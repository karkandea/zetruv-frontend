import { Children, createElement, isValidElement } from 'react'

function buttonText(children) {
  return Children.toArray(children).map(child => {
    if (typeof child === 'string' || typeof child === 'number') return String(child)
    if (isValidElement(child) && !child.props['aria-hidden']) return buttonText(child.props.children)
    return ''
  }).join(' ').replace(/\s+/g, ' ').trim()
}

// Keep native button behavior and the original content footprint. Only the
// action that is actually pending gets a spinner; disabled alternatives do not.
export default function LoadingButton({ loading = false, disabled = false, className = '', children, 'aria-label': label, ...props }) {
  if (!loading) return createElement('button', { ...props, className: className || undefined, disabled, 'aria-label': label }, children)
  return createElement('button', {
    ...props, disabled: true, 'aria-busy': true, 'aria-label': label || buttonText(children) || undefined,
    className: [className, 'zetruv-button--loading'].filter(Boolean).join(' '),
  },
    createElement('span', { className: 'zetruv-button__loading-content', 'aria-hidden': true }, children),
    createElement('span', { className: 'zetruv-button__spinner', 'aria-hidden': true }),
  )
}
