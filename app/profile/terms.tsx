// app/profile/terms.tsx — Terms & Conditions (text: constants/legal/terms.json, synced from the backend)
import React from 'react';

import LegalDocument, { LegalDoc } from '@/components/legal/LegalDocument';
import terms from '@/constants/legal/terms.json';

export default function TermsScreen() {
  return <LegalDocument doc={terms as LegalDoc} icon="document-text-outline" />;
}
