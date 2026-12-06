#!/usr/bin/env node
// make.fun 交付打包器（Node 22 标准库，离线执行，无外部依赖）。
// 将仓库中的 game/ 与 screenshots/ 按文件名确定性排序复制到输出目录
// （由环境变量 MAKEFUN_OUTPUT_DIR 指定，默认 /output），
// 并调用 buildDossier 生成规范化的 dossier.json 交付清单。

import fs from 'fs/promises';
import { writeFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function copyDir(src: string, dest: string): Promise<void> {
  await fs.mkdir(dest, { recursive: true });
  const entries = (await fs.readdir(src, { withFileTypes: true })).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );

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

function writeDossierFile(outDir: string, caps: DossierCaps): boolean {
  try {
    writeFileSync(path.join(outDir, 'dossier.json'), buildDossier(outDir, caps));
    return true;
  } catch (error) {
    if (error instanceof DossierError) {
      console.error(`DossierError (outputDir=${outDir}): ${error.message}`);
      process.exitCode = 1;
      return false;
    }
    throw error;
  }
}

async function main() {
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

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
  if (writeDossierFile(outputDir, caps)) {
    console.log('Done!');
  }
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
