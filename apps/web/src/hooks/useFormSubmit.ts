import { useState } from 'react';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from '../services/api-client';

/** API errors that belong to one specific input. */
const FIELD_BY_ERROR_CODE: Record<string, string> = {
  EMAIL_ALREADY_REGISTERED: 'email',
  INVALID_CURRENT_PASSWORD: 'currentPassword',
};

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
      const field = error instanceof ApiError && FIELD_BY_ERROR_CODE[error.code];
      if (field) {
        setError(field as Path<T>, { message: (error as ApiError).message });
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
