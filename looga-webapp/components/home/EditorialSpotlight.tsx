'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import type { EditorialCandidate } from '@/lib/experience/spotlight';

// Only render a validated candidate. An unavailable asset leaves no empty panel.
export function EditorialSpotlight({candidate}:{candidate:EditorialCandidate}) {
  const [unavailable,setUnavailable]=useState('');
  if(unavailable===candidate.image)return null;
  return <Link className="mb-6 grid items-center gap-4 rounded-2xl bg-[var(--ux-night)] p-4 text-white md:grid-cols-2" href={candidate.href}>
    <Image width={800} height={500} className="h-auto max-h-80 w-full object-contain" alt="" src={candidate.image} onError={()=>setUnavailable(candidate.image)} />
    <h2>{candidate.title}</h2>
  </Link>;
}
