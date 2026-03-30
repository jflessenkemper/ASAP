import React from 'react';
import ClientDashboard from '../components/ClientDashboard';
import { AuthProvider } from '../contexts/AuthContext';

export default function GuestScreen() {
  return (
    <AuthProvider>
      <ClientDashboard />
    </AuthProvider>
  );
}
