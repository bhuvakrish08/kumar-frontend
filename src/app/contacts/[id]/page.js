'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';

export default function ContactDetailPage() {
  const params = useParams();
  const router = useRouter();

  useEffect(() => {
    if (params?.id) {
      router.replace(`/dashboard?contactId=${params.id}`);
    }
  }, [params?.id, router]);

  return (
    <div className="h-screen w-screen flex items-center justify-center bg-slate-100">
      <div className="flex flex-col items-center space-y-2">
        <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg animate-pulse">
          D
        </div>
        <span className="text-xs font-semibold text-slate-500">Opening relationship conversation...</span>
      </div>
    </div>
  );
}
