#!/usr/bin/env node
// Node 22 交付程序：复制游戏文件和截图，构建 dossier.json

import fs from 'fs/promises';
import { writeFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function copyDir(src: string, dest: string): Promise<void> {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath);
    } else {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

async function main() {
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

  try {
    console.log(`Copying game directory to ${outputDir}...`);
    await copyDir(path.join(__dirname, 'game'), path.join(outputDir, 'game'));

    console.log(`Copying screenshots directory to ${outputDir}...`);
    await copyDir(path.join(__dirname, 'screenshots'), path.join(outputDir, 'screenshots'));

    const caps = {
      text_max_bytes: 163840,
      screenshots: { max: 4, max_bytes: 262144 },
      game_max_files: 993,
      game_max_bytes: 50331648,
      game_path_max_bytes: 1000
    };

    console.log('Building dossier...');
    writeFileSync(path.join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));

    console.log('Done!');
  } catch (error) {
    if (error instanceof DossierError) {
      console.error(`DossierError: ${error.message}`);
      process.exitCode = 1;
    } else {
      throw error;
    }
  }
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
