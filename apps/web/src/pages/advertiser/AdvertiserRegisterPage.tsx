import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { extractErrorMessage } from '../../lib/api';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';

const API_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

export function AdvertiserRegisterPage() {
  const navigate = useNavigate();
  const [businessName, setBusinessName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await axios.post(`${API_URL}/api/advertisers/register`, {
        businessName,
        contactPerson,
        email,
        phone,
        website: website || undefined,
        password,
      });
      const { accessToken } = res.data.data as { accessToken: string };
      localStorage.setItem('syncexc_advertiser_token', accessToken);
      navigate('/advertiser/dashboard', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-shell flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-600 text-sm font-bold text-white">S</div>
          <span className="text-lg font-semibold text-slate-900">Advertiser Portal</span>
        </Link>

        <div className="card p-6">
          <h1 className="text-xl font-semibold text-slate-900">Create advertiser account</h1>
          <p className="mt-1 text-sm text-slate-500">Run funded campaigns on SyncExc Earn.</p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <Input label="Business name" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required />
            <Input label="Contact person" value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} required />
            <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Input label="Phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
            <Input label="Website (optional)" value={website} onChange={(e) => setWebsite(e.target.value)} />
            <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} hint="At least 8 characters" required />
            {error ? <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
            <Button type="submit" loading={loading} className="w-full">Create account</Button>
          </form>

          <div className="mt-4 text-center text-sm text-slate-600">
            Already registered?{' '}
            <Link to="/advertiser/login" className="font-medium text-brand-700 hover:text-brand-800">Sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}