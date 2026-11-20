// app/profile/privacy-policy.tsx — Privacy Policy (text: constants/legal/privacy.json, synced from the backend)
import React from 'react';

import LegalDocument, { LegalDoc } from '@/components/legal/LegalDocument';
import privacy from '@/constants/legal/privacy.json';

export default function PrivacyPolicyScreen() {
  return <LegalDocument doc={privacy as LegalDoc} icon="shield-checkmark-outline" />;
}
