/** State the module mocks in setup.tsx read, set per test. */
type Session = { user: { id: string; name: string; email: string; image: null } } | null;

const store = globalThis as unknown as {
  __kkMocks?: {
    router: { push: jest.Mock; replace: jest.Mock; back: jest.Mock };
    params: { current: Record<string, string> };
    session: { current: Session };
  };
};

store.__kkMocks ??= {
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  params: { current: {} },
  session: { current: null },
};

export const mocks = store.__kkMocks;

export function signIn(id = "u1") {
  mocks.session.current = { user: { id, name: "Maria", email: "maria@example.test", image: null } };
}
