import { Link } from 'react-router-dom';

export function VerifyEmailPage() {
  return (
    <div className="app-shell flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="card p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-50">
            <svg className="h-6 w-6 text-brand-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
              />
            </svg>
          </div>
          <h1 className="mt-4 text-xl font-semibold text-slate-900">Verify your email</h1>
          <p className="mt-2 text-sm text-slate-600">
            A verification link has been sent to your email address. Click the link to verify your account.
          </p>
          <div className="mt-6 space-y-2">
            <Link to="/login" className="btn-primary w-full">Back to sign in</Link>
            <Link to="/" className="btn-ghost w-full">Return home</Link>
          </div>
        </div>
      </div>
    </div>
  );
}