'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { PlusIcon, TagIcon, LogOutIcon } from './common/Icons';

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
          <div className="subtle">Personal Relationship Intelligence</div>
        </div>
      </Link>
      <nav className="nav">
        <Link className="btn primary" href="/contacts/new">
          <PlusIcon className="w-3.5 h-3.5" />
          <span>New Contact</span>
        </Link>
        <Link className="btn" href="/sources" title="Manage Source Tags">
          <TagIcon className="w-3.5 h-3.5 text-[#69717D]" />
          <span>Sources</span>
        </Link>
        <button className="btn" type="button" onClick={handleLogout} title="Sign out of Dossier">
          <LogOutIcon className="w-3.5 h-3.5 text-[#69717D]" />
          <span>Log Out</span>
        </button>
      </nav>
    </header>
  );
}
