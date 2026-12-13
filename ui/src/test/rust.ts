// O "Rust" de mentira: um mapa comando -> resposta.
// Comando que o teste não previu falha com uma mensagem clara (assim o teste mostra o que a tela pediu).
import { vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import type { Config, GameInfo, HardwareInfo } from '@/stores/useStore';
import type { GameDetails } from '@/types';

type Args = Record<string, unknown> | undefined;
export type Resposta = unknown | ((args: Args) => unknown);

export const invokeFalso = vi.mocked(invoke);

/** Define as respostas do Rust. Uma função recebe os argumentos; um erro jogado vira a falha do comando. */
export function rust(respostas: Record<string, Resposta>) {
  invokeFalso.mockImplementation(async (comando: string, args?: unknown) => {
    if (!(comando in respostas)) throw new Error(`comando sem resposta no teste: ${comando}`);
    const r = respostas[comando];
    return typeof r === 'function' ? (r as (a: Args) => unknown)(args as Args) : r;
  });
}

/** Os argumentos de todas as chamadas de um comando, na ordem. */
export function chamadas(comando: string): Args[] {
  return invokeFalso.mock.calls.filter(([c]) => c === comando).map(([, a]) => a as Args);
}

/** Os argumentos da última chamada de um comando. */
export function ultima(comando: string): Args {
  const todas = chamadas(comando);
  return todas[todas.length - 1];
}

export function umJogo(extra: Partial<GameInfo> = {}): GameInfo {
  return {
    id: 'jogo-1', path: '/jogos/snes/mario.sfc', name: 'Super Mario World', platform: 'snes',
    region: null, developer: null, publisher: null, release_date: null, genre: null, players: null,
    description: null, cover_hash: null, screenshots: null, rating: null, favorite: false, hidden: false,
    play_count: 0, last_played: null, total_playtime: 0, file_size: 0, checksum: '', emulator: null,
    core: null, tags: [], created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z',
    ...extra,
  };
}

export function umaPagina(games: GameInfo[], extra: { total?: number; page?: number; page_size?: number } = {}) {
  return { games, total: extra.total ?? games.length, page: extra.page ?? 1, page_size: extra.page_size ?? 50 };
}

export function umaConfig(): Config {
  return {
    games: { library_paths: ['/jogos/snes', '/jogos/psx'], auto_scan: true, show_hidden: false, use_arena: true },
    emulator: { default_emulator: 'retroarch', platforms: {}, cores_directory: '/cores', assets_directory: '' },
    network: { player_name: 'Rafa', relay_url: '', stun_servers: ['stun.l.google.com:19302'] },
    ui: { theme: 'dark', language: 'pt-BR', minimize_on_launch: false, start_fullscreen: false, grid_view: true, show_fps: false },
    hardware: { auto_detect: true, force_gpu_tier: null, shader: 'auto' },
    web: { enable_http_server: true, port: 8778 },
  };
}

export function umHardware(): HardwareInfo {
  return {
    cpu_name: 'CPU de teste', cpu_cores: 4, cpu_threads: 8, gpu_name: 'GPU de teste', gpu_vendor: 'teste',
    gpu_memory_mb: 2048, total_memory_gb: 8, available_memory_gb: 4, hardware_score: 3, os: 'linux', arch: 'x86_64',
  };
}

export function umaResposta(config = umaConfig(), emUso = false) {
  return { config, hardware: umHardware(), arena: { situacao: null, em_uso: emUso, na_pasta: false } };
}

export function unsDetalhes(extra: Partial<GameDetails> = {}): GameDetails {
  return {
    game: umJogo(),
    available_cores: ['snes9x', 'bsnes'],
    settings: { core: null, fullscreen: null, shader: null },
    shaders: [{ id: 'crt-leve', nome: 'CRT leve' }, { id: 'fsr', nome: 'FSR' }],
    bios: [],
    ...extra,
  };
}
