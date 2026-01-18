import { connect } from 'https://raw.githubusercontent.com/michaelmass/pipelines/master/dagger/dagger.ts'
import { build } from './util.ts'

await connect(async client => {
  const directory = client.host().directory('.', { exclude: ['.github', 'node_modules', 'ci'] })
  await build(client, directory).sync()
})
