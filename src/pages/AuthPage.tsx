import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles } from 'lucide-react'
import { AladLogo, AladSymbol } from '../components/branding/AladLogo'
import './AuthPage.css'

type AuthMode = 'sign-in' | 'sign-up'

export function AuthPage({ mode }: { mode: AuthMode }) {
  const isSignUp = mode === 'sign-up'
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState('')
  const navigate = useNavigate()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('Authentication is not connected yet. Your details were not sent or stored.')
  }

  return (
    <main className="alad-auth">
      <section className="auth-story">
        <Link to="/" className="auth-brand"><AladLogo size={37}/></Link>
        <div className="auth-story-content">
          <span className="auth-kicker"><Sparkles size={14}/> YOUR PERSONAL INTELLIGENCE</span>
          <h1>A clearer space<br/>for everything<br/><em>on your mind.</em></h1>
          <p>Bring your thoughts, plans and everyday work into one calm, connected workspace.</p>
          <div className="auth-story-points">
            <span><ShieldCheck size={17}/> Your context stays under your control</span>
            <span><LockKeyhole size={17}/> A workspace built around your day</span>
          </div>
        </div>
        <div className="auth-story-foot"><AladSymbol size={25}/><span>Think clearly. Move with purpose.</span></div>
      </section>
      <section className="auth-form-side">
        <header className="auth-topbar"><Link to="/" className="auth-back"><ArrowLeft size={15}/> Back to ALAD</Link><span>{isSignUp ? 'Already have an account?' : 'New to ALAD?'} <Link to={isSignUp ? '/sign-in' : '/sign-up'}>{isSignUp ? 'Sign in' : 'Create account'}</Link></span></header>
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand"><AladLogo size={38}/></div>
          <span className="auth-kicker">{isSignUp ? 'START WITH A CLEARER WORKSPACE' : 'WELCOME BACK'}</span>
          <h2>{isSignUp ? 'Create your ALAD account' : 'Sign in to ALAD'}</h2>
          <p className="auth-intro">{isSignUp ? 'Set up your personal workspace and keep your thinking in one place.' : 'Pick up where your ideas, plans and conversations left off.'}</p>
          <form onSubmit={handleSubmit}>
            {isSignUp && <label className="auth-field"><span>Your name</span><input name="name" autoComplete="name" placeholder="Enter your name" required/></label>}
            <label className="auth-field"><span>Email address</span><div className="auth-input"><Mail size={17}/><input name="email" type="email" autoComplete="email" placeholder="you@example.com" required/></div></label>
            <label className="auth-field"><span>Password</span><div className="auth-input"><LockKeyhole size={17}/><input name="password" type={showPassword ? 'text' : 'password'} autoComplete={isSignUp ? 'new-password' : 'current-password'} placeholder="Enter your password" minLength={8} required/><button type="button" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>
            {isSignUp ? <p className="auth-hint">Use at least 8 characters. You can review your account settings after setup.</p> : <div className="auth-form-meta"><label><input type="checkbox" name="remember"/> <span>Remember me</span></label><button type="button" onClick={()=>setMessage('Password recovery will be available after authentication is connected.')}>Forgot password?</button></div>}
            <button className="auth-submit" type="submit">{isSignUp ? 'Create account' : 'Sign in'} <ArrowRight size={16}/></button>
            {message && <p className="auth-notice" role="status">{message}</p>}
          </form>
          <div className="auth-divider"><span>YOUR WORKSPACE, YOUR WAY</span></div>
          <p className="auth-terms">By continuing, you agree to ALAD's <a href="#terms">Terms</a> and <a href="#privacy">Privacy Policy</a>.</p>
          <p className="auth-switch">{isSignUp ? 'Already have an account?' : "Don't have an account?"} <button onClick={()=>navigate(isSignUp ? '/sign-in' : '/sign-up')}>{isSignUp ? 'Sign in' : 'Create an account'}</button></p>
        </div>
        <footer className="auth-footer">© {new Date().getFullYear()} ALAD. Your Personal Intelligence.</footer>
      </section>
    </main>
  )
}
