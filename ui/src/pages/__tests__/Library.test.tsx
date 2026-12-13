import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Library } from '@/pages/Library';
import { abrir } from '@/test/tela';
import { chamadas, rust, ultima, umJogo, umaPagina } from '@/test/rust';

const doisJogos = [
  umJogo({ id: 'a', name: 'Super Mario World' }),
  umJogo({ id: 'b', name: 'Crash Bandicoot', platform: 'psx' }),
];

function abrirBiblioteca(em = '/library') {
  return abrir(<Library />, { em, rota: em.startsWith('/library/') ? '/library/:platformId' : '/library' });
}

describe('Biblioteca', () => {
  it('lista os jogos que o Rust devolve e conta o total', async () => {
    rust({ get_games: umaPagina(doisJogos) });
    abrirBiblioteca();

    expect(await screen.findByText('Super Mario World')).toBeInTheDocument();
    expect(screen.getByText('Crash Bandicoot')).toBeInTheDocument();
    expect(screen.getByText('2 jogo(s) na biblioteca')).toBeInTheDocument();
  });

  it('pelo endereço /library/snes, filtra pelo console e mostra o nome dele', async () => {
    rust({ get_games: umaPagina([doisJogos[0]]) });
    abrirBiblioteca('/library/snes');

    expect(await screen.findByRole('heading', { name: /Super Nintendo Entertainment System/ })).toBeInTheDocument();
    expect(screen.getByText('1 jogo(s) para SNES')).toBeInTheDocument();
    expect(ultima('get_games')).toMatchObject({ platform: 'snes', page: 1, page_size: 50 });
  });

  it('a busca vai ao Rust junto com a página 1', async () => {
    rust({ get_games: umaPagina(doisJogos) });
    abrirBiblioteca();
    await screen.findByText('Super Mario World');

    await userEvent.type(screen.getByPlaceholderText('Buscar jogos...'), 'mario');

    await waitFor(() => expect(ultima('get_games')).toMatchObject({ search: 'mario', page: 1 }));
  });

  it('a ordem escolhida nos filtros vai ao Rust (não é feita só na tela)', async () => {
    rust({ get_games: umaPagina(doisJogos) });
    abrirBiblioteca();
    await screen.findByText('Super Mario World');

    await userEvent.click(screen.getByRole('button', { name: /Filtros/ }));
    await userEvent.selectOptions(screen.getByDisplayValue('Nome'), 'playtime');

    await waitFor(() => expect(ultima('get_games')).toMatchObject({ sort_by: 'playtime', sort_order: 'asc' }));
  });

  it('"Só favoritos" pede ao Rust só os favoritos', async () => {
    rust({ get_games: umaPagina(doisJogos) });
    abrirBiblioteca();
    await screen.findByText('Super Mario World');

    await userEvent.click(screen.getByRole('button', { name: /Filtros/ }));
    await userEvent.click(screen.getByLabelText('Só favoritos'));

    await waitFor(() => expect(ultima('get_games')).toMatchObject({ favorite_only: true, page: 1 }));
  });

  it('com a biblioteca vazia, oferece adicionar uma pasta', async () => {
    rust({ get_games: umaPagina([]) });
    abrirBiblioteca();

    expect(await screen.findByText('Biblioteca vazia')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Adicionar pasta de jogos/ })).toBeInTheDocument();
  });

  it('busca sem resultado diz "Nenhum jogo encontrado" e não oferece pasta', async () => {
    rust({ get_games: umaPagina([]) });
    abrirBiblioteca('/library?search=zzz');

    expect(await screen.findByText('Nenhum jogo encontrado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Adicionar pasta de jogos/ })).not.toBeInTheDocument();
  });

  it('se o Rust falha, mostra o erro e "Tentar novamente" pede de novo', async () => {
    let vezes = 0;
    rust({ get_games: () => { vezes++; if (vezes === 1) throw 'banco ocupado'; return umaPagina(doisJogos); } });
    abrirBiblioteca();

    expect(await screen.findByText('banco ocupado')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Tentar novamente/ }));

    expect(await screen.findByText('Super Mario World')).toBeInTheDocument();
  });

  it('"Escanear" atualiza a biblioteca e avisa quantos jogos achou', async () => {
    rust({ get_games: umaPagina(doisJogos), scan_games: 3, get_library_numbers: { games: 3, favorites: 0, played: 0, platforms: 2 } });
    abrirBiblioteca();
    await screen.findByText('Super Mario World');
    const antes = chamadas('get_games').length;

    await userEvent.click(screen.getByRole('button', { name: /^Escanear$/ }));

    expect(await screen.findByText('Biblioteca atualizada')).toBeInTheDocument();
    expect(screen.getByText('3 jogo(s) encontrado(s).')).toBeInTheDocument();
    expect(ultima('scan_games')).toEqual({ request: { paths: [] } });
    expect(chamadas('get_games').length).toBeGreaterThan(antes);
  });

  it('erro no escaneamento aparece num aviso', async () => {
    rust({ get_games: umaPagina(doisJogos), scan_games: () => { throw 'pasta sumiu'; } });
    abrirBiblioteca();
    await screen.findByText('Super Mario World');

    await userEvent.click(screen.getByRole('button', { name: /^Escanear$/ }));

    expect(await screen.findByText('Erro ao escanear')).toBeInTheDocument();
    expect(screen.getByText('pasta sumiu')).toBeInTheDocument();
  });

  it('"Adicionar pasta" grava cada pasta escolhida', async () => {
    rust({
      get_games: umaPagina(doisJogos),
      pick_folder: ['/jogos/nes', '/jogos/gba'],
      add_game_path: null,
      get_library_numbers: { games: 2, favorites: 0, played: 0, platforms: 2 },
    });
    abrirBiblioteca();
    await screen.findByText('Super Mario World');

    await userEvent.click(screen.getByRole('button', { name: /^Adicionar pasta$/ }));

    expect(await screen.findByText('2 pasta(s) adicionada(s)')).toBeInTheDocument();
    expect(chamadas('add_game_path')).toEqual([{ path: '/jogos/nes' }, { path: '/jogos/gba' }]);
  });

  it('cancelar a escolha de pasta não grava nada', async () => {
    rust({ get_games: umaPagina(doisJogos), pick_folder: [], add_game_path: null });
    abrirBiblioteca();
    await screen.findByText('Super Mario World');

    await userEvent.click(screen.getByRole('button', { name: /^Adicionar pasta$/ }));

    await waitFor(() => expect(chamadas('pick_folder')).toHaveLength(1));
    expect(chamadas('add_game_path')).toHaveLength(0);
  });

  it('com mais de 50 jogos, pagina e "Próxima" pede a página 2', async () => {
    rust({ get_games: (args: Record<string, unknown> | undefined) => umaPagina(doisJogos, { total: 120, page: (args?.page as number) ?? 1 }) });
    abrirBiblioteca();

    expect(await screen.findByText('Página 1 de 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Próxima' }));

    expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument();
    expect(ultima('get_games')).toMatchObject({ page: 2 });
  });

  it('o modo lista mostra os mesmos jogos', async () => {
    rust({ get_games: umaPagina(doisJogos) });
    abrirBiblioteca();
    await screen.findByText('Super Mario World');

    await userEvent.click(screen.getByRole('button', { name: 'Visualização em lista' }));

    expect(screen.getByRole('button', { name: 'Visualização em lista' })).toHaveAttribute('aria-pressed', 'true');
    const lista = screen.getByRole('list', { name: 'Lista de jogos' });
    expect(within(lista).getByText('Crash Bandicoot')).toBeInTheDocument();
  });
});
