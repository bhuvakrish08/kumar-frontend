'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function Header() {
  const router = useRouter();
  const { logout } = useAuth();

  async function handleLogout(e) {
    e.preventDefault();
    try {
      await logout();
    } catch (err) {
      console.warn('Logout warning:', err.message);
    } finally {
      router.replace('/');
    }
  }

  return (
    <header className="topbar">
      <Link href="/dashboard" className="brand-wrap">
        <div className="brand-icon">D</div>
        <div>
          <div className="brand">Dossier</div>
          <div className="subtle">Executive Relationship Memory</div>
        </div>
      </Link>
      <nav className="nav">
        <Link className="btn primary" href="/contacts/new">
          <span style={{ fontSize: '1.1rem', lineHeight: 1 }}>+</span>
          <span>New Contact</span>
        </Link>
        <Link className="btn" href="/sources" title="Manage Source Tags">
          <span>🏷️ Sources</span>
        </Link>
        <button className="btn" type="button" onClick={handleLogout} title="Sign out of Dossier">
          Log Out
        </button>
      </nav>
    </header>
  );
}
