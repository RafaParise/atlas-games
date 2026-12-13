import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Settings } from '@/pages/Settings';
import type { ConsoleInfo } from '@/types';
import { abrir } from '@/test/tela';
import { chamadas, rust, ultima, umaConfig, umaResposta } from '@/test/rust';

const snes: ConsoleInfo = { id: 'snes', nome: 'Super Nintendo', extensoes: ['sfc'], nucleos: ['snes9x', 'bsnes'], externo: null, jogadores_max: 2 };

function base(extra: Record<string, unknown> = {}) {
  return { get_settings: umaResposta(), get_consoles: [snes], get_available_cores: ['snes9x'], ...extra };
}

function abrirConfig() {
  return abrir(<Settings />, { em: '/settings', rota: '/settings' });
}

async function pronta() {
  await screen.findByRole('button', { name: /Salvar alterações/ });
}

async function irPara(secao: string) {
  await userEvent.click(screen.getByRole('button', { name: secao }));
}

// A tela monta o conteúdo da seção ativa dentro das 6 seções e esconde 5 por CSS (ver o teste "it.fails" no fim).
// Por isso as buscas olham só a seção visível.
function tela() {
  const visivel = document.querySelector('main > section.block');
  if (!visivel) throw new Error('nenhuma seção visível');
  return within(visivel as HTMLElement);
}

function linhaDo(console: string) {
  return tela().getByText(console, { selector: 'span.font-medium' }).closest('tr') as HTMLElement;
}

describe('Configurações', () => {
  it('espera a configuração do Rust antes de mostrar a tela', async () => {
    const esperando: Array<(v: unknown) => void> = [];
    rust(base({ get_settings: () => new Promise(r => { esperando.push(r); }) }));
    abrirConfig();

    await waitFor(() => expect(esperando.length).toBeGreaterThan(0));
    expect(screen.queryByRole('button', { name: /Salvar alterações/ })).not.toBeInTheDocument();
    esperando.forEach(soltar => soltar(umaResposta()));
    await pronta();
  });

  it('lista as pastas da biblioteca e remover tira só da tela até salvar', async () => {
    rust(base({ update_settings: null }));
    abrirConfig();
    await pronta();

    expect(tela().getByText('/jogos/snes')).toBeInTheDocument();
    await userEvent.click(tela().getAllByRole('button', { name: 'Remover pasta' })[0]);

    expect(tela().queryByText('/jogos/snes')).not.toBeInTheDocument();
    expect(chamadas('update_settings')).toHaveLength(0);
  });

  it('"Salvar alterações" manda a configuração inteira, com o que mudou', async () => {
    rust(base({ update_settings: null, pick_folder: ['/jogos/nes', '/jogos/snes'] }));
    abrirConfig();
    await pronta();

    await userEvent.click(tela().getByRole('button', { name: /Adicionar pasta/ }));
    await tela().findByText('/jogos/nes');
    await userEvent.click(screen.getByRole('button', { name: /Salvar alterações/ }));

    expect(await screen.findByText('Configurações salvas')).toBeInTheDocument();
    const esperado = umaConfig();
    esperado.games.library_paths = ['/jogos/snes', '/jogos/psx', '/jogos/nes'];
    expect(ultima('update_settings')).toEqual({ request: { config: esperado } });
  });

  it('erro ao salvar aparece num aviso', async () => {
    rust(base({ update_settings: () => { throw 'sem permissão na pasta'; } }));
    abrirConfig();
    await pronta();

    await userEvent.click(screen.getByRole('button', { name: /Salvar alterações/ }));

    expect(await screen.findByText('Erro ao salvar')).toBeInTheDocument();
    expect(screen.getByText('sem permissão na pasta')).toBeInTheDocument();
  });

  it('"Escanear agora" usa as pastas da tela e diz quantos jogos achou', async () => {
    rust(base({ scan_games: 12 }));
    abrirConfig();
    await pronta();

    await userEvent.click(tela().getByRole('button', { name: /Escanear agora/ }));

    expect(await screen.findByText('12 jogo(s) encontrado(s).')).toBeInTheDocument();
    expect(ultima('scan_games')).toEqual({ request: { paths: ['/jogos/snes', '/jogos/psx'] } });
  });

  it('diz se o ARENA está aberto neste computador', async () => {
    rust(base({ get_settings: umaResposta(umaConfig(), true) }));
    abrirConfig();
    await pronta();
    expect(await tela().findByText('O ARENA está aberto: a biblioteca abaixo é a dele.')).toBeInTheDocument();
  });

  it('diz que o Atlas usa as pastas quando o ARENA não está aberto', async () => {
    rust(base());
    abrirConfig();
    await pronta();
    expect(await tela().findByText(/O ARENA não está aberto agora/)).toBeInTheDocument();
  });

  it('em Emuladores, os cores vêm do catálogo do Rust e o instalado ganha ✓', async () => {
    rust(base());
    abrirConfig();
    await pronta();
    await irPara('Emuladores');

    const linha = linhaDo('SNES');
    await waitFor(() => expect(within(linha).getByRole('option', { name: 'snes9x ✓' })).toBeInTheDocument());
    expect(within(linha).getByRole('option', { name: 'bsnes' })).toBeInTheDocument();
  });

  it('"Baixar core" baixa para o console da linha e atualiza a lista de instalados', async () => {
    rust(base({ download_core: 'bsnes' }));
    abrirConfig();
    await pronta();
    await irPara('Emuladores');
    const linha = linhaDo('SNES');
    await waitFor(() => expect(within(linha).getByRole('button', { name: /Baixar core/ })).toBeEnabled());

    await userEvent.click(within(linha).getByRole('button', { name: /Baixar core/ }));

    expect(await screen.findByText('Core bsnes baixado para SNES')).toBeInTheDocument();
    expect(ultima('download_core')).toEqual({ platform: 'snes' });
    expect(chamadas('get_available_cores').length).toBe(2);
  });

  it('console sem core no catálogo não deixa baixar', async () => {
    rust(base());
    abrirConfig();
    await pronta();
    await irPara('Emuladores');

    const linha = linhaDo('PS1');
    expect(within(linha).getByRole('button', { name: /Baixar core/ })).toBeDisabled();
  });

  it('em Vídeo, o shader escolhido vai na configuração salva', async () => {
    rust(base({ update_settings: null }));
    abrirConfig();
    await pronta();
    await irPara('Vídeo & Shaders');

    await userEvent.selectOptions(tela().getByDisplayValue('Automático (pela nota do computador)'), 'crt-royale');
    await userEvent.click(screen.getByRole('button', { name: /Salvar alterações/ }));

    await screen.findByText('Configurações salvas');
    expect(ultima('update_settings')).toMatchObject({ request: { config: { hardware: { shader: 'crt-royale' } } } });
  });

  it('em Netplay, o nome e os servidores STUN colados (um por linha) vão na configuração', async () => {
    rust(base({ update_settings: null }));
    abrirConfig();
    await pronta();
    await irPara('Netplay');

    const nome = tela().getByDisplayValue('Rafa');
    await userEvent.clear(nome);
    await userEvent.type(nome, 'Bia');
    const stun = tela().getByDisplayValue('stun.l.google.com:19302');
    await userEvent.clear(stun);
    await userEvent.click(stun);
    await userEvent.paste('stun.l.google.com:19302\nstun1.l.google.com:19302');
    await userEvent.click(screen.getByRole('button', { name: /Salvar alterações/ }));

    await screen.findByText('Configurações salvas');
    expect(ultima('update_settings')).toMatchObject({
      request: { config: { network: { player_name: 'Bia', stun_servers: ['stun.l.google.com:19302', 'stun1.l.google.com:19302'] } } },
    });
  });

  it.fails('dá para DIGITAR um segundo servidor STUN (Enter no fim da lista)', async () => {
    // Achado: o onChange do campo STUN faz split('\n').filter(s => s.trim()), e o valor volta como join('\n').
    // O Enter no fim vira uma linha vazia, o filtro apaga, e o campo some com a quebra de linha:
    // quem digita "Enter + novo servidor" fica com os dois grudados numa linha só. Colar funciona (teste acima).
    rust(base({ update_settings: null }));
    abrirConfig();
    await pronta();
    await irPara('Netplay');

    await userEvent.type(tela().getByDisplayValue('stun.l.google.com:19302'), '{enter}stun1.l.google.com:19302');
    await userEvent.click(screen.getByRole('button', { name: /Salvar alterações/ }));

    await screen.findByText('Configurações salvas');
    expect(ultima('update_settings')).toMatchObject({
      request: { config: { network: { stun_servers: ['stun.l.google.com:19302', 'stun1.l.google.com:19302'] } } },
    });
  });

  it('"Testar conexão" mostra o tipo de rede, o endereço e o código da rede local', async () => {
    rust(base({ test_network: { nat: 'cone', public_address: '200.1.2.3:5000', lan_code: 'ABCD234' } }));
    abrirConfig();
    await pronta();
    await irPara('Netplay');

    await userEvent.click(tela().getByRole('button', { name: /Testar conexão/ }));

    const texto = 'Rede: cone. Endereço na internet: 200.1.2.3:5000. Código na rede local: ABCD234.';
    expect(await tela().findByText(texto, { selector: 'p.font-mono' })).toBeInTheDocument();
  });

  it('"Testar conexão" sem internet diz o que não descobriu', async () => {
    rust(base({ test_network: { nat: 'desconhecida', public_address: null, lan_code: null } }));
    abrirConfig();
    await pronta();
    await irPara('Netplay');

    await userEvent.click(tela().getByRole('button', { name: /Testar conexão/ }));

    expect(await tela().findByText(/não descoberto.*sem rede local/, { selector: 'p.font-mono' })).toBeInTheDocument();
  });

  it('"Resetar configurações" só roda depois de confirmar', async () => {
    rust(base({ reset_settings: '/dados/atlas/backups/config-1.json' }));
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    abrirConfig();
    await pronta();
    await irPara('Avançado');

    await userEvent.click(tela().getByRole('button', { name: /Resetar configurações/ }));
    expect(chamadas('reset_settings')).toHaveLength(0);

    confirmar.mockReturnValue(true);
    await userEvent.click(tela().getByRole('button', { name: /Resetar configurações/ }));

    expect(await screen.findByText('Cópia em /dados/atlas/backups/config-1.json')).toBeInTheDocument();
    expect(chamadas('reset_settings')).toHaveLength(1);
  });

  it('"Limpar banco de dados" pede confirmação e avisa onde ficou a cópia', async () => {
    rust(base({ clear_database: '/dados/atlas/backups/atlas-1.db' }));
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    abrirConfig();
    await pronta();
    await irPara('Avançado');

    await userEvent.click(tela().getByRole('button', { name: /Limpar banco de dados/ }));

    expect(await screen.findByText('Banco limpo')).toBeInTheDocument();
    expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('os jogos e saves não são tocados'));
  });

  it.fails('monta o conteúdo da seção uma vez só', async () => {
    // Achado: Settings.tsx faz sections.map e, dentro de CADA <section>, testa activeSection === '...'.
    // Resultado: o conteúdo da seção ativa existe 6 vezes na página (5 escondidas por CSS).
    // Na tela não se vê, mas são 6 cópias de cada campo e botão. Este teste passa a valer quando isso mudar.
    rust(base());
    abrirConfig();
    await pronta();
    expect(screen.getAllByText('/jogos/snes')).toHaveLength(1);
  });

  it.fails('"Escanear automaticamente na inicialização" muda alguma coisa ao abrir o Atlas', async () => {
    // Achado: games.auto_scan é salvo, mas nada no código da tela (nem no Rust lido) o usa.
    // O teste fica "falhando de propósito" até alguém ligar a opção; aí ele avisa e vira um teste normal.
    rust(base());
    abrirConfig();
    await pronta();
    expect(chamadas('scan_games')).toHaveLength(1);
  });
});
