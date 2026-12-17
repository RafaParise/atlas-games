import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GameDetail } from '@/pages/GameDetail';
import { useStore } from '@/stores/useStore';
import { abrir } from '@/test/tela';
import { chamadas, rust, ultima, umJogo, unsDetalhes } from '@/test/rust';

const numeros = { games: 1, favorites: 0, played: 0, platforms: 1 };

function abrirJogo(id = 'jogo-1') {
  return abrir(<GameDetail />, { em: `/game/${id}`, rota: '/game/:id' });
}

describe('Detalhe do jogo', () => {
  it('pede os detalhes do jogo do endereço e mostra nome e descrição', async () => {
    rust({ get_game_details: unsDetalhes({ game: umJogo({ description: 'Mario salva a princesa.' }) }) });
    abrirJogo();

    expect(await screen.findByRole('heading', { name: 'Super Mario World', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Mario salva a princesa.')).toBeInTheDocument();
    expect(ultima('get_game_details')).toEqual({ game_id: 'jogo-1' });
  });

  it('sem descrição, diz que não há', async () => {
    rust({ get_game_details: unsDetalhes() });
    abrirJogo();
    expect(await screen.findByText('Nenhuma descrição disponível.')).toBeInTheDocument();
  });

  it('mostra o tempo jogado em horas e minutos', async () => {
    rust({ get_game_details: unsDetalhes({ game: umJogo({ total_playtime: 3 * 3600 + 25 * 60, play_count: 4 }) }) });
    abrirJogo();
    expect(await screen.findByText('3h 25m')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
  });

  it('"Jogar" abre em janela e "Tela cheia" abre em tela cheia', async () => {
    rust({ get_game_details: unsDetalhes(), launch_game: null });
    abrirJogo();
    await screen.findByRole('heading', { name: 'Super Mario World', level: 1 });

    await userEvent.click(screen.getByRole('button', { name: 'Jogar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tela cheia' }));

    expect(chamadas('launch_game')).toEqual([
      { request: { game_id: 'jogo-1', fullscreen: false } },
      { request: { game_id: 'jogo-1', fullscreen: true } },
    ]);
  });

  it('se o jogo não abre, mostra o erro do Rust', async () => {
    rust({ get_game_details: unsDetalhes(), launch_game: () => { throw 'nenhum core para snes'; } });
    abrirJogo();
    await screen.findByRole('heading', { name: 'Super Mario World', level: 1 });

    await userEvent.click(screen.getByRole('button', { name: 'Jogar' }));

    expect(await screen.findByText('Erro ao iniciar')).toBeInTheDocument();
    expect(screen.getByText('nenhum core para snes')).toBeInTheDocument();
  });

  it('"Favoritar" grava no banco e o botão vira "Favorito"', async () => {
    rust({ get_game_details: unsDetalhes(), toggle_favorite: true, get_library_numbers: numeros });
    abrirJogo();
    await screen.findByRole('heading', { name: 'Super Mario World', level: 1 });

    await userEvent.click(screen.getByRole('button', { name: 'Favoritar' }));

    expect(await screen.findByText('Adicionado aos favoritos')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Favorito' })).toBeInTheDocument();
    expect(ultima('toggle_favorite')).toEqual({ game_id: 'jogo-1' });
  });

  it('a aba Configurações salva core, tela cheia e shader do jogo', async () => {
    rust({ get_game_details: unsDetalhes(), set_game_settings: null });
    abrirJogo();
    await screen.findByRole('heading', { name: 'Super Mario World', level: 1 });

    await userEvent.click(screen.getByRole('tab', { name: /Configurações/ }));
    await userEvent.selectOptions(screen.getByDisplayValue(/Padrão do console/), 'bsnes');
    await userEvent.selectOptions(screen.getByDisplayValue('Tela cheia: padrão do console'), 'false');
    await userEvent.selectOptions(screen.getByDisplayValue(/Shader: automático/), 'crt-leve');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar configurações' }));

    expect(await screen.findByText('Configurações do jogo salvas')).toBeInTheDocument();
    expect(ultima('set_game_settings')).toEqual({
      game_id: 'jogo-1',
      settings: { core: 'bsnes', fullscreen: false, shader: 'crt-leve' },
    });
  });

  it('a aba BIOS diz o que falta, o que está errado e o que está ok', async () => {
    rust({
      get_game_details: unsDetalhes({
        game: umJogo({ platform: 'psx' }),
        bios: [
          { nome: 'BIOS americana', arquivo: 'scph5501.bin', existe: false, md5_correto: null },
          { nome: 'BIOS europeia', arquivo: 'scph5502.bin', existe: true, md5_correto: false },
          { nome: 'BIOS japonesa', arquivo: 'scph5500.bin', existe: true, md5_correto: true },
        ],
      }),
    });
    abrirJogo();
    await screen.findByRole('heading', { name: 'Super Mario World', level: 1 });

    await userEvent.click(screen.getByRole('tab', { name: /BIOS/ }));

    expect(screen.getByText('Falta')).toBeInTheDocument();
    expect(screen.getByText('Arquivo diferente do esperado')).toBeInTheDocument();
    expect(screen.getByText('Ok')).toBeInTheDocument();
    expect(screen.getByText('system/scph5501.bin')).toBeInTheDocument();
  });

  it('console sem BIOS diz que não precisa', async () => {
    rust({ get_game_details: unsDetalhes() });
    abrirJogo();
    await screen.findByRole('heading', { name: 'Super Mario World', level: 1 });

    await userEvent.click(screen.getByRole('tab', { name: /BIOS/ }));

    expect(screen.getByText('Este console não precisa de BIOS.')).toBeInTheDocument();
  });

  it('sem core instalado, manda baixar em Configurações', async () => {
    rust({ get_game_details: unsDetalhes({ available_cores: [] }) });
    abrirJogo();
    expect(await screen.findByText(/Nenhum core instalado para este console/)).toBeInTheDocument();
  });

  it('jogo que não existe volta para a biblioteca', async () => {
    rust({ get_game_details: () => { throw 'jogo não encontrado'; } });
    abrirJogo('nao-existe');
    expect(await screen.findByText('tela da biblioteca')).toBeInTheDocument();
  });

  it('se os detalhes falham mas o jogo está na lista, continua na tela com o que tem', async () => {
    useStore.setState({ games: [umJogo()] });
    rust({ get_game_details: () => { throw 'banco ocupado'; } });
    abrirJogo();

    expect(await screen.findByText('Erro ao carregar')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Super Mario World', level: 1 })).toBeInTheDocument());
  });
});
