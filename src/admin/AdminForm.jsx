import { cloneElement, createContext, useContext, useId, useRef, useState } from 'react'
import { fieldError, fieldHint } from './adminValidation'
import './admin-form-validation.css'

const FormContext = createContext(0)
export function AdminForm({ children, onSubmit, ...props }) {
  const [attempt, setAttempt] = useState(0)
  const [pending, setPending] = useState(false)
  const locked = useRef(false)
  async function submit(event) {
    event.preventDefault()
    if (locked.current) return
    const invalid = Array.from(event.currentTarget.querySelectorAll('[data-admin-rule]')).find(input => !input.disabled && fieldError(input.value, JSON.parse(input.dataset.adminRule)))
    setAttempt(n => n + 1)
    if (invalid) { invalid.focus(); return }
    locked.current = true; setPending(true)
    try { await onSubmit(event) } finally { locked.current = false; setPending(false) }
  }
  return <FormContext.Provider value={attempt}><form {...props} noValidate aria-busy={pending} onSubmit={submit}><fieldset className="cms-validation-fieldset" disabled={pending}>{children}</fieldset></form></FormContext.Provider>
}
export function AdminField({ label, children, rule, hint, wide = false, error, count, required = false, className = 'admin-field' }) {
  const id = useId(), attempt = useContext(FormContext)
  const [touched, setTouched] = useState(false)
  const value = children?.props?.value
  const validation = rule && (touched || attempt > 0) ? fieldError(value, rule) : ''
  const message = error || validation
  const counter = count || (rule?.maxLength != null ? `${String(value ?? '').length}/${rule.maxLength} karakter` : '')
  const binding = rule ? {'data-admin-rule':JSON.stringify(rule), required: Boolean(rule.required), maxLength:undefined, onBlur:e=>{setTouched(true);children.props.onBlur?.(e)},onChange:e=>{setTouched(true);children.props.onChange?.(e)}} : {}
  return <label className={`${className}${wide ? ' admin-field--wide' : ''}${message ? ' admin-field--invalid' : ''}`}>
    <span>{label}{(required || rule?.required) && <b className="catalog-required"> *</b>}</span>
    {rule || message ? cloneElement(children, {...binding,'aria-invalid':message ? true : undefined,'aria-describedby':`${id}-hint${message ? ' '+id+'-error' : ''}`}) : children}
    {message && <small id={id+'-error'} className="catalog-inline-error" role="alert">{message}</small>}
    {(hint || rule) && <small id={id+'-hint'}>{hint || fieldHint(rule)}</small>}
    {counter && <small className="catalog-character-count">{counter}</small>}
  </label>
}
