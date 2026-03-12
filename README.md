# VidWave

VidWave é um media player desktop open source construído com Electron, React, TypeScript e Vite. O projeto combina reprodução local de vídeo com automações úteis para mídia, incluindo conversão para MP3, geração de legendas com OpenAI Whisper e empacotamento de vídeo com legenda em MKV.

## Recursos

- Reprodução local de vídeos com playlist e ordenação
- Importação de arquivos individuais ou pastas inteiras
- Conversão de vídeo para MP3 com fila de processamento
- Geração de legendas `.srt` com OpenAI Whisper
- Edição e gerenciamento de arquivos `.srt`
- Geração de arquivos `.mkv` com legenda incorporada
- Persistência local de configurações e filas

## Stack

- Electron
- React
- TypeScript
- Vite
- Tailwind CSS
- `better-sqlite3`
- `ffmpeg-ffprobe-static`
- OpenAI SDK

## Requisitos

Antes de rodar o projeto localmente, tenha instalado:

- Node.js 20 ou superior
- npm 10 ou superior
- Windows, macOS ou Linux

## Como rodar localmente

### 1. Clone o repositório

```bash
git clone <url-do-repositorio>
cd vidwave-desktop
```

### 2. Instale as dependências

```bash
npm install
```

### 3. Inicie o projeto em modo desenvolvimento

```bash
npm run dev
```

Esse comando inicia o Vite e o processo principal do Electron no ambiente de desenvolvimento.

## Como configurar a integração com OpenAI

O VidWave usa a chave da OpenAI para gerar legendas com Whisper.

### 1. Abra o app em desenvolvimento

```bash
npm run dev
```

### 2. Vá para a tela de configurações

No aplicativo, abra a aba `Configuração`.

### 3. Informe sua chave da OpenAI

Preencha o campo `OpenAI – Whisper (transcrição de áudio para legendas)` com sua chave `sk-...` e salve.

Observação: no estado atual do projeto, a chave é configurada pela interface do aplicativo e armazenada localmente. Não é necessário criar um arquivo `.env` para essa integração.

## Scripts disponíveis

```bash
npm run dev
```

Inicia o app em desenvolvimento.

```bash
npm run build
```

Gera o build completo do app e empacota a aplicação com `electron-builder`.

```bash
npm run build-win-test
```

Gera um build voltado para Windows.

```bash
npm run lint
```

Executa o ESLint no projeto.

```bash
npm run format
```

Formata os arquivos com Prettier.

```bash
npm run preview
```

Abre a prévia do frontend gerado pelo Vite.

## Como gerar o build

### Build completo

```bash
npm run build
```

Esse fluxo executa:

1. Compilação TypeScript
2. Build do frontend com Vite
3. Build do processo Electron
4. Empacotamento com `electron-builder`

### Build para Windows

```bash
npm run build-win-test
```

## Onde ficam os arquivos gerados

- `dist/`: build do renderer
- `dist-electron/`: build do processo principal e preload
- `release/`: instaladores e artefatos finais gerados pelo `electron-builder`

## Estrutura resumida

```text
.
├─ electron/      # processo principal, preload e integrações nativas
├─ src/           # interface, páginas, contexto e serviços
├─ public/        # assets públicos
├─ assets/        # recursos de build
├─ scripts/       # scripts auxiliares
├─ dist/          # saída do Vite
├─ dist-electron/ # saída do Electron
└─ release/       # instaladores gerados
```

## Desenvolvimento

Alguns pontos importantes para quem for contribuir:

- O projeto usa `HashRouter` no frontend
- A aplicação persiste dados locais com `electron-store` e SQLite
- O processamento de mídia depende de FFmpeg/FFprobe empacotados no app
- A geração de legendas com IA depende de uma chave válida da OpenAI configurada no app

## Contribuindo

Contribuições são bem-vindas. Para abrir uma contribuição:

1. Faça um fork do projeto
2. Crie uma branch para sua feature ou correção
3. Rode `npm run lint`
4. Envie um pull request com contexto claro da mudança

## Status do projeto

O VidWave está em evolução e ainda pode passar por mudanças na arquitetura, fluxo de build e integrações de IA.
