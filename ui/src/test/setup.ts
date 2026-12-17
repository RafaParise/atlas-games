// Preparação comum a todos os testes da tela.
// O Rust não roda aqui: o `invoke` do Tauri vira um falso, e cada teste diz o que o "Rust" responde (ver rust.ts).
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

import { useStore } from '@/stores/useStore';
import { useToast } from '@/components/ui/Toaster';

// O estado da loja logo depois de criada: cada teste começa dele, sem herdar nada do anterior.
const lojaInicial = useStore.getState();

beforeEach(() => {
  localStorage.clear();
  useStore.setState(lojaInicial, true);
});

afterEach(() => {
  cleanup();
  // Os avisos ficam num estado de toda a tela: limpa para o próximo teste não ver os do anterior.
  const { result, unmount } = renderHook(() => useToast());
  act(() => result.current.toasts.forEach(t => result.current.removeToast(t.id)));
  unmount();
});
