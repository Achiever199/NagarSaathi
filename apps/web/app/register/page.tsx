import Link from 'next/link'; import { AuthForm } from '../../components/auth-form';
export default function RegisterPage() { return <main className="min-h-screen px-6 py-16"><AuthForm mode="register" /><p className="mx-auto mt-4 max-w-md text-center text-sm"><Link className="text-brand" href="/login">Already have an account?</Link></p></main>; }
