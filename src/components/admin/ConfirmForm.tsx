'use client';

/** A server-action form that asks for confirmation first (e.g. delete). */
export default function ConfirmForm({
  action,
  message,
  children,
}: {
  action: (fd: FormData) => void | Promise<void>;
  message?: string;
  children: React.ReactNode;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (message && !confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </form>
  );
}
