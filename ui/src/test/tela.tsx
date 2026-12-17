// Abre uma página como na janela: com as rotas e os avisos (Toaster), para o teste ver o que a pessoa vê.
import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from '@/components/ui/Toaster';

export function abrir(pagina: ReactElement, { em = '/', rota = '/' }: { em?: string; rota?: string } = {}) {
  return render(
    <MemoryRouter initialEntries={[em]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path={rota} element={pagina} />
        {/* Destinos dos links e do "voltar": basta saber que a tela foi para lá. */}
        {rota !== '/library' && <Route path="/library" element={<p>tela da biblioteca</p>} />}
        {rota !== '/settings' && <Route path="/settings" element={<p>tela de configurações</p>} />}
      </Routes>
      <Toaster />
    </MemoryRouter>,
  );
}
