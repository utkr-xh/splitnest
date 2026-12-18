import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useCreateGroup, useJoinGroup } from '../hooks/queries';
import { applyServerErrors } from '../utils/forms';
import { Button, Input, Modal } from './ui';

const EMOJIS = ['🏠', '✈️', '🍕', '🎉', '💼', '🏖️', '🚗', '👥'];

const createSchema = z.object({
  name: z.string().trim().min(2, 'Group name must be at least 2 characters').max(60),
  emoji: z.string(),
});

export function CreateGroupModal({ open, onClose }) {
  const navigate = useNavigate();
  const createGroup = useCreateGroup();
  const {
    register,
    handleSubmit,
    setError,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(createSchema), defaultValues: { name: '', emoji: '🏠' } });
  const selectedEmoji = watch('emoji');

  const close = () => {
    reset();
    onClose();
  };

  const onSubmit = (values) =>
    createGroup.mutate(values, {
      onSuccess: (group) => {
        toast.success(`Created ${group.name}. Share code ${group.joinCode} with your friends.`);
        close();
        navigate(`/groups/${group._id}`);
      },
      onError: (error) => applyServerErrors(error, setError) || toast.error(error.message),
    });

  return (
    <Modal open={open} onClose={close} title="New group">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input label="Group name" placeholder="Flat 204" autoFocus {...register('name')} error={errors.name?.message} />
        <div>
          <p className="mb-1 text-xs font-semibold text-slate-600">Icon</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Group icon">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                role="radio"
                aria-checked={selectedEmoji === emoji}
                onClick={() => setValue('emoji', emoji)}
                className={`h-10 w-10 rounded-lg border text-xl ${selectedEmoji === emoji ? 'border-brand-500 bg-brand-50' : 'border-slate-200'}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
        <Button type="submit" className="w-full" loading={createGroup.isPending}>
          Create group
        </Button>
      </form>
    </Modal>
  );
}

const joinSchema = z.object({
  joinCode: z
    .string()
    .trim()
    .length(6, 'Join codes are 6 characters')
    .transform((code) => code.toUpperCase()),
});

export function JoinGroupModal({ open, onClose }) {
  const navigate = useNavigate();
  const joinGroup = useJoinGroup();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(joinSchema) });

  const close = () => {
    reset();
    onClose();
  };

  const onSubmit = ({ joinCode }) =>
    joinGroup.mutate(joinCode, {
      onSuccess: (group) => {
        toast.success(`You joined ${group.name}`);
        close();
        navigate(`/groups/${group._id}`);
      },
      onError: (error) => setError('joinCode', { type: 'server', message: error.message }),
    });

  return (
    <Modal open={open} onClose={close} title="Join a group">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="Join code"
          placeholder="K7Q2MX"
          autoFocus
          maxLength={6}
          className="[&_input]:font-mono [&_input]:uppercase [&_input]:tracking-widest"
          {...register('joinCode')}
          error={errors.joinCode?.message}
          hint="Ask a member for the 6-character code shown on the group page."
        />
        <Button type="submit" className="w-full" loading={joinGroup.isPending}>
          Join group
        </Button>
      </form>
    </Modal>
  );
}
