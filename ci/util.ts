import type { Client, Directory } from 'https://raw.githubusercontent.com/michaelmass/pipelines/master/dagger/dagger.ts'

export const build = (client: Client, directory: Directory) =>
  client
    .container()
    .from('node:22-slim')
    .withEnvVariable('PNPM_HOME', '/pnpm')
    .withEnvVariable('PNPM_HOME', '/pnpm')
    .withExec(['corepack', 'enable'])
    .withDirectory('/app', directory)
    .withWorkdir('/app')
    .withExec(['pnpm', 'install', '--frozen-lockfile'])
    .withExec(['pnpm', 'build'])
    .directory('dist')
