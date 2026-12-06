import { useRef, useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { CONSENT_VERSION, validateContact } from '../../shared/contact.mjs';
import type { LegalKind } from './Legal';

export function ContactForm({ openLegal }: { openLegal: (kind: LegalKind) => void }) {
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [error, setError] = useState('');
  const requestId = useRef<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'sending') return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    requestId.current ??= crypto.randomUUID();
    const data = { name: fields.get('name'), phone: fields.get('phone'), consent: fields.get('consent') === 'on', consentVersion: CONSENT_VERSION, website: fields.get('website'), requestId: requestId.current };
    const validated = validateContact(data);
    if (validated.error) { setError(validated.error); setStatus('error'); return; }
    setStatus('sending');
    setError('');
    try {
      const response = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: AbortSignal.timeout(15000) });
      const result = await response.json();
      if (!response.ok || result.ok !== true) throw new Error(typeof result.error === 'string' ? result.error : 'Не удалось отправить заявку. Попробуйте позже или позвоните.');
      form.reset();
      requestId.current = null;
      setStatus('success');
    } catch (reason) {
      setError(reason instanceof Error && !['AbortError', 'TimeoutError', 'SyntaxError', 'TypeError'].includes(reason.name) ? reason.message : 'Не удалось подтвердить отправку. Попробуйте ещё раз или свяжитесь по телефону.');
      setStatus('error');
    }
  }

  return <div className="bg-white rounded-2xl border border-stone-200 p-6 sm:p-8 mb-8">
    <h3 className="font-serif text-2xl font-bold text-stone-900 mb-2">Оставьте заявку</h3>
    <p className="text-sm text-stone-600 mb-6">Оставьте имя и телефон — свяжусь с вами, чтобы уточнить удобное время.</p>
    {status === 'success' ? <div role="status" className="rounded-xl bg-emerald-50 p-5 text-emerald-900">
      <CheckCircle2 className="mb-3" aria-hidden="true" />
      <p className="font-semibold">Заявка отправлена</p><p className="mt-1 text-sm">Спасибо! Свяжусь с вами по указанному телефону.</p>
      <button type="button" onClick={() => setStatus('idle')} className="mt-4 text-sm underline underline-offset-4">Отправить другую заявку</button>
    </div> : <form onSubmit={submit} onChange={() => { if (status !== 'sending') { requestId.current = null; setStatus('idle'); setError(''); } }}>
      <fieldset disabled={status === 'sending'} className="space-y-5">
        <div><label htmlFor="contact-name" className="block text-sm font-semibold mb-2">Ваше имя</label><input id="contact-name" name="name" autoComplete="given-name" required maxLength={80} className="contact-input" placeholder="Как к вам обращаться" /></div>
        <div><label htmlFor="contact-phone" className="block text-sm font-semibold mb-2">Телефон</label><input id="contact-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={30} className="contact-input" placeholder="+7 (999) 123-45-67" /></div>
        <div className="contact-trap" aria-hidden="true"><label htmlFor="contact-website">Ваш сайт</label><input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" /></div>
        <div className="text-sm text-stone-600 leading-relaxed">
          <label className="flex items-start gap-3"><input name="consent" type="checkbox" required className="mt-1 size-4 shrink-0 accent-emerald-900" /><span>Даю согласие на обработку персональных данных для ответа на заявку.</span></label>
          <div className="mt-2 pl-7 flex flex-wrap gap-x-4 gap-y-2">
            <a href="/consent/" onClick={e => { e.preventDefault(); openLegal('consent'); }} className="text-emerald-900 underline underline-offset-4">Текст согласия</a>
            <a href="/privacy/" onClick={e => { e.preventDefault(); openLegal('privacy'); }} className="text-emerald-900 underline underline-offset-4">Политика конфиденциальности</a>
          </div>
        </div>
        {error && <p id="contact-error" role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
        <button type="submit" aria-describedby={error ? 'contact-error' : undefined} className="w-full flex items-center justify-center gap-2 rounded-full bg-emerald-900 px-6 py-3.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60">{status === 'sending' ? 'Отправляем…' : 'Отправить заявку'}<ArrowRight size={16} aria-hidden="true" /></button>
      </fieldset>
    </form>}
  </div>;
}
