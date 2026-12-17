import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Netplay } from '@/pages/Netplay';
import type { RelaySession } from '@/types';
import { abrir } from '@/test/tela';
import { chamadas, invokeFalso, rust, ultima, umJogo, umaConfig, umaPagina, umaResposta } from '@/test/rust';

const jogos = [umJogo({ id: 'mario', name: 'Super Mario World' }), umJogo({ id: 'kart', name: 'Super Mario Kart' })];

function umaSala(extra: Partial<RelaySession> = {}): RelaySession {
  return {
    id: 's1', code: 'ABCD234', game_id: 'mario', host_id: 'p1', max_players: 2, status: 'waiting',
    created_at: '2026-12-13T12:00:00Z', relay_url: '',
    players: [{ id: 'p1', name: 'Rafa', is_host: true, connected: true, latency_ms: 0 }],
    ...extra,
  };
}

function base(extra: Record<string, unknown> = {}) {
  return { get_games: umaPagina(jogos), get_settings: umaResposta(), get_relay_session: null, ...extra };
}

function abrirNetplay() {
  return abrir(<Netplay />, { em: '/netplay', rota: '/netplay' });
}

async function escolherJogo(nome: string) {
  await waitFor(() => expect(screen.getByRole('option', { name: new RegExp(nome) })).toBeInTheDocument());
  await userEvent.selectOptions(screen.getByDisplayValue('Selecione um jogo...'), screen.getByRole('option', { name: new RegExp(nome) }));
}

describe('Netplay', () => {
  it('carrega até 500 jogos, a configuração e a sala que já estava aberta', async () => {
    rust(base());
    abrirNetplay();

    await waitFor(() => expect(ultima('get_games')).toMatchObject({ page_size: 500 }));
    expect(chamadas('get_settings')).toHaveLength(1);
    expect(chamadas('get_relay_session')).toHaveLength(1);
  });

  it('"Criar sessão" fica desligado até escolher o jogo', async () => {
    rust(base());
    abrirNetplay();
    expect(screen.getByRole('button', { name: /Criar sessão/ })).toBeDisabled();

    await escolherJogo('Super Mario World');

    expect(screen.getByRole('button', { name: /Criar sessão/ })).toBeEnabled();
  });

  it('cria a sala com o jogo e o número de jogadores e mostra o código', async () => {
    rust(base({ create_relay_session: umaSala({ max_players: 3 }) }));
    abrirNetplay();

    await escolherJogo('Super Mario World');
    await userEvent.selectOptions(screen.getByDisplayValue('2 jogadores'), '3');
    await userEvent.click(screen.getByRole('button', { name: /Criar sessão/ }));

    expect(await screen.findByText('Sessão criada! Código: ABCD234')).toBeInTheDocument();
    expect(ultima('create_relay_session')).toEqual({ request: { game_id: 'mario', max_players: 3 } });
    expect(screen.getByText('Sessão Ativa')).toBeInTheDocument();
    expect(screen.getByText('1/3')).toBeInTheDocument();
  });

  it('erro ao criar a sala aparece num aviso', async () => {
    rust(base({ create_relay_session: () => { throw 'porta 55435 ocupada'; } }));
    abrirNetplay();

    await escolherJogo('Super Mario World');
    await userEvent.click(screen.getByRole('button', { name: /Criar sessão/ }));

    expect(await screen.findByText('Erro ao criar sessão')).toBeInTheDocument();
    expect(screen.getByText('porta 55435 ocupada')).toBeInTheDocument();
  });

  it('o código digitado vira maiúsculas e para em 7 letras', async () => {
    rust(base());
    abrirNetplay();
    await userEvent.click(screen.getByRole('tab', { name: /Entrar/ }));

    const codigo = screen.getByPlaceholderText('ABCD234');
    await userEvent.type(codigo, 'abcd2345');

    expect(codigo).toHaveValue('ABCD234');
  });

  it('o nome do jogador vem da configuração', async () => {
    rust(base());
    abrirNetplay();
    await userEvent.click(screen.getByRole('tab', { name: /Entrar/ }));

    await waitFor(() => expect(screen.getByPlaceholderText('Player1')).toHaveValue('Rafa'));
  });

  it('entra na sala com o código e o jogo, sem regravar o nome que não mudou', async () => {
    rust(base({ join_relay_session: umaSala({ host_id: 'outro' }), update_settings: null }));
    abrirNetplay();
    await userEvent.click(screen.getByRole('tab', { name: /Entrar/ }));
    await waitFor(() => expect(screen.getByPlaceholderText('Player1')).toHaveValue('Rafa'));

    await userEvent.type(screen.getByPlaceholderText('ABCD234'), 'abcd234');
    await escolherJogo('Super Mario World');
    await userEvent.click(screen.getByRole('button', { name: /Entrar na sessão/ }));

    expect(await screen.findByText('Entrou na sessão!')).toBeInTheDocument();
    expect(ultima('join_relay_session')).toEqual({ request: { session_code: 'ABCD234', game_id: 'mario' } });
    expect(chamadas('update_settings')).toHaveLength(0);
  });

  it('nome trocado é gravado na configuração antes de entrar', async () => {
    rust(base({ join_relay_session: umaSala(), update_settings: null }));
    abrirNetplay();
    await userEvent.click(screen.getByRole('tab', { name: /Entrar/ }));
    const nome = screen.getByPlaceholderText('Player1');
    await waitFor(() => expect(nome).toHaveValue('Rafa'));

    await userEvent.clear(nome);
    await userEvent.type(nome, 'Bia');
    await userEvent.type(screen.getByPlaceholderText('ABCD234'), 'ABCD234');
    await escolherJogo('Super Mario Kart');
    await userEvent.click(screen.getByRole('button', { name: /Entrar na sessão/ }));

    await screen.findByText('Entrou na sessão!');
    const esperado = umaConfig();
    esperado.network.player_name = 'Bia';
    expect(ultima('update_settings')).toEqual({ request: { config: esperado } });
    const ordem = invokeFalso.mock.calls.map(([c]) => c);
    expect(ordem.indexOf('update_settings')).toBeLessThan(ordem.indexOf('join_relay_session'));
  });

  it('sem código, jogo e nome, "Entrar na sessão" fica desligado', async () => {
    rust(base());
    abrirNetplay();
    await userEvent.click(screen.getByRole('tab', { name: /Entrar/ }));
    expect(screen.getByRole('button', { name: /Entrar na sessão/ })).toBeDisabled();
  });

  it('sala que já estava aberta aparece na aba Sessões, com o nome do jogo', async () => {
    rust(base({ get_relay_session: umaSala() }));
    abrirNetplay();
    await waitFor(() => expect(chamadas('get_relay_session')).toHaveLength(1));

    await userEvent.click(screen.getByRole('tab', { name: /Sessões/ }));

    expect(await screen.findByText('ABCD234')).toBeInTheDocument();
    expect(screen.getByText('Super Mario World')).toBeInTheDocument();
    expect(screen.getByText('Na rede local')).toBeInTheDocument();
  });

  it('latência que não foi medida (0) aparece como "—", e não como "0ms"', async () => {
    rust(base({ get_relay_session: umaSala() }));
    abrirNetplay();
    await waitFor(() => expect(chamadas('get_relay_session')).toHaveLength(1));

    await userEvent.click(screen.getByRole('tab', { name: /Sessões/ }));

    expect(await screen.findByText('Você nesta sala')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('0ms')).not.toBeInTheDocument();
  });

  it('"Copiar código" copia pelo Rust e avisa', async () => {
    rust(base({ get_relay_session: umaSala(), copy_to_clipboard: null }));
    abrirNetplay();
    await waitFor(() => expect(chamadas('get_relay_session')).toHaveLength(1));
    await userEvent.click(screen.getByRole('tab', { name: /Sessões/ }));

    await userEvent.click(await screen.findByRole('button', { name: 'Copiar código' }));

    expect(await screen.findByText('Código copiado!')).toBeInTheDocument();
    expect(ultima('copy_to_clipboard')).toEqual({ text: 'ABCD234' });
    expect(screen.getByRole('button', { name: 'Copiado!' })).toBeInTheDocument();
  });

  it('"Sair" fecha a sala e volta a "Nenhuma sessão ativa"', async () => {
    rust(base({ get_relay_session: umaSala(), leave_relay_session: null }));
    abrirNetplay();
    await waitFor(() => expect(chamadas('get_relay_session')).toHaveLength(1));
    await userEvent.click(screen.getByRole('tab', { name: /Sessões/ }));

    await userEvent.click(await screen.findByRole('button', { name: /Sair/ }));

    expect(await screen.findByText('Saiu da sessão')).toBeInTheDocument();
    expect(screen.getByText('Nenhuma sessão ativa')).toBeInTheDocument();
  });

  it('sem sala, a aba Sessões leva para Hospedar e para Entrar', async () => {
    rust(base());
    abrirNetplay();
    await userEvent.click(screen.getByRole('tab', { name: /Sessões/ }));
    expect(screen.getByText('Nenhuma sessão ativa')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Entrar na sessão/ }));

    expect(screen.getByPlaceholderText('ABCD234')).toBeInTheDocument();
  });
});
