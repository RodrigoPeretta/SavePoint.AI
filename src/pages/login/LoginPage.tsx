import { useEffect, useState, type SubmitEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import {
  readReturnError,
  returnErrorSearch,
  useGoogleSignIn,
  usePasswordSignIn,
  useSessionState,
} from '@/data/auth';
import { localPasswordLoginEnabled } from '@/data/env';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Message } from '@/ui/Message';
import { PageShell } from '@/ui/PageShell';
import { TextField } from '@/ui/TextField';

const FAILED_TEXT = 'Não foi possível entrar. Tente de novo.';

/**
 * Entry screen `/entrar` (F01 S8–S10, S13): "Entrar com Google", the message of
 * the way back from the OAuth provider or of an expired session, and the local
 * e-mail and password form when VITE_LOCAL_PASSWORD_LOGIN is on.
 */
export function LoginPage(): React.JSX.Element {
  const location = useLocation();
  const navigate = useNavigate();
  const session = useSessionState();
  const google = useGoogleSignIn();
  // Read once: the error parameters are taken out of the URL right after.
  const [returnError] = useState(() =>
    readReturnError(location.search, location.hash),
  );
  const hasErrorParams =
    returnErrorSearch(location.search) !== '' ||
    readReturnError('', location.hash) !== null;

  useEffect(() => {
    if (hasErrorParams) {
      void navigate(
        { pathname: location.pathname, search: '', hash: '' },
        { replace: true },
      );
    }
  }, [hasErrorParams, location.pathname, navigate]);

  return (
    <PageShell title="SavePoint">
      {returnError === 'not-authorized' ? (
        <Message tone="error">Acesso não autorizado</Message>
      ) : null}
      {returnError === 'failed' || google.isError ? (
        <Message tone="error">{FAILED_TEXT}</Message>
      ) : null}
      {session.status === 'expired' && returnError === null ? (
        <Message>Sua sessão expirou. Entre de novo.</Message>
      ) : null}
      <Card>
        <p className="text-sm text-text-muted">
          Entre com a sua conta Google para continuar.
        </p>
        <Button
          className="w-full"
          disabled={google.isPending}
          onClick={() => {
            google.mutate();
          }}
        >
          Entrar com Google
        </Button>
      </Card>
      {localPasswordLoginEnabled() ? <LocalPasswordForm /> : null}
    </PageShell>
  );
}

/** E-mail and password form, local environment only (login-acesso/TD-02). */
function LocalPasswordForm(): React.JSX.Element {
  const signIn = usePasswordSignIn();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    signIn.mutate({ email, password });
  };

  return (
    <Card title="Acesso local (desenvolvimento)">
      <form className="flex w-full flex-col gap-3" onSubmit={submit}>
        <TextField
          label="E-mail"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
          }}
        />
        <TextField
          label="Senha"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
          }}
        />
        {signIn.isError ? (
          <Message tone="error">
            {signIn.error.reason === 'invalid-credentials'
              ? 'E-mail ou senha incorretos.'
              : FAILED_TEXT}
          </Message>
        ) : null}
        <Button
          type="submit"
          variant="secondary"
          className="w-full"
          disabled={signIn.isPending}
        >
          Entrar com senha
        </Button>
      </form>
    </Card>
  );
}
