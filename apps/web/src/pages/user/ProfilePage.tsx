import { FormEvent, useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { PageSpinner } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/Toast';

interface Profile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  membershipTier: string;
}

export function ProfilePage() {
  const { refreshUser } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changing, setChanging] = useState(false);

  const load = async () => {
    const res = await api.get('/api/users/profile');
    const p = res.data.data as Profile;
    setProfile(p);
    setFullName(p.fullName);
    setPhone(p.phone);
  };

  useEffect(() => {
    let mounted = true;
    load()
      .catch((err) => {
        if (mounted) toast.error(extractErrorMessage(err));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/api/users/profile', { fullName, phone });
      toast.success('Profile updated');
      await load();
      await refreshUser();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    setChanging(true);
    try {
      await api.post('/api/users/change-password', { currentPassword, newPassword });
      toast.success('Password updated. Please sign in again.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setChanging(false);
    }
  };

  if (loading) return <PageSpinner />;
  if (!profile) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Profile</h1>
        <p className="mt-1 text-sm text-slate-600">Manage your personal details and account security.</p>
      </div>

      <Card>
        <form onSubmit={saveProfile} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <Input label="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Email" value={profile.email} disabled />
            <Input label="Country" value={profile.country} disabled />
          </div>
          <div className="grid gap-2 text-xs text-slate-500 sm:grid-cols-2">
            <p>Email verification: {profile.emailVerified ? 'Verified' : 'Not verified'}</p>
            <p>Phone verification: {profile.phoneVerified ? 'Verified' : 'Not verified'}</p>
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={saving}>Save changes</Button>
          </div>
        </form>
      </Card>

      <Card>
        <p className="text-sm font-semibold text-slate-900">Change password</p>
        <form onSubmit={changePassword} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Current password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <Input
              label="New password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              hint="At least 8 characters"
              required
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="secondary" loading={changing}>
              Update password
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}