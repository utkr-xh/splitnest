import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button, Card, Input } from '../components/ui';
import { applyServerErrors } from '../utils/forms';

// Same rules as the server's zod schemas, so users see errors before a round trip.
const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});
const registerSchema = loginSchema.extend({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
});

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { login, register: registerUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(isRegister ? registerSchema : loginSchema) });

  const onSubmit = async (values) => {
    setFormError('');
    try {
      await (isRegister ? registerUser(values) : login(values));
      navigate(location.state?.from || '/', { replace: true });
    } catch (error) {
      if (!applyServerErrors(error, setError)) setFormError(error.message);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-brand-100 via-slate-50 to-white px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="text-4xl" aria-hidden="true">
            💸
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-brand-700">SplitNest</h1>
          <p className="text-sm text-slate-500">Split bills. Not friendships.</p>
        </div>
        <Card className="p-6">
          <h2 className="mb-4 text-lg font-bold">{isRegister ? 'Create your account' : 'Welcome back'}</h2>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
            {isRegister && <Input label="Name" autoComplete="name" {...register('name')} error={errors.name?.message} />}
            <Input label="Email" type="email" autoComplete="email" {...register('email')} error={errors.email?.message} />
            <Input
              label="Password"
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              {...register('password')}
              error={errors.password?.message}
              hint={isRegister ? 'At least 8 characters' : undefined}
            />
            {formError && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {formError}
              </p>
            )}
            <Button type="submit" className="w-full" loading={isSubmitting}>
              {isRegister ? 'Create account' : 'Log in'}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-slate-500">
            {isRegister ? 'Already have an account? ' : 'New here? '}
            <Link to={isRegister ? '/login' : '/register'} className="font-semibold text-brand-700 hover:underline">
              {isRegister ? 'Log in' : 'Create an account'}
            </Link>
          </p>
        </Card>
        {!isRegister && (
          <p className="mt-4 text-center text-xs text-slate-500">
            Demo: <code>demo@splitnest.app</code> / <code>demo1234</code>
          </p>
        )}
      </div>
    </div>
  );
}
