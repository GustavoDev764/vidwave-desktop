/**
 * Gera icon.png e icon.ico a partir do electron-vite.svg
 * Execute: node scripts/generate-icons.js
 */
import sharp from 'sharp'
import toIco from 'to-ico'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')

// Tenta encontrar a imagem fonte (SVG ou PNG)
const sourcePaths = [
  path.join(root, 'public', 'electron-vite.svg'),
  path.join(root, 'public', 'assets', 'logo-media-player.png'),
  path.join(root, 'public', 'icon.png'),
  path.join(root, 'public', 'assets', 'icon.png'),
]
const sourcePath = sourcePaths.find((p) => fs.existsSync(p))

const sizes = [256, 128, 64, 48, 32, 24, 16]

async function generateIcons() {
  if (!sourcePath) {
    console.error('Nenhuma imagem fonte encontrada. Coloque electron-vite.svg, logo-media-player.png ou icon.png em public/')
    process.exit(1)
  }

  // Garante que as pastas existem
  const publicDir = path.join(root, 'public')
  const publicAssetsDir = path.join(root, 'public', 'assets')
  const assetsDir = path.join(root, 'assets')
  for (const dir of [publicAssetsDir, assetsDir]) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  }

  try {
    // Gera icon.png (256x256)
    const png256 = await sharp(sourcePath)
      .resize(256, 256)
      .png()
      .toBuffer()

    const outputDirs = [publicDir, publicAssetsDir, assetsDir]
    for (const dir of outputDirs) {
      await sharp(png256).toFile(path.join(dir, 'icon.png'))
    }
    console.log('✓ icon.png criado em public/, public/assets/ e assets/')

    // Gera icon.ico com múltiplos tamanhos
    const pngBuffers = await Promise.all(
      sizes.map((size) =>
        sharp(sourcePath).resize(size, size).png().toBuffer()
      )
    )
    const icoBuffer = await toIco(pngBuffers)
    for (const dir of outputDirs) {
      fs.writeFileSync(path.join(dir, 'icon.ico'), icoBuffer)
    }
    console.log('✓ icon.ico criado em public/, public/assets/ e assets/')

    console.log('\nÍcones gerados com sucesso! Reinicie o app (npm run dev) para ver o novo ícone.')
  } catch (err) {
    console.error('Erro ao gerar ícones:', err)
    process.exit(1)
  }
}

generateIcons()
