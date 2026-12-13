import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { Home } from '@/pages/Home';
import { abrir } from '@/test/tela';
import { rust, ultima, umJogo, umaPagina } from '@/test/rust';

const numeros = { games: 42, favorites: 3, played: 7, platforms: 5 };

describe('Página inicial', () => {
  it('mostra os números da biblioteca inteira, contados no Rust', async () => {
    rust({ get_games: umaPagina([]), get_recent_games: [], get_library_numbers: numeros });
    abrir(<Home />);

    expect(await screen.findByText('42')).toBeInTheDocument();
    expect(screen.getByText('Jogos na biblioteca')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('pede só 8 jogos para a vitrine e 10 recentes', async () => {
    rust({ get_games: umaPagina([]), get_recent_games: [], get_library_numbers: numeros });
    abrir(<Home />);

    await screen.findByText('42');
    expect(ultima('get_games')).toMatchObject({ page_size: 8 });
    expect(ultima('get_recent_games')).toEqual({ limit: 10 });
  });

  it('em "Continue Jogando" mostra os jogados por último', async () => {
    rust({
      get_games: umaPagina([umJogo({ id: 'outro', name: 'Jogo da vitrine' })]),
      get_recent_games: [umJogo({ id: 'r1', name: 'Chrono Trigger' })],
      get_library_numbers: numeros,
    });
    abrir(<Home />);

    expect(await screen.findByText('Continue Jogando')).toBeInTheDocument();
    expect(await screen.findByText('Chrono Trigger')).toBeInTheDocument();
    expect(screen.queryByText('Jogo da vitrine')).not.toBeInTheDocument();
  });

  it('sem nada jogado ainda, "Continue Jogando" mostra a vitrine', async () => {
    rust({
      get_games: umaPagina([umJogo({ name: 'Super Mario World' })]),
      get_recent_games: [],
      get_library_numbers: numeros,
    });
    abrir(<Home />);

    expect(await screen.findByText('Super Mario World')).toBeInTheDocument();
  });

  it('se os números não chegam, mostra zero em vez de quebrar', async () => {
    rust({ get_games: umaPagina([]), get_recent_games: [], get_library_numbers: () => { throw new Error('sem banco'); } });
    abrir(<Home />);

    expect(await screen.findByText('Por que o Atlas Games?')).toBeInTheDocument();
    expect(screen.getAllByText('0')).toHaveLength(4);
  });

  it('cada console da lista leva à biblioteca filtrada por ele', async () => {
    rust({ get_games: umaPagina([]), get_recent_games: [], get_library_numbers: numeros });
    abrir(<Home />);

    const snes = await screen.findByText('Super Nintendo Entertainment System');
    expect(snes.closest('a')).toHaveAttribute('href', '/library/snes');
  });

  // Achado: o cartão "Nenhum jogo encontrado" (Home.tsx:111-121) fica dentro de uma seção que só aparece
  // quando já há jogos (linha 93). Com a biblioteca vazia, o convite para configurar as pastas nunca aparece.
  // `it.fails` passa enquanto o defeito existir; quando for corrigido, troque por `it`.
  it.fails('com a biblioteca vazia, convida a configurar as pastas', async () => {
    rust({ get_games: umaPagina([]), get_recent_games: [], get_library_numbers: { ...numeros, games: 0 } });
    abrir(<Home />);

    expect(await screen.findByText('Nenhum jogo encontrado', {}, { timeout: 300 })).toBeInTheDocument();
  });
});
