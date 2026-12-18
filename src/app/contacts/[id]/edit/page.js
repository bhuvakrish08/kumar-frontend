'use client';
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Header from '@/components/Header';
import ContactForm from '@/components/ContactForm';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatContactName } from '@/lib/formatters';

function EditContactContent() {
  const params = useParams();
  const id = params.id;
  const { userProfile } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id || !userProfile) return;
    const controller = new AbortController();
    setLoading(true);
    apiFetch(`/contacts/${id}`, { signal: controller.signal })
      .then(res => setData(res))
      .catch(err => {
        if (err?.name !== 'AbortError') {
          setError(err.message || 'Failed to load contact');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id, userProfile]);

  if (loading) {
    return (
      <main className="shell">
        <Header />
        <div className="card subtle" style={{ padding: '40px', textAlign: 'center' }}>
          Loading contact profile data...
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="shell">
        <Header />
        <div className="card error">{error || 'Contact not found'}</div>
      </main>
    );
  }

  const contactName = formatContactName(data.contact);

  return (
    <main className="shell">
      <Header />
      <div style={{ marginBottom: '24px' }}>
        <h1 className="name" style={{ fontSize: '32px', marginBottom: '4px' }}>
          Edit Contact: {contactName}
        </h1>
        <div className="subtle">Update information, meeting context, or notes for this contact</div>
      </div>
      <ContactForm contact={data.contact} sources={data.sources} />
    </main>
  );
}

export default function EditContactPage() {
  return (
    <ProtectedRoute>
      <EditContactContent />
    </ProtectedRoute>
  );
}
