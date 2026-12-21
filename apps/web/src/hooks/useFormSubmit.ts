import { useState } from 'react';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from '../services/api-client';

/**
 * Wraps a form submission: field-level errors from the API are attached to their inputs,
 * anything else is exposed as a form-level message.
 */
export function useFormSubmit<T extends FieldValues>(
  action: (values: T) => Promise<void>,
  setError: UseFormSetError<T>,
) {
  const [formError, setFormError] = useState<string | null>(null);

  const onSubmit = async (values: T) => {
    setFormError(null);
    try {
      await action(values);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EMAIL_ALREADY_REGISTERED') {
        setError('email' as Path<T>, { message: error.message });
      } else if (error instanceof ApiError && error.details.length > 0) {
        for (const { path, message } of error.details) {
          setError(path.split('.')[0] as Path<T>, { message });
        }
      } else {
        setFormError(error instanceof Error ? error.message : 'Something went wrong.');
      }
    }
  };

  return { formError, onSubmit };
}
