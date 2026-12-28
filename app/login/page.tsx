'use client'

import { useState } from 'react'
import Link from 'next/link'

export default function LoginPage() {
  const [phone,setPhone] = useState('')
  const [notice,setNotice] = useState('')
  function unavailable(provider:string) {
    setNotice(provider + ' sign-in is not connected yet. Authentication and cloud sync need provider credentials and a secure backend. You can continue safely as a guest for now.')
  }
  return <main className="sf-welcome sf-login-page">
    <header className="sf-welcome-brand"><Link href="/" className="sf-brand"><span className="sf-brand-mark"><img src="/zsa-logo.svg" alt="ZSA logo"/></span><span>ZSA <i>STUDIO</i></span></Link><Link href="/" className="sf-login-back">← Back</Link></header>
    <section className="sf-login-card">
      <span className="sf-kicker">WELCOME BACK</span>
      <h1>Return to your <em>stories.</em></h1>
      <p className="sf-welcome-copy">Sign-in options are shown below. Cloud accounts are not active until secure authentication is configured.</p>
      <button className="sf-auth-option" type="button" onClick={()=>unavailable('Google')}><span className="sf-auth-icon">G</span><b>Continue with Google</b><span>→</span></button>
      <button className="sf-auth-option" type="button" onClick={()=>unavailable('Facebook')}><span className="sf-auth-icon">f</span><b>Continue with Facebook</b><span>→</span></button>
      <div className="sf-login-divider"><span>OR USE PHONE NUMBER</span></div>
      <label className="sf-phone-label" htmlFor="login-phone">Phone number</label>
      <input id="login-phone" className="sf-phone-input" type="tel" autoComplete="tel" inputMode="tel" placeholder="+63 9XX XXX XXXX" value={phone} onChange={e=>setPhone(e.target.value)}/>
      <button className="sf-gold-btn sf-phone-button" type="button" onClick={()=>unavailable('Phone number')}>Continue with phone <span>→</span></button>
      {notice && <p className="sf-login-notice" role="status">{notice}</p>}
      <p className="sf-login-guest">Just exploring? <Link href="/">Continue as Guest</Link></p>
    </section>
    <footer className="sf-welcome-footer"><span>PRIVATE BY DESIGN</span><span>✦</span><span>YOUR STORIES, YOUR WORLD</span></footer>
  </main>
}
