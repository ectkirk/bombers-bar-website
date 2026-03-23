'use client';

import { useId } from 'react';

interface PortaledModalFormBindings {
  formId: string;
  formProps: {
    id: string;
  };
  submitButtonProps: {
    type: 'submit';
    form: string;
  };
}

export function usePortaledModalForm(prefix = 'modal-form'): PortaledModalFormBindings {
  const reactId = useId();
  const sanitizedId = reactId.replace(/:/g, '');
  const formId = `${prefix}-${sanitizedId}`;

  return {
    formId,
    formProps: { id: formId },
    submitButtonProps: { type: 'submit', form: formId },
  };
}
