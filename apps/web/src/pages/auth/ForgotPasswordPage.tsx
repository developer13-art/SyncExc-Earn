import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="app-shell flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="card p-6">
          <h1 className="text-xl font-semibold text-slate-900">Forgot your password?</h1>
          <p className="mt-1 text-sm text-slate-500">
            Enter your email address and we will send reset instructions.
          </p>

          {submitted ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                If an account exists with that email, reset instructions have been sent.
              </div>
              <Link to="/login" className="btn-secondary w-full">Back to sign in</Link>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              <Input
                label="Email"
                type="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Button type="submit" className="w-full">Send reset link</Button>
              <div className="text-center text-sm text-slate-600">
                Remembered it?{' '}
                <Link to="/login" className="font-medium text-brand-700 hover:text-brand-800">
                  Sign in
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}