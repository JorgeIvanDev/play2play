import type { Metadata } from 'next';
import { RegisterForm } from './register-form';

export const metadata: Metadata = { title: 'Register your club' };

export default function Page() {
  return <RegisterForm />;
}
